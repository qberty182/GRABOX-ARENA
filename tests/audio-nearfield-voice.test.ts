import { describe, expect, it } from 'vitest';
import type { VoiceBus } from '../src/audio/bus';
import { NearFieldVoice, resolveNearFieldWindow } from '../src/audio/near-field';
import { NEAR_FIELD_PROFILES } from '../src/audio/near-field-profile';
import { SAMPLE_LEVELS, SampleBank } from '../src/audio/sample-bank';
import { centsToRate } from '../src/audio/variation';
import type { WeaponId } from '../src/data/weapons';
import { allNodes, chain, CLOCK, envelopes, fakeBank, makeRig, type FakeFilter } from './audio-fakes';

/**
 * GRÅBOX — single-WAV near-field player shots on a tiny in-memory WebAudio graph.
 * These tests record the actual node chain/envelopes from NearFieldVoice and the
 * real trim window/fade automation in SampleBank.play.
 *
 * Hard invariant since the double-audio fix: one player shot triggers exactly
 * ONE AudioBufferSourceNode (the recorded ElevenLabs WAV) and ZERO oscillators;
 * the old attack/mech layers and the synthetic shot fallback are gone. Synthetic
 * casing audio is disabled too (`ENABLE_CASING_AUDIO = false`), so a player
 * shot schedules no delayed node of any kind (covered in
 * audio-shot-trace.test.ts).
 */

function singleTakeBank(weaponId: WeaponId, buffer: AudioBuffer): SampleBank {
  return Object.assign(Object.create(SampleBank.prototype), {
    disposed: false,
    buffers: new Map<string, AudioBuffer[]>([[`shot:${weaponId}`, [buffer]]]),
  }) as SampleBank;
}

const CARBINE_BUFFER = { duration: 0.705, tag: 'audio/weapons/carbine-dry-01.wav' } as unknown as AudioBuffer;

describe('NearFieldVoice WebAudio graph', () => {
  it('plays exactly one dry ElevenLabs take from attack to end — no synth layers, no oscillators', () => {
    const rig = makeRig();
    const voice = new NearFieldVoice(singleTakeBank('carbine', CARBINE_BUFFER));
    expect(voice.play(rig.bus, 'carbine', { gain: 1.06, detuneCents: 30, adsProgress: 0 })).toBe(true);

    // Exactly one recorded source; no noise bursts, oscillators or fallback.
    expect(rig.ctx.sources).toHaveLength(1);
    expect(rig.ctx.oscillators).toHaveLength(0);
    expect(envelopes(rig)).toHaveLength(1);

    const source = rig.ctx.sources[0]!;
    expect((source.buffer as { tag?: string }).tag).toBe('audio/weapons/carbine-dry-01.wav');
    expect(source.starts[0]).toEqual({ when: CLOCK + 0.002, offset: 0, duration: 0.705 });
    expect(source.playbackRate.value).toBeCloseTo(centsToRate(30), 12);

    const profile = NEAR_FIELD_PROFILES.carbine;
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

    // Source → sample gain → EQ input. Fade automation only on the one sample
    // gain (soft 1.5 ms in / 50 ms out); no other envelopes exist.
    const sampleGain = rig.ctx.gains[2]!;
    expect(source.targets).toEqual([sampleGain]);
    expect(sampleGain.targets).toEqual([input]);
    expect(envelopes(rig)).toEqual([sampleGain]);
    const levelGain = 1.06 * profile.sample.trim * (SAMPLE_LEVELS['shot:carbine'] ?? 0);
    const startAt = CLOCK + 0.002;
    const outDuration = 0.705 / source.playbackRate.value;
    expect(sampleGain.gain.sets[0]).toEqual({ value: 0, time: startAt });
    expect(sampleGain.gain.ramps[0]?.value).toBeCloseTo(levelGain, 12);
    expect(sampleGain.gain.ramps[0]?.time).toBeCloseTo(startAt + 0.0015, 12);
    expect(sampleGain.gain.sets[1]?.time).toBeCloseTo(startAt + outDuration - 0.05, 12);
    expect(sampleGain.gain.ramps[1]?.value).toBe(0);
    expect(sampleGain.gain.ramps[1]?.time).toBeCloseTo(startAt + outDuration, 12);

    // Nothing (sample or layers) feeds the shared reverb; there are no layers.
    expect(allNodes(rig).some((node) => node.targets.includes(rig.reverb))).toBe(false);
    expect(rig.ctx.sources.filter((s) => s.starts[0]?.when === startAt)).toHaveLength(1);
    expect(rig.ctx.sources.some((s) => !(s.starts[0]?.when === startAt))).toBe(false);
  });

  it('changes only EQ/trim for ADS: same single full-file sample, pitch and gated gain', () => {
    const hip = makeRig();
    const ads = makeRig();
    const hipBuffer = { duration: 0.53, tag: 'audio/weapons/smg-dry-01.wav' } as unknown as AudioBuffer;
    const adsBuffer = { duration: 0.53, tag: 'audio/weapons/smg-dry-01.wav' } as unknown as AudioBuffer;
    expect(new NearFieldVoice(singleTakeBank('smg', hipBuffer)).play(hip.bus, 'smg', { gain: 1.06, detuneCents: 12, adsProgress: 0 })).toBe(true);
    expect(new NearFieldVoice(singleTakeBank('smg', adsBuffer)).play(ads.bus, 'smg', { gain: 1.06, detuneCents: 12, adsProgress: 1 })).toBe(true);

    for (const rig of [hip, ads]) {
      expect(rig.ctx.sources).toHaveLength(1);
      expect(rig.ctx.oscillators).toHaveLength(0);
      expect(envelopes(rig)).toHaveLength(1);
      expect(rig.ctx.sources[0]!.starts[0]).toEqual({ when: CLOCK + 0.002, offset: 0, duration: 0.53 });
    }
    expect(ads.ctx.sources[0]!.playbackRate.value).toBeCloseTo(hip.ctx.sources[0]!.playbackRate.value, 12);
    expect(ads.ctx.sources[0]!.playbackRate.value).toBeCloseTo(centsToRate(12), 12);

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
    expect(allNodes(ads).some((node) => node.targets.includes(ads.reverb))).toBe(false);
    expect(hip.ctx.oscillators).toHaveLength(0);
  });

  it('scales the one sample by the gate gain (automatic-fire ducking)', () => {
    const loud = fakeBank(true);
    const ducked = fakeBank(true);
    const loudRig = makeRig();
    expect(new NearFieldVoice(loud.bank).play(loudRig.bus, 'marksman', { gain: 1, detuneCents: 0 })).toBe(true);
    const duckedRig = makeRig();
    expect(new NearFieldVoice(ducked.bank).play(duckedRig.bus, 'marksman', { gain: 0.84, detuneCents: 0 })).toBe(true);
    expect(loud.calls[0]!.options.gain).toBeCloseTo(1 * 0.98, 12);
    expect(ducked.calls[0]!.options.gain).toBeCloseTo((loud.calls[0]!.options.gain ?? 0) * 0.84, 12);
    expect(loud.calls[0]!.options.rate).toBeCloseTo(1, 12);
    expect(ducked.calls[0]!.options.rate).toBeCloseTo(1, 12);
    // Fake bank creates no source: proves the voice itself adds no synth fallback/layers.
    expect(loudRig.ctx.sources).toHaveLength(0);
    expect(loudRig.ctx.oscillators).toHaveLength(0);
    expect(duckedRig.ctx.oscillators).toHaveLength(0);
  });

  it('is silent when the shot group is missing — it never falls back to synth shot layers', () => {
    const { bank, calls } = fakeBank(false);
    const rig = makeRig();
    const voice = new NearFieldVoice(bank);
    expect(voice.play(rig.bus, 'marksman', { gain: 1.06, detuneCents: -15, adsProgress: 0.5 })).toBe(false);
    expect(calls).toHaveLength(0);
    expect(rig.ctx.sources).toHaveLength(0);
    expect(rig.ctx.oscillators).toHaveLength(0);
    expect(rig.ctx.filters).toHaveLength(0);
    expect(rig.ctx.gains).toHaveLength(0);
    expect(envelopes(rig)).toHaveLength(0);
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

    const silent = fakeBank(true);
    const silentRig = makeRig();
    expect(new NearFieldVoice(silent.bank).play(silentRig.bus, 'carbine', { gain: -5 })).toBe(false);
    expect(silent.calls).toHaveLength(0);
    expect(silentRig.ctx.gains).toHaveLength(0);
    expect(silentRig.ctx.sources).toHaveLength(0);
    expect(silentRig.ctx.oscillators).toHaveLength(0);
  });
});

describe('SampleBank full-file window + fade automation', () => {
  const buffer = { duration: 0.705 } as AudioBuffer;

  function bankWithShot(buffer: AudioBuffer): SampleBank {
    return singleTakeBank('carbine', buffer);
  }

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
    const bank = Object.assign(Object.create(SampleBank.prototype), {
      disposed: false,
      buffers: new Map<string, AudioBuffer[]>([['shot:carbine', [first, second]]]),
    }) as SampleBank;
    const random = Math.random;
    try {
      Math.random = () => 0.99;
      const pickSecond = makeRig();
      expect(SampleBank.prototype.play.call(bank, pickSecond.bus, 'shot:carbine', { rate: 1, rateJitter: 0, wet: 0 })).toBe(true);
      expect(pickSecond.ctx.sources[0]!.buffer).toBe(second);
      Math.random = () => 0.01;
      const pickFirst = makeRig();
      expect(SampleBank.prototype.play.call(bank, pickFirst.bus, 'shot:carbine', { rate: 1, rateJitter: 0, wet: 0 })).toBe(true);
      expect(pickFirst.ctx.sources[0]!.buffer).toBe(first);
    } finally {
      Math.random = random;
    }
  });
});
