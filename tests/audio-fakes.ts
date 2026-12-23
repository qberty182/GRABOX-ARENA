import type { VoiceBus } from '../src/audio/bus';
import type { SampleBank, SamplePlayOptions } from '../src/audio/sample-bank';

/**
 * Tiny in-memory WebAudio recorder shared by the near-field audio tests. It
 * tracks node wiring, AudioParam schedules and BufferSource.start arguments;
 * no real AudioContext, no DOM.
 */

export const CLOCK = 10;

export class FakeParam {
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
  linearRampToValueAtTime(value: number, time: number): void {
    this.ramps.push({ value, time });
    this.value = value;
  }
}

export class FakeNode {
  readonly targets: FakeNode[] = [];
  connect(target: FakeNode): void {
    this.targets.push(target);
  }
}

export class FakeGain extends FakeNode {
  readonly gain = new FakeParam();
}

export class FakeFilter extends FakeNode {
  type = 'lowpass';
  readonly frequency = new FakeParam();
  readonly Q = new FakeParam();
  readonly gain = new FakeParam();
}

export class FakeOscillator extends FakeNode {
  type = 'sine';
  readonly frequency = new FakeParam();
  readonly starts: number[] = [];
  start(when = 0): void {
    this.starts.push(when);
  }
  stop(): void {}
}

export class FakeSource extends FakeNode {
  buffer: unknown = null;
  readonly playbackRate = new FakeParam();
  readonly starts: Array<{ when: number; offset: number; duration: number }> = [];
  start(when: number, offset = 0, duration = 0): void {
    this.starts.push({ when, offset, duration });
  }
  stop(): void {}
}

export class FakePanner extends FakeNode {
  readonly pan = new FakeParam();
}

export class FakeContext {
  currentTime = CLOCK;
  readonly oscillators: FakeOscillator[] = [];
  readonly sources: FakeSource[] = [];
  readonly gains: FakeGain[] = [];
  readonly filters: FakeFilter[] = [];
  readonly panners: FakePanner[] = [];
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
    const filter = new FakeFilter();
    this.filters.push(filter);
    return filter;
  }
  createGain(): FakeGain {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
  createStereoPanner(): FakePanner {
    const panner = new FakePanner();
    this.panners.push(panner);
    return panner;
  }
}

export interface Rig {
  readonly ctx: FakeContext;
  readonly bus: VoiceBus;
  readonly master: FakeNode;
  readonly reverb: FakeNode;
}

export function makeRig(): Rig {
  const ctx = new FakeContext();
  const master = new FakeNode();
  const reverb = new FakeNode();
  const bus = {
    ctx: ctx as unknown as AudioContext,
    master: master as unknown as GainNode,
    reverb: reverb as unknown as ConvolverNode,
    noise: { duration: 2 } as unknown as AudioBuffer,
  };
  return { ctx, bus, master, reverb };
}

export interface BankCall {
  bus: VoiceBus;
  key: string;
  options: SamplePlayOptions;
}

export function fakeBank(result: boolean): { bank: SampleBank; calls: BankCall[] } {
  const calls: BankCall[] = [];
  const play = (bus: VoiceBus, key: string, options: SamplePlayOptions = {}): boolean => {
    calls.push({ bus, key, options });
    return result;
  };
  return { bank: { has: () => result, play } as unknown as SampleBank, calls };
}

/** Envelope gains are the only gains that got exponential envelopes. */
export function envelopes(rig: Rig): FakeGain[] {
  return rig.ctx.gains.filter((gain) => gain.gain.ramps.length > 0);
}

export function chain(rig: Rig): { input: FakeGain; level: FakeGain; filters: FakeFilter[] } {
  return {
    input: rig.ctx.gains[0] as FakeGain,
    level: rig.ctx.gains[1] as FakeGain,
    filters: rig.ctx.filters.slice(0, 3),
  };
}

export function allNodes(rig: Rig): FakeNode[] {
  return [...rig.ctx.gains, ...rig.ctx.filters, ...rig.ctx.panners, ...rig.ctx.oscillators, ...rig.ctx.sources];
}
