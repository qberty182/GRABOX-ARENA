/**
 * GRÅBOX — shared WebAudio voice primitives.
 *
 * Every sound in the game is a short-lived graph of filtered noise bursts and
 * enveloped oscillators. This module owns only the plumbing: scheduling,
 * envelopes, reverb sends and error isolation. No files, no base64, no state.
 * A dropped voice must never interrupt play, so every node call is guarded.
 */

export interface VoiceBus {
  ctx: AudioContext;
  master: GainNode;
  reverb: ConvolverNode;
  noise: AudioBuffer;
}

export interface NoiseHit {
  type: BiquadFilterType;
  /** Starting cutoff/centre in Hz. */
  freq: number;
  toFreq?: number;
  /** Filter resonance; defaults to 0.8. */
  q?: number;
  /** Peak gain of the envelope. */
  gain: number;
  /** Seconds from the start of the hit to its peak. */
  attack: number;
  /** Seconds from the peak until the exponential tail is silent. */
  decay: number;
  /** Seconds after "now" at which the hit begins; defaults to 0. */
  at?: number;
  /** Buffer playback rate; also shifts the noise colour. Defaults to 1. */
  rate?: number;
  /** Reverb send relative to dry (0 = fully dry). Defaults to 0.8. */
  wet?: number;
}

export interface ToneHit {
  freq: number;
  toFreq?: number;
  gain: number;
  attack: number;
  decay: number;
  type?: OscillatorType;
  at?: number;
  wet?: number;
}

export const MIN_GAIN = 0.0001;
const MAX_FREQ = 16000;
const MIN_FREQ = 20;

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** Multiplier for a small, human variation window (e.g. jitter(0.04) ≈ 0.96–1.04). */
export function jitter(spread: number): number {
  return 1 + (Math.random() * 2 - 1) * spread;
}

function safeFreq(value: number): number {
  return Number.isFinite(value) ? clamp(value, MIN_FREQ, MAX_FREQ) : 440;
}

/** Dry signal always reaches master; a scaled copy feeds the shared reverb. */
function connectOut(bus: VoiceBus, env: GainNode, wet: number): void {
  env.connect(bus.master);
  const send = Number.isFinite(wet) ? wet : 0;
  if (send <= 0.001) return;
  const wetGain = bus.ctx.createGain();
  wetGain.gain.value = clamp(send, 0, 3);
  env.connect(wetGain);
  wetGain.connect(bus.reverb);
}

function startTime(bus: VoiceBus, at: number | undefined): number {
  const offset = Number.isFinite(at) ? Math.max(0, at ?? 0) : 0;
  return bus.ctx.currentTime + 0.002 + offset;
}

/** Short filtered-noise burst with an exponential attack/decay envelope. */
export function noiseHit(bus: VoiceBus, spec: NoiseHit): void {
  const { ctx, noise } = bus;
  const level = spec.gain;
  if (!(level > 0) || !Number.isFinite(level)) return;
  const t0 = startTime(bus, spec.at);
  const attack = Math.max(0.0008, Number.isFinite(spec.attack) ? spec.attack : 0.002);
  const decay = Math.max(0.008, Number.isFinite(spec.decay) ? spec.decay : 0.05);
  const end = t0 + attack + decay;
  try {
    const rate = clamp(Number.isFinite(spec.rate) ? (spec.rate ?? 1) : 1, 0.25, 4);
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.playbackRate.value = rate;
    const filter = ctx.createBiquadFilter();
    filter.type = spec.type;
    filter.Q.value = Math.max(0.0001, Number.isFinite(spec.q) ? (spec.q ?? 0.8) : 0.8);
    filter.frequency.setValueAtTime(safeFreq(spec.freq), t0);
    if (spec.toFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(safeFreq(spec.toFreq), Math.max(t0 + 0.006, end));
    }
    const env = ctx.createGain();
    // An AudioParam starts at 1.0; without this the first render quantum would
    // let the filter's start-up transient through at full level (an audible
    // single-sample click). Start silent, then automate from t0.
    env.gain.value = MIN_GAIN;
    env.gain.setValueAtTime(MIN_GAIN, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), t0 + attack);
    env.gain.exponentialRampToValueAtTime(MIN_GAIN, end);
    source.connect(filter);
    filter.connect(env);
    connectOut(bus, env, spec.wet ?? 0.8);
    // Start at a random point so repeated shots never sound like the same sample.
    const need = (attack + decay + 0.08) * rate;
    const offset = Math.random() * Math.max(0, noise.duration - need);
    source.start(t0, offset);
    source.stop(end + 0.05);
  } catch {
    /* a dropped voice must never interrupt play */
  }
}

/** Enveloped oscillator with an optional exponential pitch sweep. */
export function toneHit(bus: VoiceBus, spec: ToneHit): void {
  const { ctx } = bus;
  const level = spec.gain;
  if (!(level > 0) || !Number.isFinite(level)) return;
  const t0 = startTime(bus, spec.at);
  const attack = Math.max(0.0008, Number.isFinite(spec.attack) ? spec.attack : 0.002);
  const decay = Math.max(0.01, Number.isFinite(spec.decay) ? spec.decay : 0.05);
  const end = t0 + attack + decay;
  try {
    const osc = ctx.createOscillator();
    osc.type = spec.type ?? 'sine';
    osc.frequency.setValueAtTime(safeFreq(spec.freq), t0);
    if (spec.toFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(safeFreq(spec.toFreq), Math.max(t0 + 0.008, end));
    }
    const env = ctx.createGain();
    // See noiseHit: never leave the default 1.0 gain armed before t0.
    env.gain.value = MIN_GAIN;
    env.gain.setValueAtTime(MIN_GAIN, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), t0 + attack);
    env.gain.exponentialRampToValueAtTime(MIN_GAIN, end);
    osc.connect(env);
    connectOut(bus, env, spec.wet ?? 0.8);
    osc.start(t0);
    osc.stop(end + 0.05);
  } catch {
    /* ignore — silence is always an acceptable fallback */
  }
}
