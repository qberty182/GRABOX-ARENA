import { describe, expect, it } from 'vitest';
import {
  centsToRate,
  CombatGate,
  MAX_ABS_DETUNE_CENTS,
  MAX_GAIN,
  MAX_RATE,
  MIN_RATE,
  randomUnit,
  VARIATION,
  type CombatChannel,
  type CombatVariation,
} from '../src/audio/variation';
import { WEAPONS } from '../src/data/weapons';

/**
 * GRÅBOX — audio feel: the variation + cooldown gate (constants, deterministic
 * rolls, duck vs skip, rapid fire, bad input). LIGHT VARIATION: every weapon
 * still plays its one fixed recorded take, while the gate adds a small natural
 * pitch/gain window (±18 cents, ±4 % for shots); automatic-fire retriggers are
 * ducked (×0.90 gain, half the detune window). Casing clinks are skipped inside
 * their cooldown. Pure Node tests: no DOM, no AudioContext, no fetch. The casing
 * delay and sample-rate helpers are covered in `audio-mix.test.ts`.
 */

const CHANNELS: readonly CombatChannel[] = ['playerShot', 'botShot', 'hit', 'casing'];

function sequence(...values: number[]): () => number {
  let index = 0;
  return () => values[index++ % values.length] ?? 0.5;
}

function allFinite(variation: CombatVariation): boolean {
  const { detuneCents, rate, gain } = variation;
  return [detuneCents, rate, gain].every(Number.isFinite) && rate >= MIN_RATE && rate <= MAX_RATE && gain >= 0 && gain <= MAX_GAIN;
}

describe('pitch conversion', () => {
  it('converts cents with 2^(cents/1200)', () => {
    expect(centsToRate(0)).toBe(1);
    expect(centsToRate(1200)).toBe(2);
    expect(centsToRate(-1200)).toBe(0.5);
    for (const cents of [-65, -30, -15, 10, 15, 30, 65, 100]) {
      expect(centsToRate(cents)).toBeCloseTo(Math.pow(2, cents / 1200), 12);
    }
  });

  it('clamps absurd cents and never returns NaN/Infinity for bad input', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(centsToRate(bad)).toBe(1);
    }
    expect(centsToRate(1e9)).toBe(MAX_RATE);
    expect(centsToRate(-1e9)).toBe(MIN_RATE);
    for (const cents of [1e9, -1e9, 2500, -2500, 200, -200, NaN, Infinity]) {
      const rate = centsToRate(cents);
      expect(Number.isFinite(rate)).toBe(true);
      expect(rate).toBeGreaterThanOrEqual(MIN_RATE);
      expect(rate).toBeLessThanOrEqual(MAX_RATE);
    }
  });

  it('keeps the restored variation light: at most ±20 cents and a subtle gain spread', () => {
    for (const channel of CHANNELS) {
      const profile = VARIATION[channel];
      expect(profile.detuneCents).toBeGreaterThan(0);
      expect(profile.detuneCents).toBeLessThanOrEqual(20);
      expect(profile.gainSpread).toBeGreaterThan(0);
      expect(profile.gainSpread).toBeLessThanOrEqual(0.08);
      expect(profile.cooldownMs).toBeGreaterThan(0);
      expect(profile.skip).toBe(channel === 'casing');
      if (channel !== 'casing') {
        // Ducked retriggers sit back a little but stay clearly audible.
        expect(profile.duckGain).toBeGreaterThanOrEqual(0.85);
        expect(profile.duckGain).toBeLessThan(1);
        expect(profile.duckDetune).toBeGreaterThan(0);
        expect(profile.duckDetune).toBeLessThan(1);
      }
    }
    // De valda, lugna värdena (inte den gamla fullstyrkan ±30 / ±6 %).
    expect(VARIATION.playerShot).toMatchObject({ detuneCents: 18, gainSpread: 0.04, duckGain: 0.9, duckDetune: 0.5 });
    expect(VARIATION.botShot).toMatchObject({ detuneCents: 18, gainSpread: 0.04, duckGain: 0.9, duckDetune: 0.5 });
    expect(VARIATION.hit).toMatchObject({ detuneCents: 12, gainSpread: 0.05, duckGain: 0.88, duckDetune: 0.5 });
    expect(VARIATION.casing).toMatchObject({ detuneCents: 20, gainSpread: 0.08, skip: true });
  });

  it('ties the cooldowns to the real weapon cadences', () => {
    const carbineMs = 60000 / WEAPONS.carbine.fireRate; // 93.75 ms
    const smgMs = 60000 / WEAPONS.smg.fireRate; // 65.2 ms
    const marksmanMs = 60000 / WEAPONS.marksman.fireRate; // 230.8 ms
    const { playerShot, casing } = VARIATION;
    // Automatic carbine + SMG retriggers always land inside the shot window…
    expect(carbineMs).toBeLessThan(playerShot.cooldownMs);
    expect(smgMs).toBeLessThan(playerShot.cooldownMs);
    // …while spaced marksman shots stay outside it (fresh; the light gate still rolls).
    expect(marksmanMs).toBeGreaterThan(playerShot.cooldownMs);
    expect(VARIATION.hit.cooldownMs).toBe(playerShot.cooldownMs);
    // Casing: every marksman shot, every 2nd carbine shot, every 3rd SMG shot.
    expect(marksmanMs).toBeGreaterThanOrEqual(casing.cooldownMs);
    expect(2 * carbineMs).toBeGreaterThanOrEqual(casing.cooldownMs);
    expect(carbineMs).toBeLessThan(casing.cooldownMs);
    expect(2 * smgMs).toBeLessThan(casing.cooldownMs);
    expect(3 * smgMs).toBeGreaterThanOrEqual(casing.cooldownMs);
  });
});

describe('CombatGate deterministic variation', () => {
  it('reaches the profile edges for RNG 0 and 1, with matching playback rate and gain', () => {
    const low = new CombatGate(() => 0);
    const high = new CombatGate(() => 1);
    for (const channel of CHANNELS) {
      const profile = VARIATION[channel];
      const cold = low.next(channel, 0);
      expect(cold.detuneCents).toBe(-profile.detuneCents);
      expect(cold.rate).toBe(centsToRate(-profile.detuneCents));
      expect(cold.gain).toBeCloseTo(1 - profile.gainSpread, 12);
      expect(cold.ducked).toBe(false);
      expect(cold.skipped).toBe(false);
      const hot = high.next(channel, 0);
      expect(hot.detuneCents).toBe(profile.detuneCents);
      expect(hot.rate).toBe(centsToRate(profile.detuneCents));
      expect(hot.gain).toBeCloseTo(1 + profile.gainSpread, 12);
      expect(hot.ducked).toBe(false);
      expect(hot.skipped).toBe(false);
    }
  });

  it('is reproducible: two gates with the same fixed rng return the same rolls', () => {
    const rolls = [0.25, 0.75, 0.25, 0.75, 0.6, 0.8, 0.5, 0.5];
    const a = new CombatGate(sequence(...rolls));
    const b = new CombatGate(sequence(...rolls));
    const firstA = a.next('playerShot', 0);
    const firstB = b.next('playerShot', 0);
    expect(firstA).toEqual(firstB);
    // RNG 0.25 → (0.5−1)×18 = −9 cents; 0.75 → 1 + 0.5×0.04 = 1.02.
    expect(firstA.detuneCents).toBeCloseTo(-9, 12);
    expect(firstA.gain).toBeCloseTo(1.02, 12);
    expect(firstA.rate).toBe(centsToRate(-9));
    expect(a.next('playerShot', 500)).toEqual(b.next('playerShot', 500));
    const spaced = a.next('playerShot', 1000);
    // Tredje paret i sekvensen: 0.6 → (1.2−1)×18 = +3,6 cents; 0.8 → 1,024.
    expect(spaced.detuneCents).toBeCloseTo(3.6, 12);
    expect(spaced.gain).toBeCloseTo(1.024, 12);
    expect(spaced.rate).toBe(centsToRate(3.6));
    expect(spaced.ducked).toBe(false);
    expect(firstA.ducked).toBe(false);
  });

  it('keeps every fresh output inside the profile window and finite', () => {
    for (const channel of CHANNELS) {
      const profile = VARIATION[channel];
      expect(profile.detuneCents).toBeLessThanOrEqual(MAX_ABS_DETUNE_CENTS);
      for (let i = 0; i < 101; i += 1) {
        const gate = new CombatGate(() => i / 100);
        const v = gate.next(channel, 1000);
        expect(allFinite(v)).toBe(true);
        expect(v.ducked).toBe(false);
        expect(v.skipped).toBe(false);
        expect(Math.abs(v.detuneCents)).toBeLessThanOrEqual(profile.detuneCents + 1e-9);
        expect(v.gain).toBeGreaterThanOrEqual(1 - profile.gainSpread - 1e-9);
        expect(v.gain).toBeLessThanOrEqual(1 + profile.gainSpread + 1e-9);
        expect(v.rate).toBe(centsToRate(v.detuneCents));
      }
    }
  });

  it('keeps ducked triggers audible at the softer ducked gain and half the detune window', () => {
    for (const channel of ['playerShot', 'botShot', 'hit'] as const) {
      const profile = VARIATION[channel];
      for (let i = 0; i < 101; i += 1) {
        const rng = () => i / 100;
        const fresh = new CombatGate(rng).next(channel, 1000);
        const duckGate = new CombatGate(rng);
        duckGate.next(channel, 1000);
        const ducked = duckGate.next(channel, 1001);
        expect(ducked.ducked).toBe(true);
        expect(ducked.skipped).toBe(false);
        expect(ducked.gain).toBeGreaterThan(0.8);
        expect(ducked.gain).toBeLessThanOrEqual(fresh.gain);
        expect(Math.abs(ducked.detuneCents)).toBeLessThanOrEqual(Math.abs(fresh.detuneCents) + 1e-9);
        expect(Math.abs(ducked.detuneCents)).toBeLessThanOrEqual(profile.detuneCents * profile.duckDetune + 1e-9);
        expect(ducked.rate).toBe(centsToRate(ducked.detuneCents));
        expect(fresh.rate).toBe(centsToRate(fresh.detuneCents));
        expect(fresh.gain).toBeGreaterThanOrEqual(1 - profile.gainSpread - 1e-9);
        expect(fresh.gain).toBeLessThanOrEqual(1 + profile.gainSpread + 1e-9);
      }
    }
  });

  it('skips casing inside its cooldown instead of ducking it', () => {
    const gate = new CombatGate(() => 1);
    const fresh = gate.next('casing', 0);
    expect(fresh.skipped).toBe(false);
    expect(fresh.ducked).toBe(false);
    expect(fresh.detuneCents).toBe(20);
    expect(fresh.gain).toBeCloseTo(1.08, 12);
    const skipped = gate.next('casing', 100);
    expect(skipped).toEqual({ detuneCents: 0, rate: 1, gain: 0, ducked: true, skipped: true });
    expect(gate.next('casing', 149).skipped).toBe(true);
    // A skipped attempt never extends the cooldown: 150 ms after the last emitted clink is fresh.
    const again = gate.next('casing', 150);
    expect(again.skipped).toBe(false);
    expect(again.ducked).toBe(false);
    expect(again.detuneCents).toBe(20);
    expect(again.gain).toBeCloseTo(1.08, 12);
    expect(gate.next('casing', 250).skipped).toBe(true);
    expect(gate.next('casing', 300).skipped).toBe(false);
    expect(gate.lastTriggerAt('casing')).toBe(300);
  });

  it('restarts the cooldown on every playable trigger', () => {
    const shot = new CombatGate(() => 0.5);
    expect(shot.next('playerShot', 1000).ducked).toBe(false);
    expect(shot.next('playerShot', 1109).ducked).toBe(true);
    expect(shot.next('playerShot', 1219).ducked).toBe(false); // exactly 110 ms after the ducked 1109
    expect(shot.next('playerShot', 1220).ducked).toBe(true); // 1 ms after the fresh 1219
    expect(shot.next('playerShot', 1330).ducked).toBe(false); // exactly 110 ms after 1220
    expect(shot.lastTriggerAt('playerShot')).toBe(1330);

    const hit = new CombatGate(() => 0.5);
    expect(hit.next('hit', 0).ducked).toBe(false);
    expect(hit.next('hit', 60).ducked).toBe(true);
    expect(hit.next('hit', 170).ducked).toBe(false);
    expect(hit.next('hit', 230).ducked).toBe(true);

    const bot = new CombatGate(() => 0.5);
    expect(bot.next('botShot', 0).ducked).toBe(false);
    expect(bot.next('botShot', 129).ducked).toBe(true);
    expect(bot.next('botShot', 259).ducked).toBe(false);
    expect(bot.next('botShot', 300).ducked).toBe(true);
  });

  it('resets all cooldowns and the last-trigger clock', () => {
    const gate = new CombatGate(() => 0.5);
    expect(gate.lastTriggerAt('hit')).toBe(Number.NEGATIVE_INFINITY);
    gate.next('hit', 500);
    expect(gate.next('hit', 510).ducked).toBe(true);
    gate.reset();
    expect(gate.lastTriggerAt('hit')).toBe(Number.NEGATIVE_INFINITY);
    expect(gate.next('hit', 510).ducked).toBe(false);
  });
});

describe('rapid fire vs spaced shots', () => {
  it('plays rapid bursts at the ducked gain while spaced shots stay fresh', () => {
    const rapid = new CombatGate(() => 0.5);
    const rapidRolls = [0, 65, 130, 195, 260, 325, 390, 455].map((t) => rapid.next('playerShot', t));
    const rapidGains = rapidRolls.map((roll) => roll.gain);
    const spaced = new CombatGate(() => 0.5);
    const spacedRolls = [0, 250, 500, 750, 1000, 1250, 1500, 1750].map((t) => spaced.next('playerShot', t));
    const spacedGains = spacedRolls.map((roll) => roll.gain);
    expect(rapidRolls[0]?.ducked).toBe(false);
    for (const roll of rapidRolls.slice(1)) {
      expect(roll.ducked).toBe(true);
      expect(roll.detuneCents).toBe(0);
      expect(roll.rate).toBe(1);
      expect(roll.gain).toBeCloseTo(0.9, 12);
    }
    expect(rapidGains.every((gain) => gain > 0)).toBe(true);
    for (const roll of spacedRolls) {
      expect(roll.ducked).toBe(false);
      expect(roll.detuneCents).toBe(0);
      expect(roll.rate).toBe(1);
      expect(roll.gain).toBeCloseTo(1, 12);
    }
    const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);
    // Första skottet är friskt (1,0), resten duckade (0,90): märkbart men lätt.
    expect(sum(rapidGains)).toBeCloseTo(1 + 7 * 0.9, 12);
    expect(sum(spacedGains)).toBe(8);
    expect(sum(rapidGains)).toBeLessThan(sum(spacedGains));
    expect(sum(rapidGains)).toBeGreaterThan(7); // aldrig tyst eller halverad

    const hits = new CombatGate(() => 0.5);
    const hitGains = [0, 65, 130, 195].map((t) => hits.next('hit', t).gain);
    expect(hitGains[0]).toBeCloseTo(1, 12);
    for (const gain of hitGains.slice(1)) expect(gain).toBeCloseTo(0.88, 12);
  });

  it('keeps every automatic carbine/SMG retrigger ducked but marksman fresh', () => {
    const carbine = new CombatGate(() => 0.5);
    carbine.next('playerShot', 0);
    for (let i = 1; i < 6; i += 1) expect(carbine.next('playerShot', i * 100).ducked).toBe(true);
    const smg = new CombatGate(() => 0.5);
    smg.next('playerShot', 0);
    for (let i = 1; i < 8; i += 1) expect(smg.next('playerShot', Math.round(i * 65.2)).ducked).toBe(true);
    const marksman = new CombatGate(() => 0.5);
    for (let i = 0; i < 5; i += 1) expect(marksman.next('playerShot', Math.round(i * 230.8)).ducked).toBe(false);
  });
});

describe('bad input never leaks NaN/Infinity', () => {
  it('guards a broken RNG (NaN, out of range, throwing)', () => {
    const nan = new CombatGate(() => Number.NaN);
    expect(nan.next('playerShot', 0)).toEqual({ detuneCents: 0, rate: 1, gain: 1, ducked: false, skipped: false });
    const positive = new CombatGate(() => 99);
    expect(positive.next('playerShot', 0).detuneCents).toBe(VARIATION.playerShot.detuneCents);
    const negative = new CombatGate(() => -99);
    expect(negative.next('playerShot', 0).detuneCents).toBe(-VARIATION.playerShot.detuneCents);
    const throwing = new CombatGate(() => { throw new Error('rng down'); });
    expect(throwing.next('hit', 0)).toEqual({ detuneCents: 0, rate: 1, gain: 1, ducked: false, skipped: false });
    expect(randomUnit(() => Number.POSITIVE_INFINITY)).toBe(0.5);
    expect(randomUnit(() => 0.25)).toBe(0.25);
  });

  it('treats non-finite timestamps as fresh and never moves the cooldown', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const gate = new CombatGate(() => 0.25);
      const variation = gate.next('playerShot', bad);
      expect(allFinite(variation)).toBe(true);
      expect(variation.ducked).toBe(false);
      expect(variation.detuneCents).toBeCloseTo(-9, 12); // rng 0.25 → (0.5−1)×18
      expect(variation.gain).toBeCloseTo(0.98, 12); // 1 + (0.5−1)×0.04
      expect(gate.lastTriggerAt('playerShot')).toBe(Number.NEGATIVE_INFINITY);
      expect(gate.next('playerShot', 0).ducked).toBe(false);
    }
    const gate = new CombatGate(() => 0.5);
    const weird = gate.next('hit', undefined as unknown as number);
    expect(allFinite(weird)).toBe(true);
    expect(weird.ducked).toBe(false);
    const negative = new CombatGate(() => 0.5).next('hit', -500);
    expect(allFinite(negative)).toBe(true);
    expect(negative.ducked).toBe(false);
  });

  it('does not re-open or rewind the gate when the clock jumps backwards', () => {
    const gate = new CombatGate(() => 0.5);
    expect(gate.next('playerShot', 5000).ducked).toBe(false);
    expect(gate.next('playerShot', 1000).ducked).toBe(true);
    expect(gate.lastTriggerAt('playerShot')).toBe(5000);
    expect(gate.next('playerShot', 5010).ducked).toBe(true);
    expect(gate.lastTriggerAt('playerShot')).toBe(5010);
    expect(gate.next('playerShot', 5110).ducked).toBe(true); // 100 ms after the ducked 5010
    expect(gate.next('playerShot', 5220).ducked).toBe(false); // 110 ms after 5110
  });

});
