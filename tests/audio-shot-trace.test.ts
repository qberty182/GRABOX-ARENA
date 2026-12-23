import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VoiceBus } from '../src/audio/bus';
import { CombatAudio } from '../src/audio/combat-audio';
import { SAMPLE_FILES, SampleBank } from '../src/audio/sample-bank';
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
 * recorded ElevenLabs WAV buffer source, with ZERO oscillators and ZERO other
 * buffer sources — at shot time and afterwards. Synthetic casing audio is off
 * (`ENABLE_CASING_AUDIO = false`), so nothing may be scheduled in the delayed
 * 0.16–0.34 s window either. These tests log the exact triggered set for all
 * 3 weapons × 3 takes, so `npm test` output itself is the per-shot QA log.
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
}

const SHOT_OFFSET = CLOCK + 0.002;
const WAV_DURATION: Record<WeaponId, readonly [number, number, number]> = {
  carbine: [0.5, 0.84, 0.67],
  smg: [0.53, 0.37, 0.74],
  marksman: [0.66, 1.04, 0.74],
};

function rounded(value: number): number {
  return Number(value.toFixed(4));
}

/** A real SampleBank.play graph over three tagged mock WAV buffers. */
function traceBank(weaponId: WeaponId): SampleBank {
  const files = SAMPLE_FILES[`shot:${weaponId}`] ?? [];
  const buffers = files.map((file, index) => ({
    duration: WAV_DURATION[weaponId][index] ?? 0.5,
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

function traceShot(weaponId: WeaponId, pick: number): ShotTrace {
  const rig = makeRig();
  const combat = new CombatAudio(traceBank(weaponId), () => 0.5);
  const random = Math.random;
  let trace: ShotTrace;
  try {
    // The take choice is the only Math.random use with rateJitter 0; the gate
    // is driven by CombatAudio's deterministic 0.5 RNG. Casing is off, so it
    // draws no RNG and schedules no delayed nodes.
    Math.random = () => pick;
    combat.playerShot(rig.bus, weaponId, 0, 0);
    const nodes = describeRig(rig.ctx);
    const shot = nodes.filter((node) => node.kind === 'bufferSource');
    trace = {
      weapon: weaponId,
      file: shot[0]?.file ?? '(missing)',
      shotAt: SHOT_OFFSET,
      bufferSources: shot.length,
      oscillators: nodes.filter((node) => node.kind === 'oscillator').length,
      eqFilters: rig.ctx.filters.slice(0, 3).map((filter) => `${filter.type}@${rounded(filter.frequency.value)}Hz`),
      nodes,
    };
    expect(SAMPLE_FILES[`shot:${weaponId}`]).toHaveLength(3);
  } finally {
    Math.random = random;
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

describe('CombatAudio player-shot trace (3 weapons × 3 takes, casing off)', () => {
  for (const weaponId of ['carbine', 'smg', 'marksman'] as const) {
    for (const [take, pick] of [[0, 0.1], [1, 0.5], [2, 0.9]] as const) {
      it(`${weaponId} take ${take + 1}: 1 WAV at shot time and 0 other nodes, no delayed casing`, () => {
        const trace = traceShot(weaponId, pick);
        const files = SAMPLE_FILES[`shot:${weaponId}`] ?? [];
        expect(trace.file).toBe(files[take]);

        // The shot itself: exactly one recorded buffer source, no oscillators
        // and no synthetic noise buffer. Nothing is scheduled after the shot.
        expect(trace.bufferSources).toBe(1);
        expect(trace.oscillators).toBe(0);
        expect(trace.nodes.map((node) => node.kind)).toEqual(['bufferSource']);
        expect(trace.nodes).toHaveLength(1);
        const shot = trace.nodes[0]!;
        expect(shot.file).toBe(files[take]);
        expect(shot.when).toBe(0);
        expect(shot.offset).toBe(0);
        expect(shot.duration).toBe(WAV_DURATION[weaponId][take]);
        expect(shot.rate).toBe(1);

        // Only the EQ chain (3 filters) shapes the sample at shot time.
        expect(trace.eqFilters).toEqual([
          'highpass@' + { carbine: 80, smg: 110, marksman: 48 }[weaponId] + 'Hz',
          expect.stringMatching(/^lowshelf@/),
          expect.stringMatching(/^peaking@/),
        ]);
      });
    }
  }
});
