import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VoiceBus } from '../src/audio/bus';
import { NearFieldVoice, resolveNearFieldWindow } from '../src/audio/near-field';
import { layerPeakSum, NEAR_FIELD_PROFILES } from '../src/audio/near-field-profile';
import { SampleBank } from '../src/audio/sample-bank';
import { centsToRate } from '../src/audio/variation';
import type { WeaponId } from '../src/data/weapons';
import { allNodes, chain, CLOCK, envelopes, fakeBank, makeRig, peakSum, type FakeFilter } from './audio-fakes';

/**
 * GRÅBOX — dry near-field player shots on a tiny in-memory WebAudio graph.
 * These tests record the actual node chain/envelopes from NearFieldVoice, the
 * real trim window/fade automation in SampleBank.play and the real dry fallback
 * recipe (`playShot({ nearField: true })`). Synth recipes themselves stay
 * covered in `audio-voice.test.ts`; pure windows/profiles in
 * `audio-nearfield.test.ts`.
 */

const sfx = vi.hoisted(() => ({ playShot: vi.fn() }));
vi.mock('../src/audio/sfx-weapons', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/audio/sfx-weapons')>();
  return {
    ...actual,
    playShot: (...args: Parameters<typeof actual.playShot>): void => {
      sfx.playShot(...args);
      actual.playShot(...args);
    },
  };
});

beforeEach(() => {
  vi.clearAllMocks();
});

function bankWithShot(buffer: AudioBuffer): SampleBank {
  return {
    disposed: false,
    buffers: new Map<string, AudioBuffer[]>([['shot:carbine', [buffer]]]),
  } as unknown as SampleBank;
}

describe('NearFieldVoice WebAudio graph', () => {
  it('plays the dry ElevenLabs take from its attack to the end with soft fades, layers aligned at t0', () => {
    const { bank, calls } = fakeBank(true);
    const rig = makeRig();
    const voice = new NearFieldVoice(bank);
    expect(voice.play(rig.bus, 'carbine', { gain: 1.06, detuneCents: 30, adsProgress: 0 })).toBe(true);

    expect(calls).toHaveLength(1);
    const sample = calls[0]!;
    const profile = NEAR_FIELD_PROFILES.carbine;
    expect(sample.key).toBe('shot:carbine');
    expect(sample.options.gain).toBeCloseTo(1.06 * profile.sample.trim, 12);
    expect(sample.options.rate).toBeCloseTo(centsToRate(30), 12);
    expect(sample.options.rateJitter).toBe(0);
    expect(sample.options.wet).toBe(0);
    // Dry: the take is trimmed to the attack (leadIn 0); there is no playFor
    // end cap and only the soft anti-click fades.
    expect(sample.options.startAt).toBe(0);
    expect(sample.options.startAt).not.toBe(profile.sample.startAt);
    expect(sample.options.playFor).toBeUndefined();
    expect(sample.options.fadeIn).toBeCloseTo(0.0015, 12);
    expect(sample.options.fadeOut).toBeCloseTo(0.05, 12);
    expect(sample.options.fadeIn).toBeLessThanOrEqual(0.002);
    expect(sample.options.fadeOut).toBeLessThanOrEqual(0.06);
    expect(sfx.playShot).not.toHaveBeenCalled();

    const { input, level, filters } = chain(rig);
    const [highpass, lowShelf, presence] = filters as [FakeFilter, FakeFilter, FakeFilter];
    expect(filters.map((f) => f.type)).toEqual(['highpass', 'lowshelf', 'peaking']);
    expect(highpass.frequency.value).toBe(80);
    expect(lowShelf.frequency.value).toBe(180);
    expect(lowShelf.gain.value).toBeCloseTo(2.0, 12);
    expect(presence.frequency.value).toBe(2300);
    expect(presence.gain.value).toBeCloseTo(-0.3, 12);
    expect(level.gain.value).toBeCloseTo(1.48, 12);
    expect(input.targets).toEqual([highpass]);
    expect(highpass.targets).toEqual([lowShelf]);
    expect(lowShelf.targets).toEqual([presence]);
    expect(presence.targets).toEqual([level]);
    expect(level.targets).toEqual([rig.master]);
    // The sample sees the chain input, never the raw master.
    expect(sample.bus.master).toBe(input as unknown as GainNode);
    expect(sample.bus.reverb).toBe(rig.reverb as unknown as ConvolverNode);

    const envelopeCount = profile.attack.noise.length + profile.attack.tone.length + profile.mech.noise.length + profile.mech.tone.length;
    expect(envelopeCount).toBe(9);
    expect(envelopes(rig)).toHaveLength(envelopeCount);
    expect(rig.ctx.oscillators).toHaveLength(profile.attack.tone.length + profile.mech.tone.length);
    expect(peakSum(rig)).toBeCloseTo(layerPeakSum('carbine') * 1.06, 12);
    for (const env of envelopes(rig)) expect(env.targets).toEqual([input]);
    // Nothing (layers or sample) feeds the shared reverb.
    expect(allNodes(rig).some((node) => node.targets.includes(rig.reverb))).toBe(false);

    // `startAt` 0 IS the recorded attack (the take is trimmed there), so the
    // sample and synthetic layers land together at t0; mech tick 11 ms later.
    const attackAt = CLOCK + 0.002;
    expect(rig.ctx.sources.filter((source) => Math.abs((source.starts[0]?.when ?? 0) - attackAt) < 1e-9)).toHaveLength(profile.attack.noise.length);
    expect(rig.ctx.sources.some((source) => Math.abs((source.starts[0]?.when ?? 0) - (attackAt + 0.011)) < 1e-9)).toBe(true);
    for (const osc of rig.ctx.oscillators.slice(0, profile.attack.tone.length)) {
      expect(osc.frequency.sets[0]?.time).toBeCloseTo(attackAt, 9);
    }
    expect(rig.ctx.oscillators.at(-1)?.frequency.sets[0]?.time).toBeCloseTo(attackAt + 0.012, 9);
    // The gate detune also pitches the synthetic tones (152 / 92 / 330 / 1250 Hz × rate).
    const rate = centsToRate(30);
    [152, 92, 330, 1250].forEach((base, index) => {
      expect(rig.ctx.oscillators[index]!.frequency.sets[0]?.value).toBeCloseTo(base * rate, 9);
    });
  });

  it('changes only EQ/trim for ADS: same full-file sample, pitch and gated gain', () => {
    const hip = makeRig();
    const ads = makeRig();
    const { bank: hipBank, calls: hipCalls } = fakeBank(true);
    const { bank: adsBank, calls: adsCalls } = fakeBank(true);
    new NearFieldVoice(hipBank).play(hip.bus, 'smg', { gain: 1.06, detuneCents: 12, adsProgress: 0 });
    new NearFieldVoice(adsBank).play(ads.bus, 'smg', { gain: 1.06, detuneCents: 12, adsProgress: 1 });

    expect(adsCalls[0]!.options).toEqual(hipCalls[0]!.options);
    expect(hipCalls[0]!.options.startAt).toBe(resolveNearFieldWindow('smg').startAt);
    expect(hipCalls[0]!.options.startAt).toBe(0);
    expect(hipCalls[0]!.options.playFor).toBeUndefined();
    expect(ads.ctx.oscillators.map((o) => o.frequency.sets[0]?.value)).toEqual(hip.ctx.oscillators.map((o) => o.frequency.sets[0]?.value));
    const h = chain(hip).filters as [FakeFilter, FakeFilter, FakeFilter];
    const a = chain(ads).filters as [FakeFilter, FakeFilter, FakeFilter];
    expect(a[0]!.frequency.value).toBe(110);
    expect(a[0]!.frequency.value).toBe(h[0]!.frequency.value);
    expect(a[1]!.frequency.value).toBe(195);
    expect(a[1]!.gain.value).toBeCloseTo(-1.3, 12);
    expect(h[1]!.gain.value).toBeCloseTo(1.2, 12);
    expect(a[1]!.gain.value).toBeLessThan(h[1]!.gain.value - 2);
    expect(a[2]!.frequency.value).toBe(2600);
    expect(a[2]!.frequency.value).toBeLessThan(3350);
    expect(a[2]!.gain.value).toBeCloseTo(1.6, 12);
    expect(h[2]!.gain.value).toBeCloseTo(-0.4, 12);
    expect(a[2]!.gain.value).toBeGreaterThan(h[2]!.gain.value + 1.5);
    expect(chain(ads).level.gain.value).toBeCloseTo(0.8874, 12);
    expect(chain(hip).level.gain.value).toBeCloseTo(1.02, 12);
    expect(chain(ads).level.gain.value).toBeLessThan(chain(hip).level.gain.value);
    // Layering and dry routing are identical; only the aim EQ/trim differs.
    expect(peakSum(ads)).toBeCloseTo(peakSum(hip), 12);
    expect(allNodes(ads).some((node) => node.targets.includes(ads.reverb))).toBe(false);
  });

  it('scales the sample and every layer by the same gate gain (automatic-fire ducking)', () => {
    const loud = makeRig();
    const ducked = makeRig();
    const { bank: loudBank, calls: loudCalls } = fakeBank(true);
    const { bank: duckedBank, calls: duckedCalls } = fakeBank(true);
    new NearFieldVoice(loudBank).play(loud.bus, 'marksman', { gain: 1, detuneCents: 0 });
    new NearFieldVoice(duckedBank).play(ducked.bus, 'marksman', { gain: 0.84, detuneCents: 0 });
    expect(loudCalls[0]!.options.gain).toBeCloseTo(1 * 0.98, 12);
    expect(duckedCalls[0]!.options.gain).toBeCloseTo((loudCalls[0]!.options.gain ?? 0) * 0.84, 12);
    expect(peakSum(ducked)).toBeCloseTo(peakSum(loud) * 0.84, 12);
    for (const env of envelopes(ducked)) {
      expect(Math.max(...env.gain.ramps.map((r) => r.value))).toBeGreaterThan(0);
    }
  });

  it('falls back to the dry short synth recipe with the same trim/detune and keeps the layers', () => {
    const { bank, calls } = fakeBank(false);
    const rig = makeRig();
    const voice = new NearFieldVoice(bank);
    expect(voice.play(rig.bus, 'marksman', { gain: 1.06, detuneCents: -15, adsProgress: 0.5 })).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.options.wet).toBe(0);
    // The sample path still asks for attack→slut; the fallback takes over only
    // because the group is missing.
    expect(calls[0]!.options.startAt).toBe(resolveNearFieldWindow('marksman').startAt);
    expect(calls[0]!.options.startAt).toBe(0);
    expect(calls[0]!.options.playFor).toBeUndefined();
    expect(calls[0]!.options.fadeIn).toBeCloseTo(0.0015, 12);
    expect(calls[0]!.options.fadeOut).toBeCloseTo(0.05, 12);
    expect(sfx.playShot).toHaveBeenCalledTimes(1);
    const [busArg, weaponArg, options] = sfx.playShot.mock.calls[0] as [VoiceBus, WeaponId, Record<string, unknown>];
    expect(weaponArg).toBe('marksman');
    expect(busArg.master).toBe(chain(rig).input as unknown as GainNode);
    expect(busArg.reverb).toBe(rig.reverb);
    expect(options.gain).toBeCloseTo(1.06 * 0.98, 12);
    expect(options.detuneCents).toBe(-15);
    expect(options.wet).toBe(0);
    expect(options.nearField).toBe(true);
    // Real fallback recipe + attack/mech layers: 10 layer envelopes and 6 dry
    // synth envelopes (3 immediate noise + 3 immediate tones).
    expect(envelopes(rig)).toHaveLength(10 + 6);
    expect(rig.ctx.sources).toHaveLength(6 + 3);
    expect(rig.ctx.oscillators).toHaveLength(4 + 3);
    // Nothing in the layered fallback feeds the shared reverb.
    expect(allNodes(rig).some((node) => node.targets.includes(rig.reverb))).toBe(false);
    // The fallback has no pre-roll, so every layer/source is immediate – just
    // like the dry path, whose trimmed take starts at the attack.
    for (const source of rig.ctx.sources) {
      expect(source.starts[0]?.when ?? Infinity).toBeLessThanOrEqual(CLOCK + 0.002 + 0.03 + 1e-9);
    }
  });

  it('never throws for broken buses/contexts or garbage numbers', () => {
    const voice = new NearFieldVoice(fakeBank(true).bank);
    expect(() => voice.play(null as unknown as VoiceBus, 'carbine')).not.toThrow();
    expect(voice.play(null as unknown as VoiceBus, 'carbine')).toBe(false);
    expect(voice.play({} as VoiceBus, 'carbine')).toBe(false);
    const brokenBus = {
      ctx: { createGain(): never { throw new Error('no audio'); } },
      master: {},
      reverb: {},
      noise: { duration: 2 },
    } as unknown as VoiceBus;
    expect(() => voice.play(brokenBus, 'smg')).not.toThrow();
    expect(voice.play(brokenBus, 'smg')).toBe(false);

    const { bank, calls } = fakeBank(true);
    const rig = makeRig();
    const garbage = new NearFieldVoice(bank);
    expect(() =>
      garbage.play(rig.bus, 'nope' as unknown as WeaponId, {
        gain: Number.NaN,
        detuneCents: Number.POSITIVE_INFINITY,
        adsProgress: Number.NaN,
      }),
    ).not.toThrow();
    expect(calls[0]!.key).toBe('shot:carbine');
    expect(calls[0]!.options.gain).toBeCloseTo(1 * 1.0, 12); // carbine trim is 1.0
    expect(calls[0]!.options.rate).toBe(1);
    expect(calls[0]!.options.startAt).toBe(resolveNearFieldWindow('carbine').startAt);
    expect(calls[0]!.options.playFor).toBeUndefined();
    expect(Number.isFinite(chain(rig).filters[1]!.gain.value)).toBe(true);
    const silent = makeRig();
    new NearFieldVoice(fakeBank(true).bank).play(silent.bus, 'carbine', { gain: -5 });
    expect(peakSum(silent)).toBe(0);
  });
});

describe('SampleBank full-file window + fade automation', () => {
  const buffer = { duration: 0.705 } as AudioBuffer;

  it('plays a dry trimmed shot from the attack through the rest of the file with soft anti-click fades only', () => {
    const window = resolveNearFieldWindow('carbine');
    expect(window.playFor).toBeUndefined();
    expect(window.startAt).toBe(0);
    const rig = makeRig();
    const played = SampleBank.prototype.play.call(bankWithShot(buffer), rig.bus, 'shot:carbine', {
      gain: 0.9,
      rate: 1,
      rateJitter: 0,
      wet: 0,
      startAt: window.startAt,
      ...(window.playFor === undefined ? {} : { playFor: window.playFor }),
      fadeIn: window.fadeIn,
      fadeOut: window.fadeOut,
    });
    expect(played).toBe(true);
    const startAt = CLOCK + 0.002;
    const source = rig.ctx.sources[0]!;
    // The take starts at the attack (offset 0), then plays the whole remaining
    // 0.705 s of this mock buffer (attack + body + tail, no 80–200 ms end cap).
    expect(source.starts[0]?.when).toBe(startAt);
    expect(source.starts[0]?.offset).toBe(0);
    expect(source.starts[0]?.duration).toBeCloseTo(0.705, 12);
    expect(source.starts[0]?.duration).toBeGreaterThan(0.6);
    expect(source.playbackRate.value).toBe(1);

    const gain = rig.ctx.gains[0]!;
    const level = 0.9 * 0.78; // gain option × calibrated carbine shot level
    // Soft fade-in: 0 → level in 1.5 ms, then level for the whole body/tail.
    expect(gain.gain.sets[0]).toEqual({ value: 0, time: startAt });
    expect(gain.gain.ramps[0]?.value).toBeCloseTo(level, 12);
    expect(gain.gain.ramps[0]?.time).toBeCloseTo(startAt + 0.0015, 12);
    // Soft fade-out only in the last 50 ms; the earlier body is untouched.
    expect(gain.gain.sets[1]?.value).toBeCloseTo(level, 12);
    expect(gain.gain.sets[1]?.time).toBeCloseTo(startAt + 0.705 - 0.05, 12);
    expect(gain.gain.ramps[1]?.value).toBe(0);
    expect(gain.gain.ramps[1]?.time).toBeCloseTo(startAt + 0.705, 12);
    expect(gain.targets).toEqual([rig.master]);
    expect(allNodes(rig).some((node) => node.targets.includes(rig.reverb))).toBe(false);
  });

  it('scales the soft full-file fades with the playback rate and keeps the whole source window', () => {
    const rate = 1.1; // e.g. +30 cents from the combat gate on top of the sample trim
    const rig = makeRig();
    SampleBank.prototype.play.call(bankWithShot(buffer), rig.bus, 'shot:carbine', {
      gain: 0.9,
      rate,
      rateJitter: 0,
      wet: 0,
      startAt: 0,
      fadeIn: 0.0015,
      fadeOut: 0.05,
    });
    const end = CLOCK + 0.002 + 0.705 / rate;
    const source = rig.ctx.sources[0]!;
    expect(source.starts[0]).toEqual({ when: CLOCK + 0.002, offset: 0, duration: 0.705 });
    expect(source.playbackRate.value).toBe(rate);
    const gain = rig.ctx.gains[0]!;
    expect(gain.gain.ramps[0]?.time).toBeCloseTo(CLOCK + 0.002 + 0.0015, 12);
    expect(gain.gain.sets[1]?.time).toBeCloseTo(end - 0.05, 12);
    expect(gain.gain.ramps[1]?.time).toBeCloseTo(end, 12);
  });

  it('still applies the legacy offset/duration crop and linear fade for roomy windows', () => {
    const rig = makeRig();
    const played = SampleBank.prototype.play.call(bankWithShot(buffer), rig.bus, 'shot:carbine', {
      gain: 0.9,
      rate: 1,
      rateJitter: 0,
      wet: 0,
      startAt: 0.021,
      playFor: 0.128,
      fadeIn: 0.0007,
      fadeOut: 0.08,
    });
    expect(played).toBe(true);
    const startAt = CLOCK + 0.002;
    const source = rig.ctx.sources[0]!;
    expect(source.starts[0]).toEqual({ when: startAt, offset: 0.021, duration: 0.128 });
    expect(source.playbackRate.value).toBe(1);

    const gain = rig.ctx.gains[0]!;
    const level = 0.9 * 0.78;
    expect(gain.gain.sets[0]).toEqual({ value: 0, time: startAt });
    expect(gain.gain.ramps[0]?.value).toBeCloseTo(level, 12);
    expect(gain.gain.ramps[0]?.time).toBeCloseTo(startAt + 0.0007, 12);
    // fadeOut starts 80 ms before the cropped end (startAt + 128 ms at rate 1).
    expect(gain.gain.sets[1]?.value).toBeCloseTo(level, 12);
    expect(gain.gain.sets[1]?.time).toBeCloseTo(startAt + 0.128 - 0.08, 12);
    expect(gain.gain.ramps[1]?.value).toBe(0);
    expect(gain.gain.ramps[1]?.time).toBeCloseTo(startAt + 0.128, 12);
    expect(gain.targets).toEqual([rig.master]);
    expect(allNodes(rig).some((node) => node.targets.includes(rig.reverb))).toBe(false);
  });

  it('scales a cropped fade to the output clock at a non-unity rate and leaves full-file callers unchanged', () => {
    const rate = 1.1;
    const rig = makeRig();
    SampleBank.prototype.play.call(bankWithShot(buffer), rig.bus, 'shot:carbine', {
      gain: 0.9,
      rate,
      rateJitter: 0,
      wet: 0,
      startAt: 0.021,
      playFor: 0.128,
      fadeIn: 0.0007,
      fadeOut: 0.08,
    });
    const end = CLOCK + 0.002 + 0.128 / rate;
    const gain = rig.ctx.gains[0]!;
    expect(gain.gain.ramps[1]?.time).toBeCloseTo(end, 12);
    expect(gain.gain.sets[1]?.time).toBeCloseTo(end - 0.08, 12);

    // Legacy/whole-file caller (bots, reloads, steps): no crop, no envelope,
    // constant gain and a reverb send as before.
    const legacy = makeRig();
    expect(
      SampleBank.prototype.play.call(bankWithShot(buffer), legacy.bus, 'shot:carbine', {
        gain: 0.8,
        rate: 1,
        rateJitter: 0,
        wet: 0.5,
      }),
    ).toBe(true);
    expect(legacy.ctx.sources[0]!.starts[0]).toEqual({ when: CLOCK + 0.002, offset: 0, duration: 0.705 });
    const legacyGain = legacy.ctx.gains[0]!;
    expect(legacyGain.gain.ramps).toHaveLength(0);
    expect(legacyGain.gain.sets).toHaveLength(0);
    expect(legacyGain.gain.value).toBeCloseTo(0.8 * 0.78, 12);
    expect(legacy.ctx.gains.some((node) => node.targets.includes(legacy.reverb))).toBe(true);
  });

  it('picks randomly among multiple takes configured for a shot group', () => {
    const first = { duration: 0.5, tag: 'first' } as unknown as AudioBuffer;
    const second = { duration: 0.6, tag: 'second' } as unknown as AudioBuffer;
    const bank = {
      disposed: false,
      buffers: new Map<string, AudioBuffer[]>([['shot:carbine', [first, second]]]),
    } as unknown as SampleBank;
    const random = vi.spyOn(Math, 'random');
    try {
      random.mockReturnValue(0.99);
      const pickSecond = makeRig();
      expect(SampleBank.prototype.play.call(bank, pickSecond.bus, 'shot:carbine', { rate: 1, rateJitter: 0, wet: 0 })).toBe(true);
      expect(pickSecond.ctx.sources[0]!.buffer).toBe(second);
      random.mockReturnValue(0.01);
      const pickFirst = makeRig();
      expect(SampleBank.prototype.play.call(bank, pickFirst.bus, 'shot:carbine', { rate: 1, rateJitter: 0, wet: 0 })).toBe(true);
      expect(pickFirst.ctx.sources[0]!.buffer).toBe(first);
    } finally {
      random.mockRestore();
    }
  });
});
