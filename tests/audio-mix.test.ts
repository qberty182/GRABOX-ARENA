import { describe, expect, it } from 'vitest';
import {
  CASING_DELAY_MAX_S,
  CASING_DELAY_MIN_S,
  casingDelaySeconds,
} from '../src/audio/casing';
import { DEFAULT_RATE_JITTER, sampleRate } from '../src/audio/sample-bank';
import { centsToRate } from '../src/audio/variation';
import type { WeaponId } from '../src/data/weapons';

/**
 * GRÅBOX — audio mix helpers: casing landing delay and sample playback rate.
 * Pure Node tests (no DOM/AudioContext): the rate a combat channel passes as
 * `rate` must land exactly on the sample when `rateJitter` is 0, while every
 * ordinary caller keeps the legacy 2.5 % spread.
 */

describe('casing landing delay', () => {
  it('returns a bounded, per-weapon delay for any RNG', () => {
    for (const weaponId of ['carbine', 'smg', 'marksman'] as const) {
      for (let i = 0; i < 51; i += 1) {
        const delay = casingDelaySeconds(weaponId, () => i / 50);
        expect(Number.isFinite(delay)).toBe(true);
        expect(delay).toBeGreaterThanOrEqual(CASING_DELAY_MIN_S);
        expect(delay).toBeLessThanOrEqual(CASING_DELAY_MAX_S);
      }
    }
    expect(CASING_DELAY_MIN_S).toBe(0.16);
    expect(CASING_DELAY_MAX_S).toBe(0.34);
    expect(casingDelaySeconds('carbine', () => 0)).toBeCloseTo(0.18, 12);
    expect(casingDelaySeconds('carbine', () => 1)).toBeCloseTo(0.28, 12);
    expect(casingDelaySeconds('smg', () => 0)).toBeCloseTo(0.16, 12);
    expect(casingDelaySeconds('sms' as unknown as WeaponId, () => 0.5)).toBeCloseTo(0.23, 12); // unknown → carbine recipe
    const nan = casingDelaySeconds('marksman', () => Number.NaN);
    expect(Number.isFinite(nan)).toBe(true);
    expect(nan).toBeGreaterThanOrEqual(CASING_DELAY_MIN_S);
    expect(
      casingDelaySeconds('smg', () => {
        throw new Error('rng down');
      }),
    ).toBeLessThanOrEqual(CASING_DELAY_MAX_S);
    expect(casingDelaySeconds('marksman', () => 1)).toBeCloseTo(0.34, 12);
  });
});

describe('sample playback rate', () => {
  it('applies the explicit rate exactly when rateJitter is 0 and keeps the legacy 2.5 % spread otherwise', () => {
    expect(DEFAULT_RATE_JITTER).toBe(0.025);
    const detuned = centsToRate(30);
    expect(sampleRate(1, { rate: detuned, rateJitter: 0 }, 0.9)).toBe(detuned);
    expect(sampleRate(1, { rate: 1.03, rateJitter: 0 }, 0.1)).toBe(1.03);
    // Legacy callers (no rateJitter): ±2.5 % around the base rate.
    expect(sampleRate(1, {}, 1)).toBeCloseTo(1.025, 12);
    expect(sampleRate(1, {}, 0)).toBeCloseTo(0.975, 12);
    expect(sampleRate(1, {}, 0.5)).toBe(1);
    expect(sampleRate(1, { rate: 1 }, 0.25)).toBeCloseTo(0.9875, 12);
    // fitTo still stretches first and clamps afterwards.
    expect(sampleRate(1.2, { fitTo: 1, rateJitter: 0 }, 0.3)).toBeCloseTo(1.2, 12);
    expect(sampleRate(1.2, { fitTo: 1 }, 1)).toBeCloseTo(1.2 * 1.025, 12);
    expect(sampleRate(3, { fitTo: 1, rateJitter: 0 }, 0.5)).toBe(1.5);
    expect(sampleRate(1, { rate: 0.1, rateJitter: 0 }, 0.5)).toBe(0.65);
    expect(sampleRate(0.01, { fitTo: 0.5, rateJitter: 0 }, 0.5)).toBe(1);
  });

  it('sanitises bad sample-rate input', () => {
    const bad = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    for (const value of bad) {
      for (const rate of [
        sampleRate(1, { rate: value, rateJitter: value }, value),
        sampleRate(value, { fitTo: value, rateJitter: 0 }, 0.5),
        sampleRate(1, { rate: 1, rateJitter: 1e9 }, 1),
        sampleRate(1, { rate: 1, rateJitter: -5 }, 0),
      ]) {
        expect(Number.isFinite(rate)).toBe(true);
        expect(rate).toBeGreaterThanOrEqual(0.65);
        expect(rate).toBeLessThanOrEqual(1.5);
      }
    }
    expect(sampleRate(1, { rate: NaN, rateJitter: NaN }, NaN)).toBe(1);
  });
});
