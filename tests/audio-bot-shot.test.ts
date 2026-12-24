import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CombatAudio, botPan } from '../src/audio/combat-audio';
import { SAMPLE_FILES, SAMPLE_LEVELS, SampleBank } from '../src/audio/sample-bank';
import { BOT_ROSTER } from '../src/data/match';
import type { WeaponId } from '../src/data/weapons';
import { allNodes, CLOCK, makeRig, type FakeGain } from './audio-fakes';

/**
 * GRÅBOX — bot shots use recorded ElevenLabs WAVs only.
 *
 * The player's voice is dry, centered and tight; a bot shot is the same dry
 * take through a distant-voice chain: lower gain, distance lowpass, reverb send
 * and a stable per-bot StereoPanner. No synthetic report is layered onto it and
 * no synth fallback exists. The player-shot invariant lives in
 * `audio-shot-trace.test.ts`; orchestration values in `audio-combat.test.ts`.
 */

const DISTANCE = 18;
const MUFFLE = DISTANCE / 90;
const BOT_GAIN = (0.62 / (1 + DISTANCE / 18)) * 0.97;
const CUTOFF_HZ = 14000 * Math.pow(1 - MUFFLE, 2.4) + 420;

function botBank(weaponId: WeaponId): SampleBank {
  const files = SAMPLE_FILES[`shot:${weaponId}`] ?? [];
  const buffers = files.map((file, index) => ({
    duration: 0.5 + index * 0.12,
    tag: file,
  }) as unknown as AudioBuffer);
  return Object.assign(Object.create(SampleBank.prototype), {
    disposed: false,
    buffers: new Map<string, AudioBuffer[]>([[`shot:${weaponId}`, buffers]]),
  }) as SampleBank;
}

describe('CombatAudio bot-shot graph (3 weapons)', () => {
  const cases = [
    { weaponId: 'carbine', botId: 'bot-korpen', pan: -0.5 },
    { weaponId: 'smg', botId: 'bot-blixten', pan: 0.5 },
    { weaponId: 'marksman', botId: 'bot-skuggan', pan: -0.3 },
  ] as const;

  for (const { weaponId, botId, pan } of cases) {
    it(`${weaponId} bot: one recorded WAV, distance lowpass + gain + reverb + pan, no synth or casing`, () => {
      const rig = makeRig();
      const combat = new CombatAudio(botBank(weaponId), () => 0.5);
      const random = Math.random;
      try {
        Math.random = () => 0.1; // pick the first dry take; rateJitter is 0
        combat.botShot(rig.bus, weaponId, DISTANCE, 0, botId);
      } finally {
        Math.random = random;
      }

      // Exactly one recorded source: first configured take of this weapon.
      expect(rig.ctx.sources).toHaveLength(1);
      expect(rig.ctx.oscillators).toHaveLength(0);
      const source = rig.ctx.sources[0]!;
      const file = SAMPLE_FILES[`shot:${weaponId}`]![0]!;
      expect((source.buffer as { tag?: string }).tag).toBe(file);
      // En fast tagning per vapen: VK-72/RX-7 -01, M9 -02.
      expect(file).toBe(`audio/weapons/${weaponId}-dry-0${{ carbine: 1, smg: 2, marksman: 1 }[weaponId]}.wav`);
      expect(source.starts[0]).toEqual({ when: CLOCK + 0.002, offset: 0, duration: 0.5 });
      expect(source.playbackRate.value).toBe(1);

      // Distance muffle: one lowpass, darker with distance, before the gain.
      expect(rig.ctx.filters).toHaveLength(1);
      const filter = rig.ctx.filters[0]!;
      expect(filter.type).toBe('lowpass');
      expect(filter.frequency.value).toBeCloseTo(CUTOFF_HZ, 8);
      expect(filter.frequency.value).toBeLessThan(14000);
      expect(filter.Q.value).toBe(0.7);
      expect(source.targets).toEqual([filter]);

      // Lower gain than the raw player sample trim (which also gets its EQ
      // boost): the same take at ~0.30 gain, not the near-field level.
      expect(rig.ctx.gains).toHaveLength(2); // sample gain + reverb send
      const gainNode = rig.ctx.gains[0] as FakeGain;
      const expectedGain = BOT_GAIN * (SAMPLE_LEVELS[`shot:${weaponId}`] ?? 0);
      expect(gainNode.gain.value).toBeCloseTo(expectedGain, 12);
      expect(gainNode.gain.value).toBeLessThan((SAMPLE_LEVELS[`shot:${weaponId}`] ?? 0) * 0.5);
      expect(gainNode.gain.ramps).toHaveLength(0);
      expect(gainNode.gain.sets).toHaveLength(0);
      expect(filter.targets).toEqual([gainNode]);

      // Stable per-bot stereo spread, then dry master + reverb send.
      expect(rig.ctx.panners).toHaveLength(1);
      const panner = rig.ctx.panners[0]!;
      expect(panner.pan.value).toBe(pan);
      expect(panner.pan.value).toBe(botPan(botId));
      expect(gainNode.targets).toEqual([panner]);
      const send = rig.ctx.gains[1] as FakeGain;
      expect(send.gain.value).toBe(1.05);
      expect(send.targets).toEqual([rig.reverb]);
      expect(panner.targets).toEqual([rig.master, send]);
      expect(allNodes(rig).some((node) => node.targets.includes(rig.reverb))).toBe(true);

      // No synth, no casing: zero oscillators and only the one WAV source.
      expect(rig.ctx.sources).toHaveLength(1);
    });
  }

  it('spreads the six roster bots across distinct left/right pans; unknown ids stay center', () => {
    const pans = BOT_ROSTER.map((bot) => botPan(bot.id));
    expect(pans).toEqual([-0.5, 0.5, -0.3, 0.3, -0.42, 0.42]);
    expect(new Set(pans).size).toBe(BOT_ROSTER.length);
    expect(Math.min(...pans)).toBeLessThanOrEqual(-0.4);
    expect(Math.max(...pans)).toBeGreaterThanOrEqual(0.4);
    expect(pans.every((value) => value !== 0 && Math.abs(value) <= 0.5)).toBe(true);
    expect(botPan('unknown-bot')).toBe(0);
    expect(botPan('')).toBe(0);
    expect(botPan(Number.NaN as unknown as string)).toBe(0);
  });
});

describe('recorded-only bot audio (static guards)', () => {
  const root = resolve(process.cwd());
  const read = (relative: string): string => readFileSync(resolve(root, relative), 'utf8');

  it('has removed playShot and the old synthetic shot recipes', () => {
    const sfx = read('src/audio/sfx-weapons.ts');
    expect(sfx).not.toMatch(/playShot|ShotRecipe|ShotOptions|RECIPES|centsToRate/);
    const combat = read('src/audio/combat-audio.ts');
    expect(combat).not.toMatch(/playShot|sfx-weapons/);
    // Bots go through the recorded-sample path with the distant treatment.
    expect(combat).toMatch(/this\.samples\.play\(bus, `shot:\$\{weaponId\}`/);
    expect(combat).toMatch(/muffle/);
    expect(combat).toMatch(/pan: botPan\(botId\)/);
  });

  it('keeps src/sim free of audio, Three.js and DOM presentation APIs', () => {
    const simDir = resolve(root, 'src/sim');
    const sim = readdirSync(simDir)
      .filter((file) => file.endsWith('.ts'))
      .map((file) => readFileSync(join(simDir, file), 'utf8'))
      .join('\n');
    expect(sim).not.toMatch(/from\s+['"](?:three|\.\.\/audio|\.\.\/render|\.\.\/ui)/);
    expect(sim).not.toMatch(/\bAudioContext\b|\bcreateOscillator\b|\bcreateStereoPanner\b|\bdocument\./);
    expect(sim).not.toMatch(/from\s+['"]three\/[^'"]+['"]/);
  });
});
