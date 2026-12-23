import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VoiceBus } from '../src/audio/bus';
import { CombatAudio } from '../src/audio/combat-audio';
import type { SampleBank, SamplePlayOptions } from '../src/audio/sample-bank';
import { centsToRate } from '../src/audio/variation';

/**
 * GRÅBOX — audio feel, orchestration level: CombatAudio decides which voice
 * plays and with which gated values. The synth/casing voices themselves are
 * mocked here (they are covered for real in `audio-voice.test.ts`), so these
 * tests read like the signal flow: one gate roll → sample OR fallback, casing
 * only for the player, ping only for headshots, cooldown duck/skip, bot window.
 */

const voices = vi.hoisted(() => ({
  casingDelaySeconds: vi.fn(() => 0.23),
  playCasingClink: vi.fn(),
  playShot: vi.fn(),
  playHitmarker: vi.fn(),
  playHeadshotPing: vi.fn(),
}));

vi.mock('../src/audio/casing', () => ({
  casingDelaySeconds: voices.casingDelaySeconds,
  playCasingClink: voices.playCasingClink,
}));
vi.mock('../src/audio/sfx-weapons', () => ({ playShot: voices.playShot }));
vi.mock('../src/audio/sfx-feedback', () => ({
  playHitmarker: voices.playHitmarker,
  playHeadshotPing: voices.playHeadshotPing,
}));

const BUS = {} as VoiceBus;

interface BankCall {
  key: string;
  options: SamplePlayOptions;
}

/** Minimal SampleBank double: records calls and reports whether a sample was available. */
function fakeBank(result: boolean): { bank: SampleBank; calls: BankCall[] } {
  const calls: BankCall[] = [];
  const play = (_bus: VoiceBus, key: string, options: SamplePlayOptions = {}): boolean => {
    calls.push({ key, options });
    return result;
  };
  return { bank: { play } as unknown as SampleBank, calls };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('CombatAudio player shots', () => {
  it('plays the sample with the gated values and schedules the casing clink', () => {
    const { bank, calls } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 0.5);
    combat.playerShot(BUS, 'carbine', 0);
    expect(calls).toEqual([{ key: 'shot:carbine', options: { gain: 0.97, rate: 1, rateJitter: 0, wet: 0.42 } }]);
    expect(voices.playShot).not.toHaveBeenCalled();
    expect(voices.casingDelaySeconds).toHaveBeenCalledWith('carbine', expect.any(Function));
    expect(voices.playCasingClink).toHaveBeenCalledTimes(1);
    expect(voices.playCasingClink).toHaveBeenCalledWith(BUS, 'carbine', { at: 0.23, detuneCents: 0, gain: 1 });
  });

  it('gives the synth fallback exactly the same gain and detune as the sample', () => {
    const { bank, calls } = fakeBank(false);
    const combat = new CombatAudio(bank, () => 0.5);
    combat.playerShot(BUS, 'carbine', 0);
    expect(calls[0]?.options.gain).toBeCloseTo(0.97, 12); // trim 0.97 × neutral gate gain 1
    expect(calls[0]?.options.rate).toBe(1);
    expect(voices.playShot).toHaveBeenCalledWith(BUS, 'carbine', { gain: 0.97, detuneCents: 0 });
    expect(voices.playCasingClink).toHaveBeenCalledTimes(1);
  });

  it('ducks rapid player shots but rate-limits casing clinks to one per 150 ms window', () => {
    const { bank, calls } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 0.5);
    for (const t of [0, 65, 130, 195, 260, 325, 390]) combat.playerShot(BUS, 'carbine', t);
    const gains = calls.map((call) => call.options.gain ?? 0);
    expect(gains[0]).toBeCloseTo(0.97, 12);
    for (const gain of gains.slice(1)) expect(gain).toBeCloseTo(0.97 * 0.84, 12);
    for (const gain of gains) expect(gain).toBeGreaterThan(0); // every shot still sounds
    // Clinks emitted for shots at 0, 195 and 390; skipped attempts never extend the cooldown.
    expect(voices.playCasingClink).toHaveBeenCalledTimes(3);
    expect(calls.length).toBe(7);
  });

  it('clears the cooldowns and the bot window on reset for a new pass', () => {
    const { bank, calls } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 0.5);
    combat.playerShot(BUS, 'carbine', 0);
    combat.playerShot(BUS, 'carbine', 30);
    expect(calls[1]?.options.gain).toBeCloseTo(0.97 * 0.84, 12);
    expect(voices.playCasingClink).toHaveBeenCalledTimes(1);
    combat.reset();
    combat.playerShot(BUS, 'carbine', 40);
    expect(calls[2]?.options.gain).toBeCloseTo(0.97, 12);
    expect(voices.playCasingClink).toHaveBeenCalledTimes(2);
  });
});

describe('CombatAudio hit feedback', () => {
  it('keeps the CC0 sample primary, lifts headshots and layers the ping', () => {
    const { bank, calls } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 1);
    combat.hit(BUS, true, 0);
    // rng 1 → +15 cents, +7 % gain; headshot sample trim 0.9, pitch lift ×1.14.
    const freshRate = centsToRate(15);
    expect(calls[0]?.key).toBe('hit');
    expect(calls[0]?.options.gain).toBeCloseTo(1.05 * 0.9 * 1.07, 12);
    expect(calls[0]?.options.rate).toBeCloseTo(1.14 * freshRate, 12);
    expect(calls[0]?.options.rateJitter).toBe(0);
    expect(calls[0]?.options.wet).toBe(0.16);
    expect(voices.playHitmarker).not.toHaveBeenCalled();
    expect(voices.playHeadshotPing).toHaveBeenCalledWith(BUS, { detuneCents: 15, gain: 1.07 });
    // 50 ms later: inside the 110 ms window → gain ×0.82, detune width ×0.4 (6 cents).
    combat.hit(BUS, true, 50);
    expect(calls[1]?.options.gain).toBeCloseTo(1.05 * 0.9 * 1.07 * 0.82, 12);
    expect(calls[1]?.options.rate).toBeCloseTo(1.14 * centsToRate(6), 12);
    expect(voices.playHeadshotPing).toHaveBeenLastCalledWith(BUS, { detuneCents: 6, gain: 1.07 * 0.82 });
    // Body hit at 500 ms (fresh): no ping, body trim 0.94, no 1.14 lift.
    combat.hit(BUS, false, 500);
    expect(calls[2]?.options.gain).toBeCloseTo(0.9 * 0.94 * 1.07, 12);
    expect(calls[2]?.options.rate).toBeCloseTo(freshRate, 12);
    expect(voices.playHeadshotPing).toHaveBeenCalledTimes(2);
  });

  it('feeds the hitmarker fallback the same gated detune and trimmed gain', () => {
    const { bank } = fakeBank(false);
    const combat = new CombatAudio(bank, () => 1);
    combat.hit(BUS, false, 0);
    expect(voices.playHitmarker).toHaveBeenCalledWith(BUS, false, { detuneCents: 15, gain: 0.94 * 1.07 });
    expect(voices.playHeadshotPing).not.toHaveBeenCalled();
    combat.hit(BUS, true, 500);
    expect(voices.playHitmarker).toHaveBeenLastCalledWith(BUS, true, { detuneCents: 15, gain: 0.9 * 1.07 });
    expect(voices.playHeadshotPing).toHaveBeenCalledWith(BUS, { detuneCents: 15, gain: 1.07 });
  });
});

describe('CombatAudio bot shots', () => {
  it('gates and distance-damps bot shots, never schedules casing, and keeps the 10/100 ms cap', () => {
    const { bank, calls } = fakeBank(false);
    const combat = new CombatAudio(bank, () => 0.5);
    combat.botShot(BUS, 'smg', 18, 0);
    const base = (0.62 / (1 + 18 / 18)) * 0.97;
    expect(calls[0]?.key).toBe('shot:smg');
    expect(calls[0]?.options.gain).toBeCloseTo(base, 12);
    expect(calls[0]?.options.rate).toBe(1);
    expect(calls[0]?.options.rateJitter).toBe(0);
    expect(calls[0]?.options.muffle).toBeCloseTo(0.2, 12);
    expect(calls[0]?.options.wet).toBe(1.05);
    expect(voices.playShot).toHaveBeenCalledWith(BUS, 'smg', { gain: base, muffle: 0.2, detuneCents: 0, wet: 1.05 });
    expect(voices.playCasingClink).not.toHaveBeenCalled();
    combat.botShot(BUS, 'smg', 18, 50); // inside the 130 ms bot window → ducked ×0.86
    expect(calls[1]?.options.gain).toBeCloseTo(base * 0.86, 12);
    for (let i = 0; i < 12; i += 1) combat.botShot(BUS, 'smg', 18, 50);
    // The sliding window already held 2 reports; 8 more fit, the remaining 4 are dropped.
    expect(calls.length).toBe(10);
    expect(voices.playCasingClink).not.toHaveBeenCalled();
  });

  it('stays safe and finite with bad timestamps and distances', () => {
    const { bank, calls } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 0.5);
    expect(() => {
      combat.playerShot(BUS, 'carbine', Number.NaN);
      combat.hit(BUS, true, Number.NaN);
      combat.botShot(BUS, 'carbine', Number.NaN, Number.NaN);
    }).not.toThrow();
    expect(calls.length).toBe(3);
    for (const call of calls) {
      expect(Number.isFinite(call.options.gain ?? Number.NaN)).toBe(true);
      expect(call.options.gain ?? -1).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(call.options.rate ?? Number.NaN)).toBe(true);
      expect(Number.isFinite(call.options.muffle ?? 0)).toBe(true);
    }
    // Bad timestamps count as fresh: one casing clink (player shot) and one headshot ping.
    expect(voices.playCasingClink).toHaveBeenCalledTimes(1);
    expect(voices.playHeadshotPing).toHaveBeenCalledTimes(1);
  });
});
