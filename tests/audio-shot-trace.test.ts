import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VoiceBus } from '../src/audio/bus';
import {
  CASING_DELAY_MAX_S, CASING_DELAY_MIN_S, casingDelaySeconds, ENABLE_CASING_AUDIO,
} from '../src/audio/casing';
import { CombatAudio } from '../src/audio/combat-audio';
import { SAMPLE_FILES, SampleBank } from '../src/audio/sample-bank';
import { centsToRate } from '../src/audio/variation';
import { EventBus, type GameEventMap } from '../src/core/events';
import type { WeaponId } from '../src/data/weapons';
import { CLOCK, makeRig, type FakeContext } from './audio-fakes';

const rigStub = vi.hoisted(() => ({
  bus: null as VoiceBus | null,
  voiceCalls: 0,
}));

// Only the AudioManager routing test uses the rig; the trace below builds its
// own in-memory WebAudio graph. This fake bus lets a real AudioManager run in
// Node and proves the single `weapon:fired` subscription end to end.
vi.mock('../src/audio/rig', () => ({
  AudioRig: class {
    get currentPhase(): 'playing' {
      return 'playing';
    }
    get context(): null {
      return null;
    }
    voice(): VoiceBus | null {
      rigStub.voiceCalls += 1;
      return rigStub.bus;
    }
    dispose(): void {}
  },
}));

import { AudioManager } from '../src/audio/audio';

/**
 * GRÅBOX — per-shot QA trace for player shots.
 *
 * One player `weapon:fired` event must reach ONE audio handler and produce ONE
 * recorded ElevenLabs WAV source. The weapon is locked to a single fixed take
 * (VK-72/RX-7 `-01`, M9 `-02`), while the restored light variation adds ±18
 * cents / ±4 % (ducked retriggers ×0.90 and half the detune window). Casing is
 * ON again (`ENABLE_CASING_AUDIO = true`), at the softer `CASING_LEVEL_TRIM`:
 * two noise layers plus 4/4/5 brass partials start 0.16–0.34 s after the shot,
 * in the same short block as before. No synthetic shot layer and no debug log
 * may return: `npm test` output is the per-shot QA log.
 */

interface TraceEntry {
  kind: 'bufferSource' | 'oscillator';
  file: string | null;
  type?: string;
  freq?: number;
  when: number;
  offset?: number;
  duration?: number;
  rate?: number;
}

interface ShotTrace {
  weapon: WeaponId;
  file: string;
  shotAt: number;
  bufferSources: number;
  oscillators: number;
  eqFilters: string[];
  nodes: TraceEntry[];
  consoleLogs: string[];
}

/** Fixed take per weapon: VK-72/RX-7 `-01`, M9 `-02` (chosen for low-end body/punch). */
const LOCKED_FILE: Record<WeaponId, string> = {
  carbine: 'audio/weapons/carbine-dry-01.wav',
  smg: 'audio/weapons/smg-dry-02.wav',
  marksman: 'audio/weapons/marksman-dry-01.wav',
};
const WAV_DURATION: Record<WeaponId, number> = {
  carbine: 0.5,
  smg: 0.374,
  marksman: 0.66,
};
const CASING_FUNDAMENTAL: Record<WeaponId, number> = { carbine: 3250, smg: 4350, marksman: 2300 };
const CASING_TONES: Record<WeaponId, number> = { carbine: 4, smg: 4, marksman: 5 };
const SHOT_OFFSET = CLOCK + 0.002;
/** The injected RNG used by the trace: 0.9 × 2 − 1 = +0.8 of every window. */
const TRACE_RNG = 0.9;

function rounded(value: number): number {
  return Number(value.toFixed(4));
}

/** A real SampleBank.play graph over the weapon's one fixed tagged WAV buffer. */
function traceBank(weaponId: WeaponId): SampleBank {
  const files = SAMPLE_FILES[`shot:${weaponId}`] ?? [];
  const buffers = files.map((file) => ({
    duration: WAV_DURATION[weaponId],
    tag: file,
  }) as unknown as AudioBuffer);
  return Object.assign(Object.create(SampleBank.prototype), {
    disposed: false,
    buffers: new Map<string, AudioBuffer[]>([[`shot:${weaponId}`, buffers]]),
  }) as SampleBank;
}

function describeRig(ctx: FakeContext): TraceEntry[] {
  const nodes: TraceEntry[] = [];
  for (const source of ctx.sources) {
    const start = source.starts[0];
    if (!start) continue;
    const file = (source.buffer as { tag?: string } | null)?.tag ?? null;
    nodes.push({
      kind: 'bufferSource',
      file: file ?? 'noise-buffer',
      when: rounded(start.when - SHOT_OFFSET),
      offset: rounded(start.offset),
      duration: rounded(start.duration),
      rate: rounded(source.playbackRate.value),
    });
  }
  for (const oscillator of ctx.oscillators) {
    const when = oscillator.starts[0];
    nodes.push({
      kind: 'oscillator',
      file: null,
      type: oscillator.type,
      freq: rounded(oscillator.frequency.sets[0]?.value ?? 0),
      when: when === undefined ? 0 : rounded(when - SHOT_OFFSET),
    });
  }
  return nodes.sort((a, b) => a.when - b.when || a.kind.localeCompare(b.kind));
}

function traceShot(weaponId: WeaponId): ShotTrace {
  const rig = makeRig();
  const combat = new CombatAudio(traceBank(weaponId), () => TRACE_RNG);
  let trace: ShotTrace;
  const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  try {
    combat.playerShot(rig.bus, weaponId, 0, 0);
    const nodes = describeRig(rig.ctx);
    const sources = nodes.filter((node) => node.kind === 'bufferSource');
    const shot = sources.find((node) => node.file !== 'noise-buffer');
    trace = {
      weapon: weaponId,
      file: shot?.file ?? '(missing)',
      shotAt: SHOT_OFFSET,
      bufferSources: sources.length,
      oscillators: nodes.filter((node) => node.kind === 'oscillator').length,
      eqFilters: rig.ctx.filters.slice(0, 3).map((filter) => `${filter.type}@${rounded(filter.frequency.value)}Hz`),
      nodes,
      consoleLogs: logSpy.mock.calls.map((args) => args.map(String).join(' ')),
    };
    expect(SAMPLE_FILES[`shot:${weaponId}`]).toHaveLength(1);
  } finally {
    logSpy.mockRestore();
  }
  console.info(`SHOT_TRACE ${JSON.stringify(trace)}`);
  return trace;
}

describe('AudioManager routing: one weapon:fired event → one shot voice', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('offline unit test');
    }));
    rigStub.bus = makeRig().bus;
    rigStub.voiceCalls = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('routes one player shot once (single subscription), never botShot, and one bot shot once', () => {
    const events = new EventBus<GameEventMap>();
    const playerShot = vi.spyOn(CombatAudio.prototype, 'playerShot').mockImplementation(() => undefined);
    const botShot = vi.spyOn(CombatAudio.prototype, 'botShot').mockImplementation(() => undefined);
    const manager = new AudioManager(events);
    try {
      events.emit('weapon:fired', {
        weaponId: 'carbine', adsProgress: 0.25, ammoMag: 25, magazineSize: 30,
        viewKick: 1, recoilPitch: 0, recoilYaw: 0,
      });
      expect(playerShot).toHaveBeenCalledTimes(1);
      expect(playerShot).toHaveBeenCalledWith(rigStub.bus, 'carbine', expect.any(Number), 0.25);
      expect(botShot).not.toHaveBeenCalled();

      // A second shot event is a second shot, still exactly one voice each.
      events.emit('weapon:fired', {
        weaponId: 'smg', adsProgress: 0, ammoMag: 24, magazineSize: 30,
        viewKick: 1, recoilPitch: 0, recoilYaw: 0,
      });
      expect(playerShot).toHaveBeenCalledTimes(2);
      expect(playerShot).toHaveBeenLastCalledWith(rigStub.bus, 'smg', expect.any(Number), 0);
      expect(botShot).not.toHaveBeenCalled();

      events.emit('bot:fired', {
        botId: 'bot-blixten', weaponId: 'marksman', distance: 12,
        from: { x: 0, y: 0, z: 0 }, to: { x: 1, y: 0, z: 0 }, hitPlayer: false,
      });
      expect(botShot).toHaveBeenCalledTimes(1);
      expect(botShot).toHaveBeenCalledWith(rigStub.bus, 'marksman', 12, expect.any(Number), 'bot-blixten');
      expect(playerShot).toHaveBeenCalledTimes(2);
    } finally {
      manager.dispose();
    }
  });

  it('has exactly one weapon:fired audio subscription in src/audio (static guard)', () => {
    const root = resolve(process.cwd());
    const audioSource = readFileSync(resolve(root, 'src/audio/audio.ts'), 'utf8');
    const audioDir = resolve(root, 'src/audio');
    const allAudio = readdirSync(audioDir)
      .filter((file) => file.endsWith('.ts'))
      .map((file) => readFileSync(resolve(audioDir, file), 'utf8'))
      .join('\n');
    expect(audioSource.match(/on\('weapon:fired'/g) ?? []).toHaveLength(1);
    expect(allAudio.match(/on\('weapon:fired'/g) ?? []).toHaveLength(1);
    const weaponSystem = readFileSync(resolve(root, 'src/sim/weapon-system.ts'), 'utf8');
    expect(weaponSystem.match(/events\.emit\('weapon:fired'/g) ?? []).toHaveLength(1);
  });
});

describe('CombatAudio player-shot trace (3 weapons, fixed take, light variation, casing on)', () => {
  for (const weaponId of ['carbine', 'smg', 'marksman'] as const) {
    it(`${weaponId}: one WAV at t0, gated casing later, light pitch window, no debug log`, () => {
      const trace = traceShot(weaponId);
      const expectedFile = LOCKED_FILE[weaponId];
      // En fast fil per vapen (VK-72/RX-7 -01, M9 -02): inget slumpval.
      expect(SAMPLE_FILES[`shot:${weaponId}`]).toEqual([expectedFile]);
      expect(trace.file).toBe(expectedFile);

      // Den enda inspelade skottkällan: exakt 1 WAV vid t0, offset 0, hela filen,
      // med den lätta gatens +14,4 cents (RNG 0.9 × ±18).
      const wav = trace.nodes.find((node) => node.kind === 'bufferSource' && node.file === expectedFile);
      expect(wav).toBeDefined();
      expect(trace.nodes.filter((node) => node.kind === 'bufferSource' && node.file !== 'noise-buffer')).toHaveLength(1);
      expect(wav).toMatchObject({ when: 0, offset: 0, duration: WAV_DURATION[weaponId] });
      expect(wav!.rate).toBeCloseTo(centsToRate(14.4), 3);
      // Inga syntetiska skottlager/oscillatorer vid skottögonblicket.
      expect(trace.nodes.filter((node) => node.when < 0.1).map((node) => node.kind)).toEqual(['bufferSource']);

      // Hylsan är tillbaka: 2 bruslager + 4/4/5 mässingspartialer, alla fördröjda
      // till efter shot (0,16–0,34 s), aldrig vid t0.
      expect(ENABLE_CASING_AUDIO).toBe(true);
      const casing = trace.nodes.filter((node) => !(node.kind === 'bufferSource' && node.file === expectedFile));
      const noise = casing.filter((node) => node.kind === 'bufferSource');
      const tones = casing.filter((node) => node.kind === 'oscillator');
      expect(noise).toHaveLength(2);
      expect(noise.every((node) => node.file === 'noise-buffer')).toBe(true);
      expect(tones).toHaveLength(CASING_TONES[weaponId]);
      expect(trace.bufferSources).toBe(3); // 1 WAV + 2 hyls-brus
      expect(trace.oscillators).toBe(CASING_TONES[weaponId]);

      const delay = casingDelaySeconds(weaponId, () => TRACE_RNG);
      expect(delay).toBeGreaterThanOrEqual(CASING_DELAY_MIN_S);
      expect(delay).toBeLessThanOrEqual(CASING_DELAY_MAX_S);
      const firstCasing = Math.min(...casing.map((node) => node.when));
      expect(firstCasing).toBeCloseTo(delay, 3);
      for (const node of casing) expect(node.when).toBeLessThanOrEqual(delay + 0.1);
      // Hylsens grundton visar gatens +16 cents (0,8 × ±20): 3250/4350/2300 Hz × rate.
      expect(tones[0]!.freq).toBeCloseTo(CASING_FUNDAMENTAL[weaponId] * centsToRate(16), 1);

      // Endast near-field-EQ:n (3 filter) ligger före samplen; hylsans filter kommer efter.
      expect(trace.eqFilters).toEqual([
        'highpass@' + { carbine: 80, smg: 110, marksman: 48 }[weaponId] + 'Hz',
        expect.stringMatching(/^lowshelf@/),
        expect.stringMatching(/^peaking@/),
      ]);

      // Den tillfälliga F12-loggen är borta: inga console.log per avtryck.
      expect(trace.consoleLogs).toEqual([]);
    });
  }
});

describe('repeated player shots: same fixed take, light variation, gated casing', () => {
  for (const weaponId of ['carbine', 'smg', 'marksman'] as const) {
    it(`${weaponId}: two shots keep the fixed WAV; pitch varies lightly and casing respects its 150 ms gate`, () => {
      const rig = makeRig();
      const combat = new CombatAudio(traceBank(weaponId), () => TRACE_RNG);
      const expectedFile = LOCKED_FILE[weaponId];
      // Carbine/SMG retrigger inside the 110 ms shot window; marksman is spaced.
      const gap = weaponId === 'marksman' ? 231 : 65;
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
      try {
        combat.playerShot(rig.bus, weaponId, 0, 0);
        combat.playerShot(rig.bus, weaponId, gap, 0.5);
        const wavSources = rig.ctx.sources.filter(
          (source) => (source.buffer as { tag?: string } | null)?.tag === expectedFile,
        );
        expect(wavSources).toHaveLength(2);
        expect(rig.ctx.sources.filter(
          (source) => (source.buffer as { tag?: string } | null)?.tag !== undefined,
        )).toHaveLength(2);
        // Shot 1 fresh: +14,4 cents. Carbine/SMG shot 2 ducked: half window (+7,2);
        // the spaced marksman shot stays fresh (+14,4).
        const secondCents = weaponId === 'marksman' ? 14.4 : 7.2;
        expect(wavSources[0]!.playbackRate.value).toBeCloseTo(centsToRate(14.4), 10);
        expect(wavSources[1]!.playbackRate.value).toBeCloseTo(centsToRate(secondCents), 10);
        // Casing gate (150 ms): the 65 ms retrigger emits no new clink; the
        // marksman's 231 ms shot emits its own group (4+4 vs 5+5 tones).
        expect(rig.ctx.oscillators).toHaveLength(weaponId === 'marksman' ? 10 : 4);
        expect(logSpy).not.toHaveBeenCalled();
      } finally {
        logSpy.mockRestore();
      }
    });
  }

  it('has removed the temporary player-shot debug log from src/audio (static guard)', () => {
    const audioDir = resolve(process.cwd(), 'src/audio');
    const allAudio = readdirSync(audioDir)
      .filter((file) => file.endsWith('.ts'))
      .map((file) => readFileSync(resolve(audioDir, file), 'utf8'))
      .join('\n');
    expect(allAudio).not.toContain('Player shot WAV');
    expect(allAudio).not.toMatch(/\blogFile\b/);
    expect(allAudio).not.toMatch(/console\.log\(/);
  });
});
