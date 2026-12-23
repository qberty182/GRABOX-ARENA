import { describe, expect, it } from 'vitest';
import {
  adsMix,
  dbToGain,
  layerPeakSum,
  NEAR_FIELD_PROFILES,
  nearFieldPeakBudget,
  resolveNearFieldEq,
  weaponNearFieldProfile,
} from '../src/audio/near-field-profile';
import {
  NEAR_FIELD_SOFT_FADE_IN_S,
  NEAR_FIELD_SOFT_FADE_OUT_S,
  resolveNearFieldWindow,
} from '../src/audio/near-field';
import {
  SAMPLE_FILES,
  SAMPLE_LEVELS,
  SAMPLE_PEAKS,
  SHOT_SOURCES,
  sampleCharacter,
  shotKey,
  shotSource,
  type ShotKey,
} from '../src/audio/sample-bank';
import type { WeaponId } from '../src/data/weapons';

/**
 * GRÅBOX — dry near-field player shots, pure layer: the swappable shot config,
 * close-mic/dry full-file windows vs the roomy crop, fuller attack/mech recipes,
 * hip↔ADS EQ blend and gain accounting. No DOM or AudioContext; the WebAudio
 * graph and playback are covered in `audio-nearfield-voice.test.ts`,
 * orchestration in `audio-combat.test.ts`.
 */

const SHOTS = ['carbine', 'smg', 'marksman'] as const;
/** Legacy Tabasco lengths (the `roomy` crop was tuned for these files). */
const LEGACY_TABASCO_LENGTH_S: Record<WeaponId, number> = { carbine: 0.705, smg: 0.665, marksman: 0.962 };

/** Legacy near-field values (the old 80–200 ms pass) used as regression anchors. */
const LEGACY: Record<WeaponId, { highpassHz: number; hipLowShelfDb: number; bodyToneDecay: number; bodyToneGain: number; bodyToneHz: number }> = {
  carbine: { highpassHz: 120, hipLowShelfDb: 0.8, bodyToneDecay: 0.055, bodyToneGain: 0.075, bodyToneHz: 152 },
  smg: { highpassHz: 150, hipLowShelfDb: 0.6, bodyToneDecay: 0.034, bodyToneGain: 0.05, bodyToneHz: 242 },
  marksman: { highpassHz: 75, hipLowShelfDb: 1.2, bodyToneDecay: 0.085, bodyToneGain: 0.1, bodyToneHz: 116 },
};

describe('swappable shot configuration', () => {
  it('uses three dry ElevenLabs takes per weapon and keeps 35 unique files', () => {
    for (const id of SHOTS) {
      const key = `shot:${id}` as ShotKey;
      const source = SHOT_SOURCES[key];
      // Central config → SAMPLE_FILES: an array of takes (a new file is added there).
      expect(SAMPLE_FILES[key]).toBe(source.files);
      expect(Array.isArray(SAMPLE_FILES[key])).toBe(true);
      expect(source.files).toHaveLength(3);
      expect(new Set(source.files).size).toBe(3);
      for (let take = 1; take <= 3; take += 1) {
        const wanted = `audio/weapons/${id}-dry-0${take}.wav`;
        expect(source.files).toContain(wanted);
      }
      expect(source.files.every((file) => /^audio\/weapons\/.+\.wav$/.test(file))).toBe(true);
      expect(source.character).toBe('dry');
      // De nya tagningarna är trimmade till attacken → ingen inbakad tystnad.
      expect(source.leadIn).toBe(0);
      expect(SAMPLE_PEAKS[key]).toBe(source.peak);
      expect(sampleCharacter(key)).toBe('dry');
      expect(shotSource(id)).toBe(source);
      expect(shotSource(key)).toBe(source);
    }
    // De gamla Tabasco-tagningarna laddas inte längre (kvar som CC0-reserv).
    expect(SHOT_SOURCES['shot:carbine'].files).not.toContain('audio/weapons/carbine-shot.wav');
    expect(SHOT_SOURCES['shot:smg'].files).not.toContain('audio/weapons/smg-shot.wav');
    expect(SHOT_SOURCES['shot:marksman'].files).not.toContain('audio/weapons/marksman-shot.wav');
    // Pure lookups: weapon ids, keys and unknown input are all safe.
    expect(shotKey('carbine')).toBe('shot:carbine');
    expect(shotKey('shot:smg')).toBe('shot:smg');
    expect(shotKey('nope')).toBe('shot:carbine');
    expect(sampleCharacter('step:concrete')).toBeUndefined();
    expect(sampleCharacter('nope')).toBeUndefined();
    // Every other group is untouched: 26 CC0 + 9 ElevenLabs = 35 unique files.
    expect(Object.keys(SHOT_SOURCES).sort()).toEqual(['shot:carbine', 'shot:marksman', 'shot:smg']);
    expect([...new Set(Object.values(SAMPLE_FILES).flat())]).toHaveLength(35);
    for (const key of [
      'shot:carbine', 'shot:smg', 'shot:marksman', 'reload:carbine', 'reload:smg', 'reload:marksman',
      'reload-end', 'empty', 'hit', 'kill', 'step:concrete', 'step:dark', 'step:metal', 'step:grate', 'ambient:gull',
    ]) {
      expect(Array.isArray(SAMPLE_FILES[key])).toBe(true);
      expect(SAMPLE_FILES[key]!.length).toBeGreaterThan(0);
    }
    expect(SAMPLE_FILES['ambient:gull']).toHaveLength(4);
    // Shot levels keep the bot calibration (BOT_BASE_GAIN 0.62) unchanged; peaks
    // are the ceilings used by the conservative gain budget.
    expect(SAMPLE_LEVELS['shot:carbine']).toBe(0.78);
    expect(SAMPLE_LEVELS['shot:smg']).toBe(0.7);
    expect(SAMPLE_LEVELS['shot:marksman']).toBe(0.86);
    expect(SAMPLE_PEAKS['shot:carbine']).toBe(0.92);
    expect(SAMPLE_PEAKS['shot:smg']).toBe(0.92);
    expect(SAMPLE_PEAKS['shot:marksman']).toBe(0.94);
  });
});

describe('near-field playback windows', () => {
  it('plays dry/close-mic shots from the attack to the end with only soft anti-click fades', () => {
    expect(NEAR_FIELD_SOFT_FADE_IN_S).toBeGreaterThan(0);
    expect(NEAR_FIELD_SOFT_FADE_IN_S).toBeLessThanOrEqual(0.002);
    expect(NEAR_FIELD_SOFT_FADE_OUT_S).toBeGreaterThan(0);
    expect(NEAR_FIELD_SOFT_FADE_OUT_S).toBeLessThanOrEqual(0.06);

    for (const id of SHOTS) {
      const profile = weaponNearFieldProfile(id);
      const source = SHOT_SOURCES[`shot:${id}` as ShotKey];
      const full = resolveNearFieldWindow(id);
      // De nya tagningarna är trimmade till attacken → börjar på 0.
      expect(full.startAt).toBe(source.leadIn);
      expect(full.startAt).toBe(0);
      // Den gamla roomy-cropen (Tabasco-eran) är kvar som legacy.
      expect(profile.sample.startAt).toBeGreaterThan(0.01);
      expect(profile.sample.startAt).toBeLessThan(0.025);
      expect(full.playFor).toBeUndefined(); // no 80–200 ms end cap: attack→slut spelas
      expect(full.fadeIn).toBe(NEAR_FIELD_SOFT_FADE_IN_S);
      expect(full.fadeOut).toBe(NEAR_FIELD_SOFT_FADE_OUT_S);
      expect(full.fadeIn).toBeLessThanOrEqual(0.002);
      expect(full.fadeOut).toBeLessThanOrEqual(0.06);
      expect(full.trim).toBe(profile.sample.trim);

      // Both 'dry' and 'close-mic' use the same attack→slut-policy, explicitly too.
      for (const character of ['dry', 'close-mic'] as const) {
        const wanted = resolveNearFieldWindow(id, character);
        expect(wanted.startAt).toBe(source.leadIn);
        expect(wanted.playFor).toBeUndefined();
        expect(wanted.fadeIn).toBe(NEAR_FIELD_SOFT_FADE_IN_S);
        expect(wanted.fadeOut).toBe(NEAR_FIELD_SOFT_FADE_OUT_S);
        expect(wanted.trim).toBe(profile.sample.trim);
        // En ren direktinspelning utan inbakad tystnad börjar på 0 – hela filen.
        expect(resolveNearFieldWindow(id, character, 0).startAt).toBe(0);
      }
      // En äldre källa med inbakad tyst fördröjning kan fortfarande skippa den.
      expect(resolveNearFieldWindow(id, 'close-mic', 0.02).startAt).toBe(0.02);
      // En orimlig/negativ override kan aldrig hoppa förbi attacken.
      expect(resolveNearFieldWindow(id, 'close-mic', 99).startAt).toBeLessThanOrEqual(0.05);
      expect(resolveNearFieldWindow(id, 'close-mic', -1).startAt).toBe(0);
    }
  });

  it('keeps the old crop (startAt/playFor/fades) for roomy sources only', () => {
    for (const id of SHOTS) {
      const profile = NEAR_FIELD_PROFILES[id];
      const roomy = resolveNearFieldWindow(id, 'roomy');
      expect(roomy).toEqual({ ...profile.sample });
      // The crop really is the old 80–200 ms tail gate.
      expect(roomy.startAt).toBeGreaterThan(0.01);
      expect(roomy.startAt).toBeLessThan(0.025);
      expect(roomy.playFor).toBeGreaterThan(0.06);
      expect(roomy.playFor).toBeLessThan(0.22);
      expect(roomy.startAt + roomy.playFor!).toBeLessThan(LEGACY_TABASCO_LENGTH_S[id] - 0.35);
      expect(roomy.fadeIn).toBeGreaterThan(0);
      expect(roomy.fadeIn).toBeLessThan(0.002);
      expect(roomy.fadeOut).toBeGreaterThan(0.03);
      expect(roomy.fadeOut).toBeLessThanOrEqual(roomy.playFor!);
      expect(roomy.trim).toBe(resolveNearFieldWindow(id).trim);
      // ...och skiljer sig från close-mic-fönstret genom slutklippet och faderna.
      expect(roomy.playFor).toBeDefined();
      expect(roomy.startAt).not.toBe(resolveNearFieldWindow(id).startAt);
      expect(roomy.fadeOut).not.toBe(NEAR_FIELD_SOFT_FADE_OUT_S);
    }
    // Unknown weapon ids fall back to carbine for both characters.
    expect(resolveNearFieldWindow('nope' as unknown as WeaponId, 'roomy')).toEqual(resolveNearFieldWindow('carbine', 'roomy'));
    expect(resolveNearFieldWindow('nope' as unknown as WeaponId)).toEqual(resolveNearFieldWindow('carbine'));
    expect(resolveNearFieldWindow('smg', 'dry').startAt).toBe(0);
    expect(SHOT_SOURCES['shot:smg'].leadIn).toBe(0);
  });
});

describe('fuller near-field profiles', () => {
  it('lowers the high-pass and lifts the low shelf / low-mid layers vs. the old crop pass', () => {
    for (const id of SHOTS) {
      const profile = NEAR_FIELD_PROFILES[id];
      const legacy = LEGACY[id];
      // Keep body (lower HP) without letting sub-rumble in (>= 45 Hz).
      expect(profile.eq.highpassHz).toBeLessThan(legacy.highpassHz);
      expect(profile.eq.highpassHz).toBeGreaterThanOrEqual(45);
      expect(profile.eq.highpassQ).toBeGreaterThan(0.5);
      // More recorded body: a stronger hipfire low shelf at low-mid frequencies.
      expect(profile.eq.lowShelfHz).toBeGreaterThanOrEqual(150);
      expect(profile.eq.lowShelfHz).toBeLessThanOrEqual(200);
      expect(profile.eq.hipLowShelfDb).toBeGreaterThan(legacy.hipLowShelfDb);
      // Headshot ping band stays clear: presence stays below 3.35 kHz.
      expect(profile.eq.presenceHz).toBeLessThan(3350);
      expect(profile.eq.presenceHz).toBeGreaterThanOrEqual(2000);
      // A low-mid/punch noise layer in the 160–700 Hz region, present and audible.
      const lowMid = profile.attack.noise.filter((layer) => layer.freq >= 160 && layer.freq <= 700);
      expect(lowMid.length).toBeGreaterThan(0);
      expect(Math.max(...lowMid.map((layer) => layer.gain))).toBeGreaterThanOrEqual(0.06);
      expect(Math.max(...lowMid.map((layer) => layer.decay))).toBeGreaterThanOrEqual(0.038);
      // The body tone is the old one, but longer and stronger.
      const bodyTone = profile.attack.tone.find((tone) => tone.freq === legacy.bodyToneHz);
      expect(bodyTone).toBeDefined();
      expect(bodyTone!.decay).toBeGreaterThan(legacy.bodyToneDecay);
      expect(bodyTone!.gain).toBeGreaterThan(legacy.bodyToneGain);
    }
    // SMG stays the lightest/fastest, carbine in between, marksman the heaviest:
    // layer peak weight and attack length both increase in that order.
    expect(layerPeakSum('marksman')).toBeGreaterThan(layerPeakSum('carbine'));
    expect(layerPeakSum('carbine')).toBeGreaterThan(layerPeakSum('smg'));
    const longestAttack = (id: WeaponId): number =>
      Math.max(...NEAR_FIELD_PROFILES[id].attack.noise.map((l) => l.decay), ...NEAR_FIELD_PROFILES[id].attack.tone.map((l) => l.decay));
    expect(longestAttack('marksman')).toBeGreaterThan(longestAttack('carbine'));
    expect(longestAttack('carbine')).toBeGreaterThan(longestAttack('smg'));
    expect(NEAR_FIELD_PROFILES.marksman.eq.highpassHz).toBeLessThan(NEAR_FIELD_PROFILES.carbine.eq.highpassHz);
    expect(NEAR_FIELD_PROFILES.carbine.eq.highpassHz).toBeLessThan(NEAR_FIELD_PROFILES.smg.eq.highpassHz);
    expect(NEAR_FIELD_PROFILES.marksman.eq.hipLowShelfDb).toBeGreaterThan(NEAR_FIELD_PROFILES.carbine.eq.hipLowShelfDb);
    expect(NEAR_FIELD_PROFILES.carbine.eq.hipLowShelfDb).toBeGreaterThan(NEAR_FIELD_PROFILES.smg.eq.hipLowShelfDb);
  });

  it('ships dry attack + delayed mech layers for all three weapons', () => {
    for (const id of SHOTS) {
      const profile = NEAR_FIELD_PROFILES[id];
      for (const set of [profile.attack, profile.mech]) {
        expect(set.noise.length).toBeGreaterThan(0);
        expect(set.tone.length).toBeGreaterThan(0);
        for (const layer of [...set.noise, ...set.tone]) {
          expect(layer.gain).toBeGreaterThan(0);
          expect(layer.gain).toBeLessThanOrEqual(0.14);
          expect(layer.decay).toBeLessThanOrEqual(0.14);
          expect(layer.wet).toBe(0);
          expect(Number.isFinite(layer.freq)).toBe(true);
          expect(Number.isFinite(layer.attack)).toBe(true);
        }
      }
      for (const layer of [...profile.attack.noise, ...profile.attack.tone]) expect(layer.at ?? 0).toBe(0);
      for (const layer of [...profile.mech.noise, ...profile.mech.tone]) {
        expect(layer.at ?? 0).toBeGreaterThanOrEqual(0.007);
        expect(layer.at ?? 0).toBeLessThanOrEqual(0.03);
      }
      expect(layerPeakSum(id)).toBeGreaterThan(0.28);
      expect(layerPeakSum(id)).toBeLessThan(0.6);
    }
  });
});

describe('hip↔ADS blend and gain budget', () => {
  it('still blends tighter ADS lows, more presence below the ping and a lower level', () => {
    expect(adsMix(0)).toBe(0);
    expect(adsMix(1)).toBe(1);
    expect(adsMix(0.5)).toBeCloseTo(0.5, 12);
    expect(adsMix(0.25)).toBeCloseTo(0.15625, 12);
    expect(adsMix(Number.NaN)).toBe(0);
    expect(adsMix(Number.POSITIVE_INFINITY)).toBe(0);
    expect(adsMix(-4)).toBe(0);
    expect(adsMix(4)).toBe(1);

    for (const id of SHOTS) {
      const profile = NEAR_FIELD_PROFILES[id];
      const hip = resolveNearFieldEq(id, 0);
      const mid = resolveNearFieldEq(id, 0.5);
      const ads = resolveNearFieldEq(id, 1);
      expect(hip.lowShelfDb).toBeCloseTo(profile.eq.hipLowShelfDb, 12);
      expect(ads.presenceDb).toBeCloseTo(profile.eq.adsPresenceDb, 12);
      // The high-pass is fixed for both aim states; only shelf/presence/level blend.
      expect(ads.highpassHz).toBe(hip.highpassHz);
      expect(ads.presenceHz).toBe(hip.presenceHz);
      expect(ads.presenceHz).toBeLessThan(3350);
      expect(ads.lowShelfDb).toBeLessThan(hip.lowShelfDb - 2);
      expect(ads.presenceDb).toBeGreaterThan(hip.presenceDb + 1.5);
      expect(ads.level).toBeLessThan(hip.level);
      expect(ads.level / hip.level).toBeGreaterThanOrEqual(0.84);
      expect(ads.level / hip.level).toBeLessThanOrEqual(0.92);
      // Half ADS is exactly halfway through the smoothed blend.
      expect(mid.lowShelfDb).toBeCloseTo((hip.lowShelfDb + ads.lowShelfDb) / 2, 12);
      expect(mid.presenceDb).toBeCloseTo((hip.presenceDb + ads.presenceDb) / 2, 12);
      expect(mid.level).toBeCloseTo((hip.level + ads.level) / 2, 12);
      // ADS still cuts the lows and lifts the presence band relative to hip.
      const hipLow = dbToGain(hip.lowShelfDb) * hip.level;
      const adsLow = dbToGain(ads.lowShelfDb) * ads.level;
      const hipPresence = dbToGain(hip.presenceDb) * hip.level;
      const adsPresence = dbToGain(ads.presenceDb) * ads.level;
      expect(hipLow / adsLow).toBeGreaterThan(1.45);
      expect(hipLow / adsLow).toBeLessThan(1.8);
      expect(adsPresence / hipPresence).toBeGreaterThan(1.04);
      expect(adsPresence / hipPresence).toBeLessThan(1.12);
      // ADS keeps the tight, negative low shelf (unchanged from the old pass).
      expect(profile.eq.adsLowShelfDb).toBeLessThan(0);
    }
  });

  it('handles bad aim/weapon input and keeps the conservative gain budget finite and bounded', () => {
    const carbine = NEAR_FIELD_PROFILES.carbine;
    expect(resolveNearFieldEq('nope' as unknown as WeaponId, Number.NaN).presenceDb).toBe(carbine.eq.hipPresenceDb);
    expect(resolveNearFieldEq('smg', 99).presenceDb).toBeCloseTo(NEAR_FIELD_PROFILES.smg.eq.adsPresenceDb, 12);
    expect(weaponNearFieldProfile('nope' as unknown as WeaponId)).toBe(carbine);
    for (const id of SHOTS) {
      const loud = nearFieldPeakBudget(id, 1);
      expect(loud.gateGain).toBeCloseTo(1.06, 12);
      expect(loud.samplePeak).toBeGreaterThan(0.5);
      expect(loud.samplePeak).toBeLessThan(0.9);
      expect(loud.layerPeak).toBeGreaterThan(0.25);
      expect(loud.layerPeak).toBeLessThan(0.6);
      // Synthetic punch is a real share of the dry voice, not a cosmetic tick.
      expect(loud.layerPeak / loud.inputPeak).toBeGreaterThan(0.28);
      expect(loud.layerPeak / loud.inputPeak).toBeLessThan(0.45);
      // Conservative all-peaks-in-phase bound; measured offline, the sample peak
      // lands ~10 ms after the synth crack and pre-limiter peaks stay < 0 dBFS.
      expect(loud.preMasterCeiling).toBeGreaterThan(0.8);
      expect(loud.preMasterCeiling).toBeLessThan(2.5);
      expect(loud.eqBandGain).toBeLessThan(dbToGain(3));
      expect(Number.isFinite(loud.preMasterCeiling)).toBe(true);
      // Unknown weapon ids use the carbine profile AND carbine sample constants.
      const fallback = nearFieldPeakBudget('nope' as unknown as WeaponId, 0);
      const carbineBudget = nearFieldPeakBudget('carbine', 0);
      expect(fallback.weaponId).toBe('carbine');
      expect(fallback.samplePeak).toBeCloseTo(carbineBudget.samplePeak, 12);
      expect(fallback.layerPeak).toBeCloseTo(carbineBudget.layerPeak, 12);
      const half = nearFieldPeakBudget(id, 1, 1.06 * 0.84);
      expect(half.layerPeak).toBeCloseTo(loud.layerPeak * 0.84, 12);
      expect(nearFieldPeakBudget(id, 1, 0).inputPeak).toBe(0);
      expect(nearFieldPeakBudget(id, 1, Number.NaN).layerPeak).toBe(0);
    }
  });
});
