import type { WeaponId } from '../data/weapons';
import { clamp, noiseHit, toneHit, type VoiceBus } from './bus';

/**
 * GRÅBOX — synthetic weapon handling voices (empty click, reload, swap).
 *
 * Weapon *shots* no longer use synthesis: both the player's near-field voice
 * and the bots' distant voice play one recorded ElevenLabs WAV from
 * `public/audio/weapons/` (see `near-field.ts` and `CombatAudio.botShot`).
 * The old layered shot recipes and their synthetic fallback have been removed,
 * so no synthetic report can stack onto a WAV or replace it. These handling
 * sounds are still synthesised, as they always were.
 */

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
