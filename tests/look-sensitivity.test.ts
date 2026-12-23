import { describe, expect, it } from 'vitest';
import { lookScaleFor } from '../src/core/look-sensitivity';
import { SettingsStore } from '../src/core/settings-store';
import { PLAYER } from '../src/data/config';
import { DEFAULT_SETTINGS, type GameSettings } from '../src/data/settings';
import type { PlayerInputFrame, PlayerState } from '../src/sim/types';
import { create, DT, FLOOR, input } from './sim-helpers';

const CUSTOM: GameSettings = {
  hipSensitivity: 1.5,
  adsSensitivity: 0.5,
  scopeMultiplier: 1.2,
  announcerVolume: 0.8,
  reticleColor: 'green',
};

/** Kör ett enda look-tick på en ny spelare och returnera state. */
function lookOnce(overrides: Partial<PlayerInputFrame> = {}): PlayerState {
  const player = create([FLOOR]);
  player.update(DT, input({ lookX: 100, lookY: 50, ...overrides }));
  return player.getState();
}

function close(actual: number, expected: number): void {
  expect(actual).toBeCloseTo(expected, 12);
}

describe('lookScaleFor – ren känslighetsmatematik', () => {
  it('hipfire använder hipSensitivity och struntar i scoped', () => {
    expect(lookScaleFor(CUSTOM, false, false)).toBe(1.5);
    expect(lookScaleFor(CUSTOM, false, true)).toBe(1.5);
    expect(lookScaleFor(DEFAULT_SETTINGS, false, false)).toBe(1);
    expect(lookScaleFor(DEFAULT_SETTINGS, false, true)).toBe(1);
  });

  it('ADS använder adsSensitivity och lägger bara på scope när man är scoped', () => {
    expect(lookScaleFor(CUSTOM, true, false)).toBe(0.5);
    expect(lookScaleFor(CUSTOM, true, true)).toBeCloseTo(0.6, 12);
    // Scope-multiplikatorn får aldrig smyga in utan ADS.
    expect(lookScaleFor(CUSTOM, false, true)).not.toBeCloseTo(0.6, 12);
  });

  it('standardvärden bevarar nuvarande känsla: hip 1.0, ADS PLAYER.adsLookScale, scope oförändrad', () => {
    expect(lookScaleFor(DEFAULT_SETTINGS, false, false)).toBe(1);
    expect(lookScaleFor(DEFAULT_SETTINGS, true, false)).toBe(PLAYER.adsLookScale);
    expect(lookScaleFor(DEFAULT_SETTINGS, true, true)).toBe(PLAYER.adsLookScale);
    expect(PLAYER.adsLookScale).toBe(0.72);
  });

  it('SettingsStore standardvärden ger samma faktorer och uppdateringar slår igenom direkt', () => {
    const store = new SettingsStore(null);
    expect(lookScaleFor(store.current, false, false)).toBe(1);
    expect(lookScaleFor(store.current, true, false)).toBe(PLAYER.adsLookScale);
    expect(lookScaleFor(store.current, true, true)).toBe(PLAYER.adsLookScale);

    store.update({ hipSensitivity: 2, adsSensitivity: 0.4, scopeMultiplier: 1.25 });
    expect(lookScaleFor(store.current, false, false)).toBe(2);
    expect(lookScaleFor(store.current, true, false)).toBe(0.4);
    expect(lookScaleFor(store.current, true, true)).toBeCloseTo(0.5, 12);
  });
});

describe('PlayerController.applyLook – lookScale och legacy-fallback', () => {
  it('utan lookScale gäller äldre beteende: hip 1.0 och ADS PLAYER.adsLookScale', () => {
    const hip = lookOnce();
    const ads = lookOnce({ ads: true });

    close(hip.yaw, -100 * PLAYER.lookSensitivity);
    close(hip.pitch, -50 * PLAYER.lookSensitivity);
    close(ads.yaw, -100 * PLAYER.lookSensitivity * PLAYER.adsLookScale);
    close(ads.pitch, -50 * PLAYER.lookSensitivity * PLAYER.adsLookScale);

    // Lika musdelta i hip vs ADS → förhållandet är exakt adsLookScale för både yaw och pitch.
    expect(ads.yaw / hip.yaw).toBeCloseTo(PLAYER.adsLookScale, 12);
    expect(ads.pitch / hip.pitch).toBeCloseTo(PLAYER.adsLookScale, 12);
  });

  it('använder lookScale från input för hip, ADS och scope (defaultvärden)', () => {
    const hipScale = lookScaleFor(DEFAULT_SETTINGS, false, false);
    const adsScale = lookScaleFor(DEFAULT_SETTINGS, true, false);
    const scopeScale = lookScaleFor(DEFAULT_SETTINGS, true, true);

    const hip = lookOnce({ lookScale: hipScale });
    const ads = lookOnce({ ads: true, lookScale: adsScale });
    const scoped = lookOnce({ ads: true, lookScale: scopeScale });

    close(hip.yaw, -100 * PLAYER.lookSensitivity);
    close(hip.pitch, -50 * PLAYER.lookSensitivity);
    close(ads.yaw, -100 * PLAYER.lookSensitivity * PLAYER.adsLookScale);
    close(ads.pitch, -50 * PLAYER.lookSensitivity * PLAYER.adsLookScale);
    // Standard-scope (1.0) ändrar inget jämfört med vanlig ADS.
    close(scoped.yaw, ads.yaw);
    close(scoped.pitch, ads.pitch);
    expect(ads.yaw / hip.yaw).toBeCloseTo(PLAYER.adsLookScale, 12);
    expect(ads.pitch / hip.pitch).toBeCloseTo(PLAYER.adsLookScale, 12);
  });

  it('standard-ADS via lookScale ger exakt samma yaw/pitch som legacy – faktorn appliceras en gång', () => {
    const legacyHip = lookOnce();
    const legacyAds = lookOnce({ ads: true });
    const hip = lookOnce({ lookScale: lookScaleFor(DEFAULT_SETTINGS, false, false) });
    const ads = lookOnce({ ads: true, lookScale: lookScaleFor(DEFAULT_SETTINGS, true, false) });
    const scoped = lookOnce({ ads: true, lookScale: lookScaleFor(DEFAULT_SETTINGS, true, true) });

    // Hela state lika med legacy-vägen (samma musdelta, samma ADS-läge).
    expect(hip).toEqual(legacyHip);
    expect(ads).toEqual(legacyAds);
    // Standard-scope (1.0) ändrar inget; RX-7 i ADS är identisk med vanlig ADS.
    expect(scoped).toEqual(legacyAds);

    // Standard ADS = 0.72 exakt, inte 0.72² = 0.5184 (ingen dubbelapplicering).
    close(ads.yaw, -100 * PLAYER.lookSensitivity * 0.72);
    close(ads.pitch, -50 * PLAYER.lookSensitivity * 0.72);
    expect(ads.yaw / hip.yaw).toBeCloseTo(0.72, 12);
    expect(ads.pitch / hip.pitch).toBeCloseTo(0.72, 12);
    expect(ads.yaw).not.toBeCloseTo(-100 * PLAYER.lookSensitivity * 0.72 * 0.72, 6);
    expect(ads.pitch).not.toBeCloseTo(-50 * PLAYER.lookSensitivity * 0.72 * 0.72, 6);
  });

  it('följer egna hip/ADS/scope-värden med lika musdelta', () => {
    const hip = lookOnce({ lookScale: lookScaleFor(CUSTOM, false, false) });
    const ads = lookOnce({ ads: true, lookScale: lookScaleFor(CUSTOM, true, false) });
    const scoped = lookOnce({ ads: true, lookScale: lookScaleFor(CUSTOM, true, true) });

    close(hip.yaw, -100 * PLAYER.lookSensitivity * 1.5);
    close(hip.pitch, -50 * PLAYER.lookSensitivity * 1.5);
    close(ads.yaw, -100 * PLAYER.lookSensitivity * 0.5);
    close(ads.pitch, -50 * PLAYER.lookSensitivity * 0.5);
    close(scoped.yaw, -100 * PLAYER.lookSensitivity * 0.5 * 1.2);
    close(scoped.pitch, -50 * PLAYER.lookSensitivity * 0.5 * 1.2);

    expect(ads.yaw / hip.yaw).toBeCloseTo(0.5 / 1.5, 12);
    expect(ads.pitch / hip.pitch).toBeCloseTo(0.5 / 1.5, 12);
    expect(scoped.yaw / ads.yaw).toBeCloseTo(1.2, 12);
    expect(scoped.pitch / ads.pitch).toBeCloseTo(1.2, 12);
  });

  it('faller tillbaka på legacy för saknat, icke-finit eller icke-positivt lookScale', () => {
    const baselineHip = lookOnce();
    const baselineAds = lookOnce({ ads: true });

    for (const lookScale of [undefined, Number.NaN, Infinity, -Infinity, 0, -0.5]) {
      const hip = lookOnce({ lookScale });
      const ads = lookOnce({ ads: true, lookScale });
      close(hip.yaw, baselineHip.yaw);
      close(hip.pitch, baselineHip.pitch);
      close(ads.yaw, baselineAds.yaw);
      close(ads.pitch, baselineAds.pitch);
    }
  });

  it('kombinerar lookScale med crouchLookScale som förut', () => {
    const player = create([FLOOR]);
    player.update(DT, input({ crouch: true })); // nedhukningen slår igenom i steget
    player.update(DT, input({ crouch: true, lookX: 100, lookY: 50, lookScale: 1.5 }));
    const state = player.getState();
    const factor = PLAYER.lookSensitivity * 1.5 * PLAYER.crouchLookScale;
    close(state.yaw, -100 * factor);
    close(state.pitch, -50 * factor);
    expect(player.getStance().crouching).toBe(true);
  });

  it('klämmer fortfarande pitch till maxPitch med stor lookScale', () => {
    const player = create([FLOOR]);
    player.update(DT, input({ lookY: 100_000, lookScale: 2.5 }));
    expect(player.getState().pitch).toBe(-PLAYER.maxPitch);
    player.update(DT, input({ lookY: -100_000, lookScale: 2.5 }));
    expect(player.getState().pitch).toBe(PLAYER.maxPitch);
  });
});
