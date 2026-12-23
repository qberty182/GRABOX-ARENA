import { describe, expect, it } from 'vitest';
import {
  CASING_DELAY_MAX_S,
  CASING_DELAY_MIN_S,
  casingDelaySeconds,
} from '../src/audio/casing';
import { DEFAULT_RATE_JITTER, sampleRate } from '../src/audio/sample-bank';
import { MIN_SAMPLE_WINDOW_S, sampleWindow } from '../src/audio/sample-window';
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

describe('cropped sample windows (dry near-field)', () => {
  it('resolves attack→slut close-mic playback (no playFor cap) with only soft anti-click fades', () => {
    // En ren close-mic/dry-tagning utan inbakad tystnad: från 0 till filens slut.
    const full = sampleWindow(0.705, { startAt: 0, fadeIn: 0.0015, fadeOut: 0.05 });
    expect(full).toEqual({ offset: 0, duration: 0.705, fadeIn: 0.0015, fadeOut: 0.05 });
    expect(full.offset + full.duration).toBeCloseTo(0.705, 12);
    expect(full.fadeIn).toBeLessThanOrEqual(0.002);
    expect(full.fadeOut).toBeLessThanOrEqual(0.06);
    // Tabasco-filerna hoppar bara över sin tysta fördröjning (leadIn) och
    // spelar sedan hela attacken + kroppen + svansen ända till filens slut.
    const tabasco = sampleWindow(0.705, { startAt: 0.021, fadeIn: 0.0015, fadeOut: 0.05 });
    expect(tabasco.offset).toBeCloseTo(0.021, 12);
    expect(tabasco.duration).toBeCloseTo(0.684, 12);
    expect(tabasco.fadeIn).toBeCloseTo(0.0015, 12);
    expect(tabasco.fadeOut).toBeCloseTo(0.05, 12);
    expect(tabasco.offset + tabasco.duration).toBeCloseTo(0.705, 12);
    // The old 80–200 ms crop is still available for roomy sources.
    const roomy = sampleWindow(0.705, { startAt: 0.021, playFor: 0.128, fadeIn: 0.0007, fadeOut: 0.08 });
    expect(roomy.duration).toBeCloseTo(0.128, 12);
    expect(roomy.offset + roomy.duration).toBeLessThan(tabasco.offset + tabasco.duration);
  });

  it('resolves an offset, a bounded duration and fades inside the window', () => {
    const window = sampleWindow(0.705, { startAt: 0.021, playFor: 0.128, fadeIn: 0.0007, fadeOut: 0.08 });
    expect(window.offset).toBeCloseTo(0.021, 12);
    expect(window.duration).toBeCloseTo(0.128, 12);
    expect(window.fadeIn).toBeCloseTo(0.0007, 12);
    expect(window.fadeOut).toBeCloseTo(0.08, 12);
    expect(window.offset + window.duration).toBeLessThan(0.705);
    // Defaults: whole file, no fades.
    expect(sampleWindow(0.7)).toEqual({ offset: 0, duration: 0.7, fadeIn: 0, fadeOut: 0 });
  });

  it('clamps oversized offsets/playFor/fades and never exceeds the source', () => {
    const tail = sampleWindow(0.5, { startAt: 1.2, playFor: 2, fadeIn: 9, fadeOut: 9 });
    expect(tail.offset).toBeCloseTo(0.5 - MIN_SAMPLE_WINDOW_S, 12);
    expect(tail.duration).toBeCloseTo(MIN_SAMPLE_WINDOW_S, 12);
    expect(tail.fadeIn).toBeLessThanOrEqual(tail.duration);
    expect(tail.fadeOut).toBeLessThanOrEqual(tail.duration);
    expect(tail.fadeOut).toBeCloseTo(MIN_SAMPLE_WINDOW_S, 12);
    const long = sampleWindow(0.3, { startAt: 0.05, playFor: 99, fadeOut: 1 });
    expect(long.offset).toBeCloseTo(0.05, 12);
    expect(long.duration).toBeCloseTo(0.25, 12);
    expect(long.fadeOut).toBeCloseTo(0.25, 12);
    expect(sampleWindow(0.3, { playFor: 0.0001 }).duration).toBeCloseTo(MIN_SAMPLE_WINDOW_S, 12);
  });

  it('turns bad input into a safe window or silence', () => {
    expect(sampleWindow(0, { startAt: 0.2 })).toEqual({ offset: 0, duration: 0, fadeIn: 0, fadeOut: 0 });
    expect(sampleWindow(Number.NaN)).toEqual({ offset: 0, duration: 0, fadeIn: 0, fadeOut: 0 });
    expect(sampleWindow(-1)).toEqual({ offset: 0, duration: 0, fadeIn: 0, fadeOut: 0 });
    const bad = sampleWindow(0.5, {
      startAt: Number.NaN,
      playFor: Number.POSITIVE_INFINITY,
      fadeIn: Number.NEGATIVE_INFINITY,
      fadeOut: Number.NaN,
    });
    expect(bad).toEqual({ offset: 0, duration: 0.5, fadeIn: 0, fadeOut: 0 });
    const short = sampleWindow(0.004, { startAt: 0.2, playFor: 1, fadeIn: 1, fadeOut: 1 });
    expect(short.offset).toBe(0);
    expect(short.duration).toBeCloseTo(0.004, 12);
    expect(short.fadeIn).toBeCloseTo(0.004, 12);
    expect(short.fadeOut).toBeCloseTo(0.004, 12);
  });
});
