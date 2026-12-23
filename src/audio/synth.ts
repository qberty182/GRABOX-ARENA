import type { SurfaceKind } from '../data/types';
import { jitter, noiseHit, toneHit, type NoiseHit, type ToneHit, type VoiceBus } from './bus';

/**
 * GRÅBOX — body and movement voices: footsteps per surface, jump and landing.
 *
 * Pure WebAudio: no files, no base64, no game state. The shared primitives in
 * `bus.ts` send every voice dry to the master bus and through the generated
 * room reverb; the manager's compressor is the final safety net.
 */

export type { VoiceBus } from './bus';

interface StepRecipe {
  noise: NoiseHit;
  body: ToneHit;
  ring?: ToneHit;
}

const NOISE_SECONDS = 2;
const IMPULSE_SECONDS = 0.55;

/** Each surface has its own footstep: dull thud, scrape or metallic ring. */
const STEP_RECIPES: Record<SurfaceKind, StepRecipe> = {
  concrete: {
    noise: { type: 'lowpass', freq: 560, toFreq: 220, q: 0.7, gain: 0.33, attack: 0.004, decay: 0.08, wet: 1 },
    body: { freq: 88, toFreq: 55, gain: 0.155, attack: 0.004, decay: 0.072, wet: 0.8 },
  },
  dark: {
    noise: { type: 'lowpass', freq: 320, toFreq: 150, q: 0.8, gain: 0.33, attack: 0.005, decay: 0.11, wet: 1 },
    body: { freq: 60, toFreq: 38, gain: 0.19, attack: 0.005, decay: 0.1, wet: 0.8 },
  },
  metal: {
    noise: { type: 'bandpass', freq: 1350, toFreq: 860, q: 1.15, gain: 0.27, attack: 0.004, decay: 0.13, wet: 1 },
    body: { freq: 166, toFreq: 104, gain: 0.077, attack: 0.004, decay: 0.117, wet: 0.8 },
    ring: { freq: 1180, toFreq: 1110, gain: 0.092, attack: 0.002, decay: 0.17, type: 'triangle', wet: 1 },
  },
  grate: {
    noise: { type: 'highpass', freq: 1400, toFreq: 1000, q: 0.6, gain: 0.19, attack: 0.004, decay: 0.12, wet: 1 },
    body: { freq: 236, toFreq: 148, gain: 0.046, attack: 0.004, decay: 0.108, wet: 0.8 },
    ring: { freq: 2080, toFreq: 1950, gain: 0.07, attack: 0.002, decay: 0.17, type: 'triangle', wet: 1 },
  },
  hazard: {
    noise: { type: 'bandpass', freq: 760, toFreq: 520, q: 0.9, gain: 0.37, attack: 0.004, decay: 0.07, wet: 1 },
    body: { freq: 146, toFreq: 92, gain: 0.175, attack: 0.004, decay: 0.063, wet: 0.8 },
    ring: { freq: 980, toFreq: 930, gain: 0.046, attack: 0.002, decay: 0.17, type: 'triangle', wet: 1 },
  },
};

/** Long enough for every noise layer, including the marksman's echo tail. */
export function makeNoise(ctx: BaseAudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * NOISE_SECONDS);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Short, dark room tail: decaying stereo noise, not a cathedral. */
export function makeImpulse(ctx: BaseAudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * IMPULSE_SECONDS));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      const tail = 1 - i / length;
      data[i] = (Math.random() * 2 - 1) * tail * tail * tail;
    }
  }
  return buffer;
}

/** Footstep: body thump + surface-coloured scrape; slightly varied every time. */
export function playStep(bus: VoiceBus, surface: SurfaceKind): void {
  const recipe = STEP_RECIPES[surface] ?? STEP_RECIPES.concrete;
  const pitch = jitter(0.055);
  const gain = jitter(0.08);
  const rate = jitter(0.16);
  const { noise, body, ring } = recipe;
  noiseHit(bus, {
    ...noise,
    freq: noise.freq * pitch,
    toFreq: (noise.toFreq ?? noise.freq) * pitch,
    gain: noise.gain * gain,
    rate,
  });
  toneHit(bus, {
    ...body,
    freq: body.freq * pitch,
    toFreq: (body.toFreq ?? body.freq) * pitch,
    gain: body.gain * gain,
  });
  if (ring) {
    toneHit(bus, {
      ...ring,
      freq: ring.freq * pitch,
      toFreq: (ring.toFreq ?? ring.freq) * pitch,
      gain: ring.gain * gain,
    });
  }
}

/** Jump: a soft upward rustle and a quick low push-off. */
export function playJump(bus: VoiceBus): void {
  const vary = jitter(0.06);
  noiseHit(bus, {
    type: 'bandpass',
    freq: 380 * vary,
    toFreq: 980 * vary,
    q: 0.9,
    gain: 0.21,
    attack: 0.014,
    decay: 0.11,
    rate: jitter(0.08),
    wet: 0.8,
  });
  toneHit(bus, { freq: 116 * vary, toFreq: 64, gain: 0.15, attack: 0.006, decay: 0.1, wet: 0.7 });
}

/** Landing: weightier thud scaled by impact speed (m/s from the simulation). */
export function playLand(bus: VoiceBus, impact: number): void {
  const raw = Number.isFinite(impact) ? Math.max(0, impact) : 6;
  const strength = Math.min(1, Math.max(0.15, raw / 12));
  const vary = jitter(0.08);
  toneHit(bus, {
    freq: (128 + strength * 24) * vary,
    toFreq: 44,
    gain: 0.08 + strength * 0.19,
    attack: 0.006,
    decay: 0.13 + strength * 0.1,
    wet: 0.7,
  });
  noiseHit(bus, {
    type: 'lowpass',
    freq: 620 * vary,
    toFreq: 150,
    q: 0.7,
    gain: 0.05 + strength * 0.09,
    attack: 0.005,
    decay: 0.09 + strength * 0.08,
    rate: 0.78,
    wet: 0.9,
  });
}
