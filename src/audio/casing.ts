import type { WeaponId } from '../data/weapons';
import { clamp, noiseHit, toneHit, type VoiceBus } from './bus';
import { centsToRate, randomUnit } from './variation';

/**
 * GRÅBOX — brass casing clink (synthesised, no binary assets).
 *
 * ON: `ENABLE_CASING_AUDIO` is true, so `CombatAudio` schedules the clink after
 * a played player shot. `CASING_LEVEL_TRIM` keeps the whole voice at about
 * −2,85 dB so it sits under the shot instead of competing with it; flip the
 * flag to false to silence the voice again without removing it.
 *
 * A fired case lands on the concrete a beat after the shot: a tiny bright
 * contact tick, a few inharmonic brass partials that ring for ~0.06–0.13 s and
 * one quieter bounce. Per weapon:
 *   smg      — small, high, quickest (4350 Hz, 55 ms ring)
 *   carbine  — middle reference (3250 Hz, 82 ms ring)
 *   marksman — heavy case, lands later and lower (2300 Hz, 128 ms ring) with a
 *              short low "clack" underneath
 * The whole voice is scheduled on the audio clock via `at` (seconds after
 * `ctx.currentTime`), so the landing delay is sample-accurate. Gain stays well
 * under the shot voices: after `CASING_LEVEL_TRIM` (0.72) and the gate's
 * maximum casing gain (1.08) the sum of all layer peaks is ≤ 0.20 before the
 * limiter, compared with 0.70–0.86 for the shot sample levels. Casing clinks
 * are gated by `CombatGate` so automatic fire never stacks them. Never throws:
 * a missing bus/context or broken node simply means silence.
 */

/**
 * Master switch for the synthetic casing clink. Off: no delayed noise or
 * oscillator nodes are created after a shot. On: the gated clink below plays
 * at the softer `CASING_LEVEL_TRIM` level.
 */
export const ENABLE_CASING_AUDIO: boolean = true;

/** Softer overall level (−2,85 dB) so the brass sits under the weapon shot. */
export const CASING_LEVEL_TRIM = 0.72;

/** Delay window after the shot for the case to land, in seconds. */
export const CASING_DELAY_MIN_S = 0.16;
export const CASING_DELAY_MAX_S = 0.34;

interface CasingRecipe {
  /** Landing delay window after the shot, seconds. */
  delayMin: number;
  delayMax: number;
  /** Fundamental brass ring in Hz, before detune. */
  freq: number;
  /** Loudness trim relative to the carbine. */
  level: number;
  /** Ring length of the fundamental in seconds. */
  decay: number;
  /** Time from first contact to the smaller bounce, in seconds. */
  bounce: number;
}

const RECIPES: Record<WeaponId, CasingRecipe> = {
  smg: { delayMin: 0.16, delayMax: 0.24, freq: 4350, level: 0.72, decay: 0.055, bounce: 0.045 },
  carbine: { delayMin: 0.18, delayMax: 0.28, freq: 3250, level: 0.9, decay: 0.082, bounce: 0.06 },
  marksman: { delayMin: 0.24, delayMax: 0.34, freq: 2300, level: 1.08, decay: 0.128, bounce: 0.082 },
};

export interface CasingOptions {
  /** Seconds after `bus.ctx.currentTime` (audio clock) for the first contact. */
  at?: number;
  /** Detune in cents from the combat gate. */
  detuneCents?: number;
  /** Gain multiplier from the combat gate. */
  gain?: number;
  /**
   * Test-only override: run the synthesis even while `ENABLE_CASING_AUDIO` is
   * false. Runtime callers never set this, so the master switch stays binding.
   */
  force?: boolean;
}

/** Landing delay for one casing, clamped to [CASING_DELAY_MIN_S, CASING_DELAY_MAX_S]. */
export function casingDelaySeconds(weaponId: WeaponId, rng: () => number = Math.random): number {
  const recipe = RECIPES[weaponId] ?? RECIPES.carbine;
  const pick = randomUnit(rng);
  return clamp(recipe.delayMin + (recipe.delayMax - recipe.delayMin) * pick, CASING_DELAY_MIN_S, CASING_DELAY_MAX_S);
}

/**
 * Schedule one brass clink on the audio clock. `at` is the landing delay from
 * the shot (see `casingDelaySeconds`); every layer is placed relative to it.
 * Bad options fall back to neutral values and every output stays silent rather
 * than throwing.
 */
export function playCasingClink(bus: VoiceBus, weaponId: WeaponId, options: CasingOptions = {}): void {
  if (!ENABLE_CASING_AUDIO && !options.force) return;
  if (!bus || !bus.ctx) return;
  try {
    const recipe = RECIPES[weaponId] ?? RECIPES.carbine;
    const pitch = centsToRate(Number.isFinite(options.detuneCents) ? (options.detuneCents ?? 0) : 0);
    const trim = clamp(Number.isFinite(options.gain) ? (options.gain ?? 1) : 1, 0, 1.25);
    const at = clamp(Number.isFinite(options.at) ? (options.at ?? 0) : 0.2, 0, 0.6);
    const f = recipe.freq * pitch;
    const g = recipe.level * trim * CASING_LEVEL_TRIM;
    const decay = recipe.decay;
    const bounce = at + recipe.bounce;
    // 1. Contact tick: the brass mouth meeting the ground.
    noiseHit(bus, { type: 'highpass', freq: 5600 * pitch, toFreq: 3600 * pitch, q: 0.8, gain: 0.04 * g, attack: 0.0008, decay: 0.008, at, wet: 0.15 });
    // 2. Inharmonic partials: a thin brass ring, not a musical note.
    toneHit(bus, { freq: f, toFreq: f * 0.965, gain: 0.06 * g, attack: 0.0015, decay, at, type: 'sine', wet: 0.35 });
    toneHit(bus, { freq: f * 2.32, toFreq: f * 2.27, gain: 0.03 * g, attack: 0.001, decay: decay * 0.62, at: at + 0.002, type: 'triangle', wet: 0.4 });
    toneHit(bus, { freq: f * 3.76, gain: 0.015 * g, attack: 0.001, decay: decay * 0.42, at: at + 0.003, type: 'sine', wet: 0.5 });
    // 3. One smaller bounce, then the case settles.
    noiseHit(bus, { type: 'highpass', freq: 6200 * pitch, toFreq: 4200 * pitch, q: 0.8, gain: 0.018 * g, attack: 0.0008, decay: 0.006, at: bounce, wet: 0.2 });
    toneHit(bus, { freq: f * 1.04, toFreq: f * 0.99, gain: 0.025 * g, attack: 0.0012, decay: decay * 0.55, at: bounce, type: 'sine', wet: 0.45 });
    // 4. The marksman's heavier case carries a low body "clack".
    if (weaponId === 'marksman') {
      toneHit(bus, { freq: 178 * pitch, toFreq: 92 * pitch, gain: 0.05 * g, attack: 0.003, decay: 0.06, at, type: 'triangle', wet: 0.2 });
    }
  } catch {
    /* a dropped casing must never disturb the shot */
  }
}
