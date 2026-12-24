/**
 * GRÅBOX — controlled combat variation and anti-stacking gate.
 *
 * Pure, deterministic (injectable RNG) and free of DOM/WebAudio types, so the
 * feel numbers are unit-testable in Node. "Detune" is always in cents; the
 * playback-rate factor is 2^(cents/1200). Every output is clamped and a
 * non-finite clock or RNG sample falls back to a safe value.
 *
 * Light, natural variation: every weapon plays one fixed recorded take (see
 * `SHOT_SOURCES`), and the gate adds only a small pitch/gain spread on top so
 * repeated shots do not sound mechanically identical without turning into a
 * different weapon. The old full-strength tuned windows are kept below as a
 * comment for reference.
 *
 *   playerShot  ±18 cents, gain ±4 %  → ducked ×0.90 gain, detune ×0.50  (110 ms)
 *   botShot     ±18 cents, gain ±4 %  → ducked ×0.90 gain, detune ×0.50  (130 ms)
 *   hit         ±12 cents, gain ±5 %  → ducked ×0.88 gain, detune ×0.50  (110 ms)
 *   casing      ±20 cents, gain ±8 %  → SKIPPED inside cooldown           (150 ms)
 *
 * Historical full-strength profile (superseded):
 *   playerShot  ±30 cents, gain ±6 %  → ducked ×0.84 gain, detune ×0.35  (110 ms)
 *   botShot     ±30 cents, gain ±6 %  → ducked ×0.86 gain, detune ×0.35  (130 ms)
 *   hit         ±15 cents, gain ±7 %  → ducked ×0.82 gain, detune ×0.40  (110 ms)
 *   casing      ±65 cents, gain ±13 % → SKIPPED inside cooldown          (150 ms)
 *
 * Ducked channels still sound every trigger, and casing is rate-limited on
 * emission (a skipped attempt never extends its cooldown). The 110 ms
 * shot/hit window still marks every automatic carbine/SMG retrigger as ducked
 * while spaced marksman shots stay fresh.
 */

export type CombatChannel = 'playerShot' | 'botShot' | 'hit' | 'casing';

export interface VariationProfile {
  /** A trigger less than this many ms after the previous one is inside the cooldown. */
  cooldownMs: number;
  /** Maximum |detune| in cents on a fresh trigger. */
  detuneCents: number;
  /** Maximum relative gain change (±) on a fresh trigger. */
  gainSpread: number;
  /** Gain multiplier applied inside the cooldown. */
  duckGain: number;
  /** Fraction of the detune window kept inside the cooldown. */
  duckDetune: number;
  /** When true the channel is skipped (not ducked) inside the cooldown. */
  skip: boolean;
}

/**
 * All windows in one place. Edit here, not at the call sites. Keep the shot
 * spread modest (±15–20 cents, ≤ ±5 % gain): the locked take is the weapon's
 * identity, the gate only adds a little life. The old full-strength values are
 * in the module comment above if the stronger 2026-12 feel is ever wanted back.
 */
export const VARIATION: Readonly<Record<CombatChannel, VariationProfile>> = {
  playerShot: { cooldownMs: 110, detuneCents: 18, gainSpread: 0.04, duckGain: 0.9, duckDetune: 0.5, skip: false },
  botShot: { cooldownMs: 130, detuneCents: 18, gainSpread: 0.04, duckGain: 0.9, duckDetune: 0.5, skip: false },
  hit: { cooldownMs: 110, detuneCents: 12, gainSpread: 0.05, duckGain: 0.88, duckDetune: 0.5, skip: false },
  casing: { cooldownMs: 150, detuneCents: 20, gainSpread: 0.08, duckGain: 0, duckDetune: 0, skip: true },
};

/** One octave either way: the widest rate `centsToRate` can return. */
export const MIN_RATE = 0.5;
export const MAX_RATE = 2;
/** Output clamps for gate values (wide headroom above every profile above). */
export const MAX_ABS_DETUNE_CENTS = 200;
export const MAX_GAIN = 1.25;

export interface CombatVariation {
  /** Pitch shift in cents, clamped to ±MAX_ABS_DETUNE_CENTS. */
  detuneCents: number;
  /** Playback-rate factor `2^(detuneCents/1200)`, clamped to [MIN_RATE, MAX_RATE]. */
  rate: number;
  /** Gain multiplier on the channel's calibrated base level, clamped to 0..MAX_GAIN. */
  gain: number;
  /** True when this trigger arrived inside the channel's cooldown. */
  ducked: boolean;
  /** True when the caller must not play this trigger at all (casing cooldown). */
  skipped: boolean;
}

function clampFinite(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** One clamped 0..1 sample from an untrusted RNG; NaN/throwing RNG → 0.5. */
export function randomUnit(rng: () => number): number {
  try {
    const value = rng();
    return Number.isFinite(value) ? clampFinite(value, 0, 1) : 0.5;
  } catch {
    return 0.5;
  }
}

/**
 * Cents → playback-rate factor: `2^(cents / 1200)`.
 * Non-finite input → 1 (unshifted); the result is clamped to [MIN_RATE, MAX_RATE]
 * so absurd input can never produce 0, Infinity or NaN.
 */
export function centsToRate(cents: number): number {
  if (!Number.isFinite(cents)) return 1;
  const rate = Math.pow(2, cents / 1200);
  return clampFinite(rate, MIN_RATE, MAX_RATE);
}

const NO_TRIGGER_MS = Number.NEGATIVE_INFINITY;

/**
 * Stateful per-channel cooldown gate with injectable RNG and explicit `nowMs`
 * timestamps. A channel's cooldown restarts on every playable trigger, so
 * holding the trigger keeps player shots, bot shots and hits ducked; the
 * casing channel only restarts when a clink is actually emitted.
 */
export class CombatGate {
  private readonly rng: () => number;
  private readonly lastAtMs: Record<CombatChannel, number> = {
    playerShot: NO_TRIGGER_MS,
    botShot: NO_TRIGGER_MS,
    hit: NO_TRIGGER_MS,
    casing: NO_TRIGGER_MS,
  };

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  /** Forget all cooldowns (new match / restart). The RNG stream is untouched. */
  reset(): void {
    this.lastAtMs.playerShot = NO_TRIGGER_MS;
    this.lastAtMs.botShot = NO_TRIGGER_MS;
    this.lastAtMs.hit = NO_TRIGGER_MS;
    this.lastAtMs.casing = NO_TRIGGER_MS;
  }

  /** Timestamp of the last playable trigger on a channel (`-Infinity` before the first). */
  lastTriggerAt(channel: CombatChannel): number {
    return this.lastAtMs[channel] ?? NO_TRIGGER_MS;
  }

  /**
   * Roll the variation for one trigger at `nowMs`. Ducked channels still play
   * the result; skipped channels (casing) must bail out when `skipped` is true.
   * A non-finite timestamp is treated as "fresh" and never moves the cooldown.
   * A clock that jumps backwards counts as inside the cooldown and never
   * rewinds the stored timestamp, so time jumps cannot re-open the gate.
   */
  next(channel: CombatChannel, nowMs: number): CombatVariation {
    const profile = VARIATION[channel] ?? VARIATION.playerShot;
    const last = this.lastAtMs[channel] ?? NO_TRIGGER_MS;
    const now = Number.isFinite(nowMs) ? nowMs : null;
    const inside = now !== null && Number.isFinite(last) && now - last < profile.cooldownMs;
    if (inside && profile.skip) {
      return { detuneCents: 0, rate: 1, gain: 0, ducked: true, skipped: true };
    }
    const detuneWidth = inside ? profile.detuneCents * profile.duckDetune : profile.detuneCents;
    const rolledDetune = (randomUnit(this.rng) * 2 - 1) * detuneWidth;
    // RNG 0.5 ger detune 0; normalisera -0 → 0 så noll alltid är exakt 0.
    const detuneCents = rolledDetune === 0 ? 0 : clampFinite(rolledDetune, -MAX_ABS_DETUNE_CENTS, MAX_ABS_DETUNE_CENTS);
    const rolledGain = 1 + (randomUnit(this.rng) * 2 - 1) * profile.gainSpread;
    const gain = clampFinite(inside ? rolledGain * profile.duckGain : rolledGain, 0, MAX_GAIN);
    if (now !== null && now > last) this.lastAtMs[channel] = now;
    return { detuneCents, rate: centsToRate(detuneCents), gain, ducked: inside, skipped: false };
  }
}
