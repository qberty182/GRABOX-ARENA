import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VoiceBus } from '../src/audio/bus';
import { ENABLE_CASING_AUDIO } from '../src/audio/casing';
import { CombatAudio, HIT_FALLBACK_BOOST, botPan } from '../src/audio/combat-audio';
import { SAMPLE_LEVELS, type SampleBank, type SamplePlayOptions } from '../src/audio/sample-bank';
import { centsToRate } from '../src/audio/variation';

/**
 * GRÅBOX — audio feel, orchestration level: CombatAudio decides which voice
 * plays and with which gated values. The near-field player voice, casing and
 * feedback voices are mocked here (the real sample graph is covered in
 * `audio-nearfield-voice.test.ts` and `audio-bot-shot.test.ts`, the exact
 * per-shot trace in `audio-shot-trace.test.ts`, voices in `audio-voice.test.ts`),
 * so these tests read like the signal flow: one gate roll → one dry player WAV
 * (light ±18-cent / ±4 % variation, ducked retriggers ×0.90) plus a gated,
 * softer casing clink; one distance-damped, panned bot WAV without casing;
 * ping only for headshots; bot window and casings' own 150 ms gate.
 */

const voices = vi.hoisted(() => ({
  nearFieldPlay: vi.fn(),
  nearFieldResult: true,
  casingDelaySeconds: vi.fn(() => 0.23),
  playCasingClink: vi.fn(),
  playHitmarker: vi.fn(),
  playHeadshotPing: vi.fn(),
}));

vi.mock('../src/audio/near-field', () => ({
  NearFieldVoice: class {
    play(...args: unknown[]): boolean {
      voices.nearFieldPlay(...args);
      return voices.nearFieldResult;
    }
  },
}));
vi.mock('../src/audio/casing', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/audio/casing')>();
  return {
    ...actual,
    casingDelaySeconds: voices.casingDelaySeconds,
    playCasingClink: voices.playCasingClink,
  };
});
vi.mock('../src/audio/sfx-feedback', () => ({
  playHitmarker: voices.playHitmarker,
  playHeadshotPing: voices.playHeadshotPing,
}));

const BUS = {} as VoiceBus;

interface ShotOptions {
  gain: number;
  detuneCents: number;
  adsProgress?: number;
}

/** Options of the most recent near-field player shot call. */
function lastShot(): ShotOptions {
  const calls = voices.nearFieldPlay.mock.calls as Array<[VoiceBus, string, ShotOptions]>;
  return calls[calls.length - 1]![2];
}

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
  voices.nearFieldResult = true;
  voices.casingDelaySeconds.mockReturnValue(0.23);
});

describe('CombatAudio player shots', () => {
  it('hands the shot to the dry near-field voice with ADS progress and schedules the softer casing clink', () => {
    const { bank } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 0.5);
    combat.playerShot(BUS, 'carbine', 0, 0.42);
    expect(voices.nearFieldPlay).toHaveBeenCalledTimes(1);
    expect(voices.nearFieldPlay).toHaveBeenCalledWith(BUS, 'carbine', { gain: 1, detuneCents: 0, adsProgress: 0.42 });
    expect(ENABLE_CASING_AUDIO).toBe(true);
    // RNG 0.5 → casing detune 0 / gain 1; the mocked delay is 0.23 s.
    expect(voices.casingDelaySeconds).toHaveBeenCalledTimes(1);
    expect(voices.playCasingClink).toHaveBeenCalledWith(BUS, 'carbine', { at: 0.23, detuneCents: 0, gain: 1 });
  });

  it('adds the light ±18-cent / ±4 % window and ducks a 50 ms retrigger to ×0.90 / half detune', () => {
    const { bank } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 1);
    combat.playerShot(BUS, 'marksman', 0, 0);
    expect(voices.nearFieldPlay).toHaveBeenLastCalledWith(BUS, 'marksman', { gain: 1.04, detuneCents: 18, adsProgress: 0 });
    // Fresh casing: +20 cents / ×1.08, delay from the injected rng (mocked 0.23 s).
    expect(voices.playCasingClink).toHaveBeenLastCalledWith(BUS, 'marksman', { at: 0.23, detuneCents: 20, gain: 1.08 });
    expect(voices.casingDelaySeconds).toHaveBeenCalledTimes(1);

    // 50 ms later the shot is inside the 110 ms window: ×0.90 gain and half detune.
    combat.playerShot(BUS, 'marksman', 50, 0.8);
    expect(lastShot()).toMatchObject({ adsProgress: 0.8, detuneCents: 9 });
    expect(lastShot().gain).toBeCloseTo(0.936, 12);
    // The casing gate (150 ms) skips the retrigger: no second clink/delay roll.
    expect(voices.playCasingClink).toHaveBeenCalledTimes(1);
    expect(voices.casingDelaySeconds).toHaveBeenCalledTimes(1);
  });

  it('ducks rapid player shots gently (×0.90) and rate-limits casing to every third carbine shot', () => {
    const { bank } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 0.5);
    for (const t of [0, 65, 130, 195, 260, 325, 390]) combat.playerShot(BUS, 'carbine', t);
    const calls = voices.nearFieldPlay.mock.calls as Array<[VoiceBus, string, ShotOptions]>;
    const gains = calls.map((call) => call[2].gain);
    expect(gains[0]).toBeCloseTo(1, 12);
    for (const gain of gains.slice(1)) expect(gain).toBeCloseTo(0.9, 12);
    for (const gain of gains) expect(gain).toBeGreaterThan(0.85); // every shot still sounds
    for (const call of calls) expect(call[2].detuneCents).toBe(0); // rng 0.5 → no pitch offset
    expect(voices.nearFieldPlay).toHaveBeenCalledTimes(7);
    // Casing has its own 150 ms gate: emitted at t = 0, 195 and 390 only.
    expect(voices.casingDelaySeconds).toHaveBeenCalledTimes(3);
    expect(voices.playCasingClink).toHaveBeenCalledTimes(3);
    for (const call of voices.playCasingClink.mock.calls) {
      expect(call[2]).toEqual({ at: 0.23, detuneCents: 0, gain: 1 });
    }
  });

  it('restores a fresh shot and its casing after reset()', () => {
    const { bank } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 0.5);
    combat.playerShot(BUS, 'carbine', 0);
    combat.playerShot(BUS, 'carbine', 30);
    expect(lastShot().gain).toBeCloseTo(0.9, 12);
    expect(voices.playCasingClink).toHaveBeenCalledTimes(1);

    combat.reset();
    combat.playerShot(BUS, 'carbine', 40);
    expect(lastShot().gain).toBeCloseTo(1, 12);
    expect(lastShot().detuneCents).toBe(0);
    expect(voices.playCasingClink).toHaveBeenCalledTimes(2);
    expect(voices.casingDelaySeconds).toHaveBeenCalledTimes(2);
  });

  it('is completely silent (no casing either) when the shot WAV group is missing', () => {
    const { bank } = fakeBank(false);
    const combat = new CombatAudio(bank, () => 0.5);
    voices.nearFieldResult = false;
    combat.playerShot(BUS, 'carbine', 0, 0);
    expect(voices.nearFieldPlay).toHaveBeenCalledTimes(1);
    expect(voices.playCasingClink).not.toHaveBeenCalled();
    expect(voices.casingDelaySeconds).not.toHaveBeenCalled();
  });
});

describe('CombatAudio hit feedback', () => {
  it('keeps the CC0 sample primary, lifts headshots and layers the ping with the gated variation', () => {
    const { bank, calls } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 1);
    combat.hit(BUS, true, 0);
    // Fresh hit: +12 cents, ×1.05 gain → sample trim 0.9, pitch lift ×1.14.
    expect(calls[0]?.key).toBe('hit');
    expect(calls[0]?.options.gain).toBeCloseTo(1.05 * 0.9 * 1.05, 12);
    expect(calls[0]?.options.rate).toBeCloseTo(1.14 * centsToRate(12), 12);
    expect(calls[0]?.options.rateJitter).toBe(0);
    expect(calls[0]?.options.wet).toBe(0.16);
    expect(voices.playHitmarker).not.toHaveBeenCalled();
    const pingCalls = voices.playHeadshotPing.mock.calls as Array<[VoiceBus, { detuneCents: number; gain: number }]>;
    expect(pingCalls[0]?.[1].detuneCents).toBe(12);
    expect(pingCalls[0]?.[1].gain).toBeCloseTo(1.05, 12);

    // 50 ms later the trigger is ducked: half detune (+6 cents), gain ×0.88.
    combat.hit(BUS, true, 50);
    expect(calls[1]?.options.gain).toBeCloseTo(1.05 * 0.9 * 1.05 * 0.88, 12);
    expect(calls[1]?.options.rate).toBeCloseTo(1.14 * centsToRate(6), 12);
    expect(pingCalls[1]?.[1].detuneCents).toBe(6);
    expect(pingCalls[1]?.[1].gain).toBeCloseTo(1.05 * 0.88, 12);

    // Body hit at 500 ms (fresh): no ping, body trim 0.94, no 1.14 lift, fresh +12 cents.
    combat.hit(BUS, false, 500);
    expect(calls[2]?.options.gain).toBeCloseTo(0.9 * 0.94 * 1.05, 12);
    expect(calls[2]?.options.rate).toBeCloseTo(centsToRate(12), 12);
    expect(voices.playHeadshotPing).toHaveBeenCalledTimes(2);
  });

  it('feeds the hitmarker fallback the same gated detune and the boosted trimmed gain', () => {
    const { bank } = fakeBank(false);
    const combat = new CombatAudio(bank, () => 1);
    combat.hit(BUS, false, 0);
    const markerCalls = voices.playHitmarker.mock.calls as Array<[VoiceBus, boolean, { detuneCents: number; gain: number }]>;
    // The CC0 `hit` group is boosted ×2.78; the synth fallback matches it.
    expect(markerCalls[0]?.[1]).toBe(false);
    expect(markerCalls[0]?.[2].detuneCents).toBe(12);
    expect(markerCalls[0]?.[2].gain).toBeCloseTo(0.94 * 2.78 * 1.05, 12);
    expect(voices.playHeadshotPing).not.toHaveBeenCalled();

    combat.hit(BUS, true, 500); // fresh again: 500 ms after the body hit
    expect(markerCalls[1]?.[1]).toBe(true);
    expect(markerCalls[1]?.[2].detuneCents).toBe(12);
    expect(markerCalls[1]?.[2].gain).toBeCloseTo(0.9 * 2.78 * 1.05, 12);
    const ping = (voices.playHeadshotPing.mock.calls as Array<[VoiceBus, { detuneCents: number; gain: number }]>) [0]!;
    expect(ping[1].detuneCents).toBe(12);
    expect(ping[1].gain).toBeCloseTo(1.05, 12);
  });

  it('keeps the CC0 hit boost and the synth fallback boost in sync', () => {
    // Old calibrated hit level was 0.72; both the group level and fallback use ×2.78.
    expect(HIT_FALLBACK_BOOST).toBeCloseTo((SAMPLE_LEVELS.hit ?? 0) / 0.72, 2);
    expect(SAMPLE_LEVELS.hit).toBe(2);
    expect(HIT_FALLBACK_BOOST).toBe(2.78);
  });
});

describe('CombatAudio bot shots', () => {
  it('gates and distance-damps recorded bot WAVs with pan, never casing, and keeps the 10/100 ms cap', () => {
    const { bank, calls } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 0.5);
    combat.botShot(BUS, 'smg', 18, 0, 'bot-blixten');
    const base = (0.62 / (1 + 18 / 18)) * 0.97;
    expect(calls[0]?.key).toBe('shot:smg');
    expect(calls[0]?.options.gain).toBeCloseTo(base, 12); // rng 0.5 → fresh gate gain 1
    expect(calls[0]?.options.rate).toBe(1);
    expect(calls[0]?.options.rateJitter).toBe(0);
    expect(calls[0]?.options.muffle).toBeCloseTo(0.2, 12);
    expect(calls[0]?.options.wet).toBe(1.05);
    expect(calls[0]?.options.pan).toBe(0.5); // bot-blixten's stable right-hand slot
    expect(voices.casingDelaySeconds).not.toHaveBeenCalled();
    expect(voices.playCasingClink).not.toHaveBeenCalled();

    // Inside the bot window and the 130 ms gate cooldown: the retrigger is
    // ducked ×0.90 (still audible) and never schedules casing.
    combat.botShot(BUS, 'smg', 18, 50, 'bot-blixten');
    expect(calls[1]?.options.gain).toBeCloseTo(base * 0.9, 12);
    expect(calls[1]?.options.rate).toBe(1);
    for (let i = 0; i < 12; i += 1) combat.botShot(BUS, 'smg', 18, 50, 'bot-blixten');
    // The sliding window already held 2 reports; 8 more fit, the remaining 4 are dropped.
    expect(calls.length).toBe(10);
    expect(voices.playCasingClink).not.toHaveBeenCalled();
  });

  it('spreads the six bots across stable left/right pans while unknown ids stay centered', () => {
    expect([
      botPan('bot-korpen'), botPan('bot-blixten'), botPan('bot-skuggan'),
      botPan('bot-vargen'), botPan('bot-raven'), botPan('bot-orren'),
    ]).toEqual([-0.5, 0.5, -0.3, 0.3, -0.42, 0.42]);
    expect(botPan('unknown-bot')).toBe(0);
    expect(botPan('')).toBe(0);
  });

  it('is silent (no synthetic shot fallback) when the bot WAV group is missing', () => {
    const { bank, calls } = fakeBank(false);
    const combat = new CombatAudio(bank, () => 0.5);
    expect(() => combat.botShot(BUS, 'marksman', 12, 0, 'bot-skuggan')).not.toThrow();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.options.pan).toBe(-0.3);
    expect(voices.casingDelaySeconds).not.toHaveBeenCalled();
    expect(voices.playCasingClink).not.toHaveBeenCalled();
  });

  it('stays safe and finite with bad timestamps and distances', () => {
    const { bank, calls } = fakeBank(true);
    const combat = new CombatAudio(bank, () => 0.5);
    expect(() => {
      combat.playerShot(BUS, 'carbine', Number.NaN);
      combat.hit(BUS, true, Number.NaN);
      combat.botShot(BUS, 'carbine', Number.NaN, Number.NaN, 'bot-korpen');
    }).not.toThrow();
    // The player path is dry near-field now; only the bot shot and hit use SampleBank.
    expect(calls.length).toBe(2);
    for (const call of calls) {
      expect(Number.isFinite(call.options.gain ?? Number.NaN)).toBe(true);
      expect(call.options.gain ?? -1).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(call.options.rate ?? Number.NaN)).toBe(true);
      expect(Number.isFinite(call.options.muffle ?? 0)).toBe(true);
    }
    const botCall = calls.find((call) => call.key === 'shot:carbine');
    expect(botCall?.options.pan).toBe(-0.5);
    expect(voices.nearFieldPlay).toHaveBeenCalledWith(BUS, 'carbine', { gain: 1, detuneCents: 0, adsProgress: 0 });
    // Bad timestamps count as fresh: one headshot ping, and the casing clink was still scheduled.
    expect(voices.playHeadshotPing).toHaveBeenCalledTimes(1);
    expect(voices.playCasingClink).toHaveBeenCalledTimes(1);
    expect(voices.playCasingClink).toHaveBeenCalledWith(BUS, 'carbine', { at: 0.23, detuneCents: 0, gain: 1 });
  });
});
