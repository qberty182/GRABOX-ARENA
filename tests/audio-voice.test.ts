import { describe, expect, it } from 'vitest';
import type { VoiceBus } from '../src/audio/bus';
import { CASING_DELAY_MAX_S, CASING_DELAY_MIN_S, playCasingClink } from '../src/audio/casing';
import { playHeadshotPing, playHitmarker } from '../src/audio/sfx-feedback';
import { playShot } from '../src/audio/sfx-weapons';
import { centsToRate } from '../src/audio/variation';
import type { WeaponId } from '../src/data/weapons';

/**
 * GRÅBOX — audio feel, voice level: a tiny in-memory WebAudio recorder checks
 * that the casing clink, synth shot fallback, hitmarker and headshot ping
 * receive the gated values exactly once. No DOM, no real AudioContext.
 * CombatAudio's gate/sample/casing orchestration lives in `audio-combat.test.ts`.
 */

const CLOCK = 10;

class FakeParam {
  value = 0;
  readonly sets: Array<{ value: number; time: number }> = [];
  readonly ramps: Array<{ value: number; time: number }> = [];
  setValueAtTime(value: number, time: number): void {
    this.value = value;
    this.sets.push({ value, time });
  }
  exponentialRampToValueAtTime(value: number, time: number): void {
    this.ramps.push({ value, time });
    this.value = value;
  }
}

class FakeNode {
  readonly targets: FakeNode[] = [];
  connect(target: FakeNode): void {
    this.targets.push(target);
  }
}

class FakeGain extends FakeNode {
  readonly gain = new FakeParam();
}

class FakeOscillator extends FakeNode {
  type = 'sine';
  readonly frequency = new FakeParam();
  readonly starts: number[] = [];
  readonly stops: number[] = [];
  start(when: number): void {
    this.starts.push(when);
  }
  stop(when: number): void {
    this.stops.push(when);
  }
}

class FakeSource extends FakeNode {
  buffer: unknown = null;
  readonly playbackRate = new FakeParam();
  readonly starts: Array<{ when: number; offset: number }> = [];
  start(when: number, offset = 0): void {
    this.starts.push({ when, offset });
  }
  stop(): void {
    /* stop times are not asserted */
  }
}

class FakeFilter extends FakeNode {
  type = 'lowpass';
  readonly frequency = new FakeParam();
  readonly Q = new FakeParam();
}

class FakeContext {
  currentTime = CLOCK;
  readonly oscillators: FakeOscillator[] = [];
  readonly sources: FakeSource[] = [];
  readonly gains: FakeGain[] = [];
  createOscillator(): FakeOscillator {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
  }
  createBufferSource(): FakeSource {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createBiquadFilter(): FakeFilter {
    return new FakeFilter();
  }
  createGain(): FakeGain {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
}

interface Rig {
  readonly ctx: FakeContext;
  readonly bus: VoiceBus;
  readonly master: FakeNode;
  readonly reverb: FakeNode;
  /** Peak envelope value of every gain node that got an exponential ramp. */
  peaks(): number[];
}

function makeRig(): Rig {
  const ctx = new FakeContext();
  const master = new FakeNode();
  const reverb = new FakeNode();
  const bus = {
    ctx: ctx as unknown as AudioContext,
    master: master as unknown as GainNode,
    reverb: reverb as unknown as ConvolverNode,
    noise: { duration: 2 } as unknown as AudioBuffer,
  };
  return {
    ctx,
    bus,
    master,
    reverb,
    peaks: () => ctx.gains.filter((gain) => gain.gain.ramps.length > 0).map((gain) => Math.max(...gain.gain.ramps.map((r) => r.value))),
  };
}

function frequencies(ctx: FakeContext): number[] {
  return ctx.oscillators.map((oscillator) => oscillator.frequency.sets[0]?.value ?? Number.NaN);
}

function peakSum(rig: Rig): number {
  return rig.peaks().reduce((total, value) => total + value, 0);
}

describe('casing clink voice', () => {
  const at = 0.22;
  const landing = CLOCK + 0.002 + at;
  const render = (weaponId: WeaponId): Rig => {
    const rig = makeRig();
    playCasingClink(rig.bus, weaponId, { at, gain: 1, detuneCents: 0 });
    return rig;
  };

  it('schedules a per-weapon brass ping on the audio clock', () => {
    const smg = render('smg');
    const carbine = render('carbine');
    const marksman = render('marksman');
    const fundamental = (rig: Rig): FakeOscillator => rig.ctx.oscillators[0] as FakeOscillator;
    const freq = (rig: Rig): number => fundamental(rig).frequency.sets[0]?.value ?? Number.NaN;
    expect(fundamental(carbine).type).toBe('sine');
    expect(freq(carbine)).toBeCloseTo(3250, 9);
    expect(freq(smg)).toBeCloseTo(4350, 9);
    expect(freq(marksman)).toBeCloseTo(2300, 9);
    // SMG is lighter/higher, marksman heavier/lower and later.
    expect(freq(smg)).toBeGreaterThan(freq(carbine));
    expect(freq(carbine)).toBeGreaterThan(freq(marksman));
    const ring = (rig: Rig): number => (fundamental(rig).stops[0] ?? 0) - (fundamental(rig).starts[0] ?? 0);
    expect(ring(smg)).toBeLessThan(ring(carbine));
    expect(ring(carbine)).toBeLessThan(ring(marksman));
    // All layers land at/after the shot, on the audio clock, within the tuned window.
    for (const rig of [smg, carbine, marksman]) {
      expect(fundamental(rig).starts[0]).toBeCloseTo(landing, 9);
      for (const oscillator of rig.ctx.oscillators) {
        expect(oscillator.starts[0] ?? -1).toBeGreaterThanOrEqual(landing - 1e-9);
        expect(oscillator.starts[0] ?? Infinity).toBeLessThanOrEqual(landing + 0.1);
      }
      const offset = (fundamental(rig).starts[0] ?? 0) - CLOCK - 0.002;
      expect(offset).toBeGreaterThanOrEqual(CASING_DELAY_MIN_S);
      expect(offset).toBeLessThanOrEqual(CASING_DELAY_MAX_S);
    }
    // The marksman adds the low body "clack", the others have no extra layer.
    expect(marksman.ctx.oscillators.length).toBe(carbine.ctx.oscillators.length + 1);
    expect(carbine.ctx.oscillators.length).toBe(4);
    expect(smg.ctx.oscillators.length).toBe(4);
  });

  it('applies gate detune/gain and stays subtle in the mix', () => {
    const plain = render('carbine');
    const detuned = makeRig();
    playCasingClink(detuned.bus, 'carbine', { at, gain: 1.13, detuneCents: 65 });
    const rate = centsToRate(65);
    expect(frequencies(detuned.ctx)[0]).toBeCloseTo(3250 * rate, 9);
    expect(peakSum(detuned)).toBeGreaterThan(peakSum(plain));
    expect(peakSum(plain)).toBeCloseTo(0.1692, 9);
    for (const weaponId of ['carbine', 'smg', 'marksman'] as const) {
      const loud = makeRig();
      playCasingClink(loud.bus, weaponId, { at, gain: 1.13, detuneCents: 65 });
      // Worst-case sum of layer peaks stays under 0.30 (shot samples are 0.70–0.86).
      expect(peakSum(loud)).toBeGreaterThan(0);
      expect(peakSum(loud)).toBeLessThan(0.3);
    }
    // Every envelope reaches the master bus; the carbine has 2 noise + 4 tone layers.
    const envelopes = plain.ctx.gains.filter((gain) => gain.gain.ramps.length > 0);
    expect(envelopes.length).toBe(6);
    for (const envelope of envelopes) expect(envelope.targets.includes(plain.master)).toBe(true);
  });

  it('never throws when the bus or context is unavailable or options are garbage', () => {
    expect(() => playCasingClink(null as unknown as VoiceBus, 'carbine')).not.toThrow();
    expect(() => playCasingClink({} as VoiceBus, 'carbine')).not.toThrow();
    const brokenCtx = {
      get currentTime(): number {
        return CLOCK;
      },
      createGain(): never {
        throw new Error('no audio');
      },
      createOscillator(): never {
        throw new Error('no audio');
      },
      createBufferSource(): never {
        throw new Error('no audio');
      },
      createBiquadFilter(): never {
        throw new Error('no audio');
      },
    };
    const brokenBus = {
      ctx: brokenCtx as unknown as AudioContext,
      master: {} as GainNode,
      reverb: {} as ConvolverNode,
      noise: {} as AudioBuffer,
    };
    expect(() => playCasingClink(brokenBus, 'smg', { at })).not.toThrow();

    const garbage = makeRig();
    expect(() =>
      playCasingClink(garbage.bus, 'marksman', { at: Number.NaN, detuneCents: Number.POSITIVE_INFINITY, gain: Number.NaN }),
    ).not.toThrow();
    expect(frequencies(garbage.ctx)[0]).toBeCloseTo(2300, 9); // bad detune/gain → neutral
    expect(garbage.ctx.oscillators[0]?.starts[0]).toBeCloseTo(CLOCK + 0.002 + 0.2, 9); // bad `at` → 0.2 s default
    for (const oscillator of garbage.ctx.oscillators) expect(Number.isFinite(oscillator.starts[0])).toBe(true);

    const late = makeRig();
    playCasingClink(late.bus, 'smg', { at: 99 });
    expect(late.ctx.oscillators[0]?.starts[0]).toBeCloseTo(CLOCK + 0.002 + 0.6, 9); // at is clamped to 0.6 s
  });
});

describe('synth voices share the gated values', () => {
  it('playShot applies an explicit detune once and disables its inner jitter', () => {
    const a = makeRig();
    playShot(a.bus, 'carbine', { gain: 1.06, detuneCents: 30 });
    const rate = centsToRate(30);
    expect(frequencies(a.ctx)).toEqual([152 * rate, 86 * rate, 1860 * rate]);
    // Noise-layer playback rates are the recipe's exact rates (no extra jitter).
    expect(a.ctx.sources.map((source) => source.playbackRate.value)).toEqual([1.04, 1, 0.85, 1.12, 0.8]);
    const expected = [0.6, 0.5, 0.22, 0.1, 0.055, 0.42, 0.16, 0.06].map((base) => base * 1.06).sort((x, y) => x - y);
    const peaks = [...a.peaks()].sort((x, y) => x - y);
    expect(peaks.length).toBe(expected.length);
    expected.forEach((value, index) => expect(peaks[index]).toBeCloseTo(value, 12));
    // Two controlled calls are bit-for-bit identical (nothing random left inside).
    const b = makeRig();
    playShot(b.bus, 'carbine', { gain: 1.06, detuneCents: 30 });
    expect(frequencies(b.ctx)).toEqual(frequencies(a.ctx));
    expect(b.peaks()).toEqual(a.peaks());
  });

  it('keeps direct playShot callers on the original loose jitter', () => {
    const gains = new Set<number>();
    for (let i = 0; i < 24; i += 1) {
      const rig = makeRig();
      playShot(rig.bus, 'carbine');
      const freqs = frequencies(rig.ctx);
      const bases = [152, 86, 1860];
      const pitch = (freqs[0] ?? 0) / 152;
      expect(pitch).toBeGreaterThanOrEqual(0.97 - 1e-9);
      expect(pitch).toBeLessThanOrEqual(1.03 + 1e-9);
      for (let layer = 0; layer < 3; layer += 1) expect((freqs[layer] ?? 0) / (bases[layer] ?? 1)).toBeCloseTo(pitch, 9);
      const gain = Math.max(...rig.peaks()) / 0.6;
      expect(gain).toBeGreaterThanOrEqual(0.94 - 1e-9);
      expect(gain).toBeLessThanOrEqual(1.06 + 1e-9);
      gains.add(gain);
    }
    expect(gains.size).toBeGreaterThan(1);
  });

  it('playHitmarker uses the gate detune/gain and keeps the headshot lift', () => {
    const body = makeRig();
    playHitmarker(body.bus, false, { detuneCents: 15, gain: 0.93 });
    const rate = centsToRate(15);
    expect(frequencies(body.ctx)[0]).toBeCloseTo(1560 * rate, 9);
    expect(frequencies(body.ctx)[1]).toBeCloseTo(1560 * rate * 1.48, 9);
    const expected = [0.31 * 0.93, 0.35 * 0.93, 0.155 * 0.93].sort((x, y) => x - y);
    const peaks = [...body.peaks()].sort((x, y) => x - y);
    expect(peaks.length).toBe(3);
    expected.forEach((value, index) => expect(peaks[index]).toBeCloseTo(value, 12));
    // The ×2.78 near-field fallback boost (max gated gain ≈ 2.80) must not be
    // clipped by the trim clamp; a clamp at 2.5 would break this.
    const boosted = makeRig();
    playHitmarker(boosted.bus, false, { gain: 2.8 });
    expect(peakSum(boosted)).toBeCloseTo((0.31 + 0.35 + 0.155) * 2.8, 12);

    const head = makeRig();
    playHitmarker(head.bus, true, { detuneCents: 0, gain: 1 });
    expect(frequencies(head.ctx)).toEqual([1900, 1900 * 1.48, 1900 * 2]);
    expect(head.ctx.oscillators.length).toBe(3); // lifted tock + 2 partials
    const plain = makeRig();
    playHitmarker(plain.bus, false);
    expect(frequencies(plain.ctx)).toEqual([1560, 1560 * 1.48]); // default call = old behaviour
  });

  it('playHeadshotPing is a short, quiet, bright layer scaled by the gate', () => {
    const rig = makeRig();
    playHeadshotPing(rig.bus, { detuneCents: 15, gain: 0.82 });
    const rate = centsToRate(15);
    expect(frequencies(rig.ctx)[0]).toBeCloseTo(3350 * rate, 9);
    expect(frequencies(rig.ctx)[1]).toBeCloseTo(5030 * rate, 9);
    // Pinget är ×5,1 sedan närfältsljudpasset (0,2805 + 0,1428 + 0,1785 = 0,6018).
    expect(peakSum(rig)).toBeCloseTo((0.2805 + 0.1428 + 0.1785) * 0.82, 12);
    expect(rig.peaks().length).toBe(3);
    // Clearly brighter than the body hit tock (1560 Hz): the ping sits at 3350 Hz.
    expect(3350 * rate).toBeGreaterThan(1560);
    const plain = makeRig();
    playHeadshotPing(plain.bus);
    expect(peakSum(plain)).toBeCloseTo(0.6018, 12);
  });
});
