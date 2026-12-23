import type { WeaponId } from '../data/weapons';
import {
  clamp,
  jitter,
  noiseHit,
  toneHit,
  type NoiseHit,
  type ToneHit,
  type VoiceBus,
} from './bus';
import { centsToRate } from './variation';

/**
 * GRÅBOX — weapon voices.
 *
 * Three deliberately different reports, all built from filtered noise and
 * enveloped oscillators:
 *   carbine  — dry high crack + mid body + low thump + a short metallic ring (~0.22 s)
 *   smg      — brighter, shorter pop with very little low end (fits 920 rpm)
 *   marksman — huge low boom with a hard slap-back and a long rolling tail (~0.6 s)
 * `playShot` also drives bot fire: a gain/muffle pair turns the same character
 * into a distance-damped shot without touching the player's mix.
 */

export interface ShotOptions {
  /** Overall gain multiplier (1 = player shot). */
  gain?: number;
  /** 0..1 distance colouring: tames highs and makes the shot darker. */
  muffle?: number;
  /** Multiplier for the recipe's own reverb sends. */
  wet?: number;
  /**
   * Explicit pitch shift in cents from the combat gate. When set, the recipe's
   * own random gain/pitch jitter is switched off so the controlled variation
   * lands exactly once (the sample path gets the same cents via `rate`).
   */
  detuneCents?: number;
  /**
   * Relative random spread for the noise-layer playback rate; 0 disables it.
   * Defaults to 0.03 for direct calls and to 0 when `detuneCents` is set.
   */
  rateJitter?: number;
  /**
   * Dry, short fallback for the player's near-field chain: drops the baked
   * slap-back/echo layers, caps every decay and removes reverb sends. Bot and
   * direct calls leave this false and keep the distant full recipe.
   */
  nearField?: boolean;
}

interface ShotRecipe {
  /** Per-weapon loudness trim so the lighter SMG still reads as a weapon. */
  level: number;
  noise: NoiseHit[];
  tone: ToneHit[];
}

const RECIPES: Record<WeaponId, ShotRecipe> = {
  carbine: {
    level: 1,
    noise: [
      // Dry crack, then the body and the low air push behind it.
      { type: 'highpass', freq: 2600, toFreq: 1500, q: 0.7, gain: 0.6, attack: 0.001, decay: 0.04, rate: 1.04, wet: 0.5 },
      { type: 'bandpass', freq: 1050, toFreq: 440, q: 0.65, gain: 0.5, attack: 0.0015, decay: 0.072, wet: 0.8 },
      { type: 'lowpass', freq: 520, toFreq: 170, q: 0.7, gain: 0.22, attack: 0.003, decay: 0.13, rate: 0.85, wet: 0.5 },
      // Short metallic ring and a little airy room tail.
      { type: 'bandpass', freq: 3300, toFreq: 2300, q: 2.6, gain: 0.1, attack: 0.004, decay: 0.16, at: 0.014, rate: 1.12, wet: 1.4 },
      { type: 'lowpass', freq: 900, toFreq: 320, q: 0.6, gain: 0.055, attack: 0.02, decay: 0.15, at: 0.05, rate: 0.8, wet: 1.2 },
    ],
    tone: [
      { freq: 152, toFreq: 52, gain: 0.42, attack: 0.002, decay: 0.14, wet: 0.3 },
      { freq: 86, toFreq: 46, gain: 0.16, attack: 0.003, decay: 0.12, type: 'triangle', wet: 0.3 },
      { freq: 1860, toFreq: 1620, gain: 0.06, attack: 0.003, decay: 0.17, at: 0.02, type: 'triangle', wet: 1.6 },
    ],
  },
  smg: {
    level: 1.42,
    noise: [
      // Bright snap and a short mid "pop"; only a whisper of low end.
      { type: 'highpass', freq: 3100, toFreq: 1900, q: 0.75, gain: 0.38, attack: 0.001, decay: 0.022, rate: 1.12, wet: 0.3 },
      { type: 'bandpass', freq: 1750, toFreq: 700, q: 0.9, gain: 0.32, attack: 0.0012, decay: 0.045, rate: 1.05, wet: 0.5 },
      { type: 'lowpass', freq: 480, toFreq: 210, q: 0.7, gain: 0.12, attack: 0.002, decay: 0.065, rate: 0.9, wet: 0.2 },
      { type: 'bandpass', freq: 3900, toFreq: 2900, q: 2.2, gain: 0.05, attack: 0.003, decay: 0.07, at: 0.022, wet: 1 },
      { type: 'bandpass', freq: 1200, toFreq: 500, q: 0.8, gain: 0.05, attack: 0.015, decay: 0.08, at: 0.03, rate: 0.9, wet: 1.1 },
    ],
    tone: [
      { freq: 205, toFreq: 96, gain: 0.16, attack: 0.002, decay: 0.06, type: 'triangle', wet: 0.15 },
      { freq: 2400, toFreq: 2150, gain: 0.03, attack: 0.002, decay: 0.06, at: 0.01, type: 'triangle', wet: 1 },
    ],
  },
  marksman: {
    level: 0.94,
    noise: [
      // Hard crack, a wide low boom and a metallic snap at the muzzle.
      { type: 'highpass', freq: 1500, toFreq: 650, q: 0.65, gain: 0.6, attack: 0.001, decay: 0.05, rate: 0.95, wet: 0.7 },
      { type: 'lowpass', freq: 1700, toFreq: 130, q: 0.8, gain: 0.6, attack: 0.002, decay: 0.3, rate: 0.68, wet: 1.2 },
      { type: 'bandpass', freq: 2700, toFreq: 1700, q: 1.8, gain: 0.15, attack: 0.002, decay: 0.055, at: 0.004, wet: 1 },
      // Hard slap-back, a darker second return and a distant rumble — the echo.
      { type: 'lowpass', freq: 1500, toFreq: 420, q: 0.8, gain: 0.19, attack: 0.02, decay: 0.24, at: 0.082, rate: 0.8, wet: 1.5 },
      { type: 'bandpass', freq: 760, toFreq: 280, q: 0.9, gain: 0.1, attack: 0.03, decay: 0.25, at: 0.2, rate: 0.7, wet: 2 },
      { type: 'lowpass', freq: 380, toFreq: 120, q: 0.7, gain: 0.065, attack: 0.05, decay: 0.22, at: 0.34, rate: 0.6, wet: 2.2 },
    ],
    tone: [
      { freq: 112, toFreq: 30, gain: 0.78, attack: 0.004, decay: 0.44, wet: 0.35 },
      { freq: 64, toFreq: 36, gain: 0.32, attack: 0.006, decay: 0.32, type: 'triangle', wet: 0.3 },
      { freq: 2400, toFreq: 1850, gain: 0.05, attack: 0.003, decay: 0.16, at: 0.015, type: 'triangle', wet: 1.8 },
      { freq: 74, toFreq: 44, gain: 0.15, attack: 0.03, decay: 0.3, at: 0.2, wet: 1.4 },
    ],
  },
};

/** Player or bot shot. Returns nothing; bad input simply produces silence. */
export function playShot(bus: VoiceBus, weaponId: WeaponId, options: ShotOptions = {}): void {
  const recipe = RECIPES[weaponId] ?? RECIPES.carbine;
  // A controlled detune (from CombatGate) replaces the recipe's own random
  // gain/pitch jitter; otherwise direct callers keep the original loose feel.
  const controlled = Number.isFinite(options.detuneCents);
  const gain = clamp(Number.isFinite(options.gain) ? (options.gain ?? 1) : 1, 0, 2) * recipe.level * (controlled ? 1 : jitter(0.06));
  const pitch = controlled ? centsToRate(options.detuneCents ?? 0) : jitter(0.03);
  const muffle = clamp(Number.isFinite(options.muffle) ? (options.muffle ?? 0) : 0, 0, 0.85);
  const wetScale = Number.isFinite(options.wet) ? (options.wet ?? 1) : 1;
  const spread = Number.isFinite(options.rateJitter) ? clamp(options.rateJitter ?? 0, 0, 0.2) : controlled ? 0 : 0.03;
  const layerJitter = (): number => (spread > 0 ? jitter(spread) : 1);
  const nearField = options.nearField === true;
  // Distance eats the highs first: a far shot is mostly body and room.
  const colour = (freq: number): number => freq * (freq > 800 ? 1 - muffle * 0.5 : 1 - muffle * 0.12);
  for (const layer of recipe.noise) {
    if (nearField && (layer.at ?? 0) > 0.03) continue;
    noiseHit(bus, {
      ...layer,
      freq: colour(layer.freq * pitch),
      toFreq: layer.toFreq === undefined ? undefined : colour(layer.toFreq * pitch),
      gain: layer.gain * gain,
      decay: nearField ? Math.min(layer.decay, 0.06) : layer.decay,
      rate: (layer.rate ?? 1) * layerJitter() * (1 - muffle * 0.1),
      wet: nearField ? 0 : (layer.wet ?? 0.8) * wetScale,
    });
  }
  for (const layer of recipe.tone) {
    if (nearField && (layer.at ?? 0) > 0.03) continue;
    toneHit(bus, {
      ...layer,
      freq: layer.freq * pitch,
      toFreq: layer.toFreq === undefined ? undefined : layer.toFreq * pitch,
      gain: layer.gain * gain,
      decay: nearField ? Math.min(layer.decay, 0.08) : layer.decay,
      wet: nearField ? 0 : (layer.wet ?? 0.8) * wetScale,
    });
  }
}

/** Weight of the mechanism: the marksman's parts are heavier (lower) than the SMG's. */
function heft(weaponId: WeaponId): number {
  return weaponId === 'marksman' ? 0.86 : weaponId === 'smg' ? 1.1 : 1;
}

/** Dry click when the magazine is empty: firing pin + a small metallic knock. */
export function playEmpty(bus: VoiceBus, weaponId: WeaponId): void {
  const k = heft(weaponId);
  noiseHit(bus, { type: 'highpass', freq: 3000 * k, toFreq: 2000 * k, q: 0.8, gain: 0.15, attack: 0.0008, decay: 0.013, wet: 0.15 });
  noiseHit(bus, { type: 'bandpass', freq: 1400 * k, q: 2.4, gain: 0.075, attack: 0.001, decay: 0.028, at: 0.012, wet: 0.25 });
  toneHit(bus, { freq: 1650 * k, toFreq: 900 * k, gain: 0.065, attack: 0.001, decay: 0.028, type: 'triangle', wet: 0.2 });
  toneHit(bus, { freq: 230 * k, toFreq: 120 * k, gain: 0.07, attack: 0.002, decay: 0.035, wet: 0.1 });
}

/**
 * Reload sequence, scheduled on the audio clock so it fits any `duration`:
 * release click → magazine slides out → (60–64 %) heavy magazine clack in →
 * bolt / charging handle → lock tick. Most layers are dry so the sequence stays
 * crisp and can be cancelled cleanly by the manager if the reload is aborted.
 */
export function playReloadStart(bus: VoiceBus, weaponId: WeaponId, duration: number): void {
  const total = Number.isFinite(duration) ? clamp(duration, 0.6, 4) : 2;
  const k = heft(weaponId);
  const magIn = total * 0.64;
  const bolt = total * 0.83;

  // 1. Magazine release: light click + small knock.
  noiseHit(bus, { type: 'highpass', freq: 2400, toFreq: 1800, q: 0.8, gain: 0.17, attack: 0.001, decay: 0.018, wet: 0 });
  toneHit(bus, { freq: 210 * k, toFreq: 100 * k, gain: 0.15, attack: 0.002, decay: 0.04, wet: 0 });
  // 2. Magazine slides out (scrape) while the support hand shifts (cloth).
  noiseHit(bus, { type: 'bandpass', freq: 950 * k, toFreq: 480 * k, q: 0.9, gain: 0.11, attack: 0.02, decay: 0.12, at: 0.07, rate: 0.9, wet: 0 });
  noiseHit(bus, { type: 'bandpass', freq: 520, toFreq: 1100, q: 0.7, gain: 0.055, attack: 0.05, decay: 0.16, at: total * 0.2, rate: 0.9, wet: 0 });
  // 3. Magazine in: the heaviest, most satisfying clack of the sequence.
  noiseHit(bus, { type: 'lowpass', freq: 820, toFreq: 260, q: 0.7, gain: 0.34, attack: 0.002, decay: 0.07, at: magIn, rate: 0.85, wet: 0.08 });
  toneHit(bus, { freq: 214 * k, toFreq: 92 * k, gain: 0.3, attack: 0.002, decay: 0.085, at: magIn, wet: 0.08 });
  noiseHit(bus, { type: 'highpass', freq: 2800, toFreq: 2100, q: 0.8, gain: 0.13, attack: 0.001, decay: 0.018, at: magIn + 0.004, wet: 0 });
  // 4. Bolt / charging handle rack, then the lock tick.
  noiseHit(bus, { type: 'bandpass', freq: 1900 * k, toFreq: 760 * k, q: 1.2, gain: 0.23, attack: 0.012, decay: 0.1, at: bolt, wet: 0.1 });
  toneHit(bus, { freq: 1380 * k, toFreq: 1180 * k, gain: 0.065, attack: 0.004, decay: 0.12, at: bolt + 0.02, type: 'triangle', wet: 0.1 });
  noiseHit(bus, { type: 'highpass', freq: 3000, q: 0.8, gain: 0.12, attack: 0.001, decay: 0.016, at: bolt + 0.085, wet: 0 });
  toneHit(bus, { freq: 190 * k, toFreq: 100 * k, gain: 0.13, attack: 0.002, decay: 0.045, at: bolt + 0.085, wet: 0 });
}

/** Short "locked in" click when the reload completes. */
export function playReloadEnd(bus: VoiceBus, weaponId: WeaponId): void {
  const k = heft(weaponId);
  noiseHit(bus, { type: 'highpass', freq: 3200 * k, toFreq: 2200 * k, q: 0.8, gain: 0.18, attack: 0.001, decay: 0.018, wet: 0.3 });
  noiseHit(bus, { type: 'bandpass', freq: 1250 * k, toFreq: 700 * k, q: 1.6, gain: 0.15, attack: 0.001, decay: 0.04, at: 0.008, wet: 0.3 });
  toneHit(bus, { freq: 200 * k, toFreq: 105 * k, gain: 0.19, attack: 0.002, decay: 0.05, type: 'triangle', wet: 0.2 });
  toneHit(bus, { freq: 1500 * k, toFreq: 1200 * k, gain: 0.055, attack: 0.001, decay: 0.04, at: 0.006, type: 'triangle', wet: 0.3 });
}

/** Weapon swap: a light cloth rustle with a small metallic tick. */
export function playSwitch(bus: VoiceBus, weaponId: WeaponId): void {
  const k = heft(weaponId);
  noiseHit(bus, { type: 'bandpass', freq: 620, toFreq: 1300, q: 0.7, gain: 0.13, attack: 0.03, decay: 0.13, rate: 0.9, wet: 0.3 });
  noiseHit(bus, { type: 'bandpass', freq: 1900 * k, toFreq: 1100 * k, q: 1.5, gain: 0.07, attack: 0.004, decay: 0.055, at: 0.045, wet: 0.4 });
  toneHit(bus, { freq: 1750 * k, toFreq: 1480 * k, gain: 0.035, attack: 0.002, decay: 0.075, at: 0.045, type: 'triangle', wet: 0.5 });
  toneHit(bus, { freq: 150, toFreq: 95, gain: 0.07, attack: 0.01, decay: 0.08, wet: 0.15 });
}
