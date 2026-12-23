import type { WeaponId } from '../data/weapons';
import type { NoiseHit, ToneHit } from './bus';
import { SAMPLE_LEVELS, SAMPLE_PEAKS } from './sample-bank';
import { VARIATION } from './variation';

/**
 * GRÅBOX — dry near-field player-shot profiles.
 *
 * The active shot files are three dry ElevenLabs SFX takes per weapon, trimmed
 * to the attack (0.37–1.04 s, 44.1 kHz stereo) and loudness-matched by
 * `tools/fetch-elevenlabs.mjs`. `sample-bank.ts` marks them `'dry'`, so
 * `NearFieldVoice` plays the whole file from 0 with only soft anti-click fades
 * (`resolveNearFieldWindow` in `near-field.ts`). The previous Tabasco CC0
 * recordings remain as documented reserves; only `'roomy'` sources use the
 * legacy `sample` crop below.
 *
 * Built for weight, not just crack: the full sample keeps attack + body + tail
 * through a lower high-pass and a lifted low shelf; longer low-mid/punch layers
 * and a body tone per weapon add chest; the hip ↔ ADS EQ/level blend still
 * lifts a presence band below the headshot ping (2.1–2.6 kHz vs. 3.35/5.03 kHz).
 * The synthetic layers and EQ below are unchanged from the Tabasco-tuned pass;
 * the new takes are RMS-matched to the same -16/-14/-15 dBFS targets, so the
 * gain budget and EQ apply without retuning. All numbers are pure data so the
 * gain budget and EQ can be tested in Node.
 */

export interface NearFieldEq {
  /** Fixed high-pass that removes sub/room rumble before the shelf/EQ blend. */
  highpassHz: number;
  highpassQ: number;
  lowShelfHz: number;
  /** Hipfire low-shelf lift: keeps the recorded body and adds low-mid weight. */
  hipLowShelfDb: number;
  /** ADS keeps the old, tighter low shelf (unchanged values). */
  adsLowShelfDb: number;
  presenceHz: number;
  presenceQ: number;
  hipPresenceDb: number;
  adsPresenceDb: number;
  /** Linear output trim after the EQ; ADS stays ~11–13 % lower. Sits before the
   * unchanged master (0.78) and limiter. */
  hipLevel: number;
  adsLevel: number;
}

/** Per-weapon sample data: the legacy roomy crop; `trim` applies to every character. */
export interface NearFieldSampleWindow {
  /** Roomy only: seconds to skip (the baked pre-roll). */
  startAt: number;
  /** Roomy only: source seconds to play from `startAt`. */
  playFor: number;
  /** Roomy only: output-clock fades at the window start/end. */
  fadeIn: number;
  fadeOut: number;
  /** Gain trim relative to the sample group's calibrated base level. */
  trim: number;
}

export interface NearFieldLayers {
  readonly noise: readonly NoiseHit[];
  readonly tone: readonly ToneHit[];
}

export interface NearFieldProfile {
  readonly eq: NearFieldEq;
  readonly sample: NearFieldSampleWindow;
  /** Immediate crack, low-mid punch and body tone (all start at t0). */
  readonly attack: NearFieldLayers;
  /** Short delayed mechanical tick/bolt character on the same dry chain. */
  readonly mech: NearFieldLayers;
}

/**
 * Layer recipes. Every layer is dry (`wet: 0`); `at` is seconds after the shot.
 * Gains share the sample's gated gain. Versus the old 80–200 ms pass the high
 * crack is trimmed and the low-mid/body bands plus body tones are stronger and
 * longer: SMG lightest/quickest, carbine middle, marksman heaviest.
 */
export const NEAR_FIELD_PROFILES: Readonly<Record<WeaponId, NearFieldProfile>> = {
  carbine: {
    eq: {
      highpassHz: 80,
      highpassQ: 0.7,
      lowShelfHz: 180,
      hipLowShelfDb: 2.0,
      adsLowShelfDb: -1.2,
      presenceHz: 2300,
      presenceQ: 0.9,
      hipPresenceDb: -0.3,
      adsPresenceDb: 1.6,
      hipLevel: 1.48,
      adsLevel: 1.3024,
    },
    // Roomy fallback crop only: dry plays the whole trimmed file from 0.
    sample: { startAt: 0.021, playFor: 0.128, fadeIn: 0.0007, fadeOut: 0.08, trim: 1 },
    attack: {
      noise: [
        // Dry muzzle crack, mid slap, low-mid punch and a chesty low-pass body.
        { type: 'highpass', freq: 2800, toFreq: 1500, q: 0.7, gain: 0.055, attack: 0.0008, decay: 0.014, rate: 1.08, wet: 0 },
        { type: 'bandpass', freq: 1300, toFreq: 650, q: 0.6, gain: 0.05, attack: 0.0008, decay: 0.028, rate: 1.04, wet: 0 },
        { type: 'bandpass', freq: 430, toFreq: 190, q: 0.95, gain: 0.085, attack: 0.0015, decay: 0.055, rate: 0.9, wet: 0 },
        { type: 'lowpass', freq: 700, toFreq: 260, q: 0.75, gain: 0.04, attack: 0.0018, decay: 0.08, rate: 0.85, wet: 0 },
      ],
      tone: [
        // Longer body thump + sub, plus a low-mid "box" tone for chest weight.
        { freq: 152, toFreq: 58, gain: 0.082, attack: 0.0015, decay: 0.075, wet: 0 },
        { freq: 92, toFreq: 50, gain: 0.034, attack: 0.002, decay: 0.065, type: 'triangle', wet: 0 },
        { freq: 330, toFreq: 160, gain: 0.026, attack: 0.0018, decay: 0.055, type: 'triangle', wet: 0 },
      ],
    },
    mech: {
      noise: [
        { type: 'bandpass', freq: 2200, toFreq: 1600, q: 3, gain: 0.025, attack: 0.0008, decay: 0.02, at: 0.011, wet: 0 },
      ],
      tone: [{ freq: 1250, toFreq: 950, gain: 0.009, attack: 0.001, decay: 0.024, at: 0.012, type: 'triangle', wet: 0 }],
    },
  },
  smg: {
    eq: {
      highpassHz: 110,
      highpassQ: 0.72,
      lowShelfHz: 195,
      hipLowShelfDb: 1.2,
      adsLowShelfDb: -1.3,
      presenceHz: 2600,
      presenceQ: 0.85,
      hipPresenceDb: -0.4,
      adsPresenceDb: 1.6,
      hipLevel: 1.02,
      adsLevel: 0.8874,
    },
    // Roomy fallback crop only: dry plays the whole trimmed file from 0.
    sample: { startAt: 0.0135, playFor: 0.08, fadeIn: 0.0006, fadeOut: 0.045, trim: 0.86 },
    attack: {
      noise: [
        // Still the brightest, shortest crack; now with a short low-mid body.
        { type: 'highpass', freq: 3200, toFreq: 1800, q: 0.72, gain: 0.055, attack: 0.0007, decay: 0.011, rate: 1.12, wet: 0 },
        { type: 'bandpass', freq: 1800, toFreq: 900, q: 0.75, gain: 0.045, attack: 0.0008, decay: 0.019, rate: 1.06, wet: 0 },
        { type: 'bandpass', freq: 520, toFreq: 220, q: 0.9, gain: 0.06, attack: 0.0012, decay: 0.038, rate: 0.92, wet: 0 },
        { type: 'lowpass', freq: 800, toFreq: 320, q: 0.7, gain: 0.024, attack: 0.0014, decay: 0.055, rate: 0.88, wet: 0 },
      ],
      tone: [
        { freq: 242, toFreq: 118, gain: 0.055, attack: 0.0012, decay: 0.04, type: 'triangle', wet: 0 },
        { freq: 128, toFreq: 78, gain: 0.022, attack: 0.0016, decay: 0.036, wet: 0 },
        { freq: 360, toFreq: 180, gain: 0.02, attack: 0.0014, decay: 0.045, type: 'triangle', wet: 0 },
      ],
    },
    mech: {
      noise: [
        { type: 'bandpass', freq: 2800, toFreq: 2100, q: 3.2, gain: 0.02, attack: 0.0008, decay: 0.015, at: 0.0075, wet: 0 },
      ],
      tone: [{ freq: 1950, toFreq: 1650, gain: 0.0075, attack: 0.001, decay: 0.019, at: 0.008, type: 'triangle', wet: 0 }],
    },
  },
  marksman: {
    eq: {
      highpassHz: 48,
      highpassQ: 0.7,
      lowShelfHz: 150,
      hipLowShelfDb: 2.8,
      adsLowShelfDb: -0.9,
      presenceHz: 2100,
      presenceQ: 0.9,
      hipPresenceDb: -0.3,
      adsPresenceDb: 1.5,
      hipLevel: 1.18,
      adsLevel: 1.0502,
    },
    // Roomy fallback crop only: dry plays the whole trimmed file from 0.
    sample: { startAt: 0.02, playFor: 0.2, fadeIn: 0.0008, fadeOut: 0.125, trim: 0.98 },
    attack: {
      noise: [
        // Hard crack, mid slap, a wider/longer low boom and a low-mid body layer.
        { type: 'highpass', freq: 2500, toFreq: 1300, q: 0.68, gain: 0.07, attack: 0.0008, decay: 0.02, rate: 1.02, wet: 0 },
        { type: 'bandpass', freq: 1550, toFreq: 700, q: 0.65, gain: 0.055, attack: 0.0009, decay: 0.032, rate: 1, wet: 0 },
        { type: 'lowpass', freq: 240, toFreq: 90, q: 0.8, gain: 0.1, attack: 0.0018, decay: 0.085, rate: 0.82, wet: 0 },
        { type: 'lowpass', freq: 900, toFreq: 300, q: 0.75, gain: 0.045, attack: 0.002, decay: 0.1, rate: 0.78, wet: 0 },
      ],
      tone: [
        // Long, heavy body tone (130 ms) + sub + a short low-mid "timber" knock.
        { freq: 116, toFreq: 46, gain: 0.115, attack: 0.0018, decay: 0.13, wet: 0 },
        { freq: 64, toFreq: 40, gain: 0.05, attack: 0.0025, decay: 0.115, type: 'triangle', wet: 0 },
        { freq: 280, toFreq: 130, gain: 0.03, attack: 0.002, decay: 0.075, type: 'triangle', wet: 0 },
      ],
    },
    mech: {
      noise: [
        { type: 'lowpass', freq: 480, toFreq: 220, q: 0.8, gain: 0.022, attack: 0.0015, decay: 0.038, at: 0.022, rate: 0.85, wet: 0 },
        { type: 'bandpass', freq: 1250, toFreq: 900, q: 2.6, gain: 0.024, attack: 0.001, decay: 0.042, at: 0.022, wet: 0 },
      ],
      tone: [{ freq: 820, toFreq: 650, gain: 0.011, attack: 0.001, decay: 0.046, at: 0.024, type: 'triangle', wet: 0 }],
    },
  },
};

export function weaponNearFieldProfile(weaponId: WeaponId): NearFieldProfile {
  return NEAR_FIELD_PROFILES[weaponId] ?? NEAR_FIELD_PROFILES.carbine;
}

export interface ResolvedNearFieldEq {
  highpassHz: number;
  highpassQ: number;
  lowShelfHz: number;
  lowShelfDb: number;
  presenceHz: number;
  presenceQ: number;
  presenceDb: number;
  level: number;
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/** dB → linear amplitude gain (safe for bad input). */
export function dbToGain(db: number): number {
  return Math.pow(10, finiteOr(db, 0) / 20);
}

/** Smooth 0..1 hip→ADS blend; bad/out-of-range input clamps to the nearest end. */
export function adsMix(adsProgress: number): number {
  const t = clamp(finiteOr(adsProgress, 0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * EQ values for one shot: hipfire/ADS ends are interpolated by `adsMix`, so a
 * half-raised weapon blends smoothly. Unknown ids fall back to the carbine.
 */
export function resolveNearFieldEq(weaponId: WeaponId, adsProgress = 0): ResolvedNearFieldEq {
  const { eq } = weaponNearFieldProfile(weaponId);
  const mix = adsMix(adsProgress);
  const blend = (hip: number, ads: number): number => hip + (ads - hip) * mix;
  return {
    highpassHz: eq.highpassHz,
    highpassQ: eq.highpassQ,
    lowShelfHz: eq.lowShelfHz,
    lowShelfDb: blend(eq.hipLowShelfDb, eq.adsLowShelfDb),
    presenceHz: eq.presenceHz,
    presenceQ: eq.presenceQ,
    presenceDb: blend(eq.hipPresenceDb, eq.adsPresenceDb),
    level: blend(eq.hipLevel, eq.adsLevel),
  };
}

export interface NearFieldPeakBudget {
  weaponId: WeaponId;
  /** Gated gain used for the budget (defaults to the fresh profile ceiling 1.06). */
  gateGain: number;
  /** Wet-mix input peak of the CC0 sample / sum of all synthetic layer peaks. */
  samplePeak: number;
  layerPeak: number;
  /** Sample + layers, before EQ. Conservative upper bound (all peaks in phase). */
  inputPeak: number;
  /** Largest linear boost of the low-shelf / presence bands for this aim state. */
  eqBandGain: number;
  /** inputPeak × level × eqBandGain, still before master 0.78 and the limiter.
   * Only an upper bound; the real attack peaks are not all in phase. */
  preMasterCeiling: number;
}

/** Sum of every attack/mech layer peak for a weapon (calibration helper). */
export function layerPeakSum(weaponId: WeaponId): number {
  const profile = weaponNearFieldProfile(weaponId);
  let sum = 0;
  for (const layer of [...profile.attack.noise, ...profile.mech.noise]) sum += layer.gain;
  for (const layer of [...profile.attack.tone, ...profile.mech.tone]) sum += layer.gain;
  return sum;
}

/** Conservative peak accounting before the calibrated master/limiter. The real
 * peak is lower (the sample attack peaks a few ms after the synthetic crack). */
export function nearFieldPeakBudget(
  weaponId: WeaponId,
  adsProgress = 0,
  gateGain = 1 + VARIATION.playerShot.gainSpread,
): NearFieldPeakBudget {
  const id = NEAR_FIELD_PROFILES[weaponId] ? weaponId : 'carbine';
  const profile = weaponNearFieldProfile(id);
  const eq = resolveNearFieldEq(id, adsProgress);
  const gate = clamp(finiteOr(gateGain, 0), 0, 1.25);
  const sampleBase = SAMPLE_LEVELS[`shot:${id}`] ?? 0.7;
  const sampleSourcePeak = SAMPLE_PEAKS[`shot:${id}`] ?? 0.94;
  const samplePeak = profile.sample.trim * sampleBase * sampleSourcePeak * gate;
  const layerPeak = layerPeakSum(id) * gate;
  const inputPeak = samplePeak + layerPeak;
  const eqBandGain = Math.max(1, dbToGain(eq.lowShelfDb), dbToGain(eq.presenceDb));
  return {
    weaponId: id,
    gateGain: gate,
    samplePeak,
    layerPeak,
    inputPeak,
    eqBandGain,
    preMasterCeiling: inputPeak * eq.level * eqBandGain,
  };
}
