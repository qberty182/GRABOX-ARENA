import type { WeaponId } from '../data/weapons';

/**
 * GRÅBOX — dry near-field player-shot EQ profiles.
 *
 * The active shot files are three dry ElevenLabs SFX takes per weapon, trimmed
 * to the attack (0.37–1.04 s, 44.1 kHz stereo) and loudness-matched by
 * `tools/fetch-elevenlabs.mjs`. `sample-bank.ts` marks them `'dry'`, so
 * `NearFieldVoice` plays the whole file from 0 with only soft anti-click fades
 * (`resolveNearFieldWindow` in `near-field.ts`).
 *
 * The recorded WAV is the only shot track. The old additive crack/body/punch/
 * mech synth layers were removed (they played on top of the ElevenLabs take and
 * sounded like two shots at once), and the synthetic bot-shot fallback is gone
 * too: bots play the same recorded takes through a distance path. What remains
 * here is linear EQ and level only: high-pass → low shelf → presence peak →
 * hip↔ADS level trim.
 *
 * The EQ below was tuned in the earlier CC0-shot pass; the ElevenLabs takes are
 * RMS-matched to the same -16/-14/-15 dBFS targets, so the gain budget and EQ
 * apply without retuning. All numbers are pure data so the EQ can be tested in
 * Node.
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

/** Per-weapon sample trim; the legacy roomy crop is used only for `'roomy'` sources. */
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

export interface NearFieldProfile {
  readonly eq: NearFieldEq;
  readonly sample: NearFieldSampleWindow;
}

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
