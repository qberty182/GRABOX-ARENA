import { describe, expect, it } from 'vitest';
import { PLAYER } from '../src/data/config';
import {
  DEFAULT_SETTINGS,
  RETICLE_COLOR_IDS,
  RETICLE_PALETTE,
  SETTINGS_BOUNDS,
  SETTINGS_STORAGE_KEY,
  formatSettingValue,
  isReticleColorId,
  sanitizeSettings,
  toPercent,
  type GameSettings,
  type NumericSettingKey,
} from '../src/data/settings';
import { SETTINGS_PANEL_META, SETTING_SLIDERS } from '../src/ui/settings-panel';
import { patchFor } from '../src/ui/settings-view';

/** Rena modellkontroller: standardvärden, sanering, formatering och riktmedelspalett. */

const DEFAULT_PLAYER: GameSettings = {
  hipSensitivity: 1,
  adsSensitivity: 0.72,
  scopeMultiplier: 1,
  announcerVolume: 0.8,
  reticleColor: 'classic',
};

/** Alla numeriska reglage – används för att loopa sanering och patchning. */
const NUMERIC_KEYS: readonly NumericSettingKey[] = [
  'hipSensitivity',
  'adsSensitivity',
  'scopeMultiplier',
  'announcerVolume',
];

describe('sanitizeSettings – ren modell', () => {
  it('har standardvärden som bevarar nuvarande känsla', () => {
    expect(DEFAULT_SETTINGS).toEqual(DEFAULT_PLAYER);
    expect(DEFAULT_PLAYER.adsSensitivity).toBe(PLAYER.adsLookScale);
    expect(DEFAULT_SETTINGS.announcerVolume).toBe(0.8);
    expect(Object.isFrozen(DEFAULT_SETTINGS)).toBe(true);
    expect(SETTINGS_STORAGE_KEY).toBe('grabox.settings.v1');
    expect(SETTINGS_BOUNDS.hipSensitivity).toMatchObject({ min: 0.3, max: 2.5 });
    expect(SETTINGS_BOUNDS.adsSensitivity).toMatchObject({ min: 0.2, max: 2.0 });
    expect(SETTINGS_BOUNDS.scopeMultiplier).toMatchObject({ min: 0.5, max: 1.5 });
    expect(SETTINGS_BOUNDS.announcerVolume).toEqual({
      min: 0,
      max: 1,
      step: 0.05,
      defaultValue: 0.8,
    });
    expect([...NUMERIC_KEYS].sort()).toEqual(Object.keys(SETTINGS_BOUNDS).sort());
  });

  it('ger standardvärden för null, arrayer, primitiva värden och saknade fält utan att kasta', () => {
    const badInputs: unknown[] = [
      undefined,
      null,
      [],
      [1, 2, 3],
      ['green'],
      'settings',
      42,
      true,
      false,
      Symbol('settings'),
      () => undefined,
      {},
    ];
    for (const raw of badInputs) {
      expect(sanitizeSettings(raw)).toEqual(DEFAULT_SETTINGS);
    }
    expect(sanitizeSettings(null)).not.toBe(DEFAULT_SETTINGS);
  });

  it('behåller giltiga värden och ignorerar okända fält', () => {
    const valid: GameSettings = {
      hipSensitivity: 1.75,
      adsSensitivity: 0.5,
      scopeMultiplier: 1.25,
      announcerVolume: 0.65,
      reticleColor: 'cyan',
    };
    const sanitized = sanitizeSettings({ ...valid, extra: 'ignored', nested: { a: 1 } });
    expect(sanitized).toEqual(valid);
    expect(Object.keys(sanitized).sort()).toEqual([
      'adsSensitivity',
      'announcerVolume',
      'hipSensitivity',
      'reticleColor',
      'scopeMultiplier',
    ]);
  });

  it('klämmer ändliga värden utanför intervallet till gränserna', () => {
    expect(
      sanitizeSettings({
        hipSensitivity: -5,
        adsSensitivity: 0,
        scopeMultiplier: 0.01,
        announcerVolume: 2,
        reticleColor: 'green',
      }),
    ).toEqual({
      hipSensitivity: 0.3,
      adsSensitivity: 0.2,
      scopeMultiplier: 0.5,
      announcerVolume: 1,
      reticleColor: 'green',
    });
    expect(
      sanitizeSettings({
        hipSensitivity: 99,
        adsSensitivity: 9,
        scopeMultiplier: 7,
        announcerVolume: -0.5,
        reticleColor: 'amber',
      }),
    ).toEqual({
      hipSensitivity: 2.5,
      adsSensitivity: 2.0,
      scopeMultiplier: 1.5,
      announcerVolume: 0,
      reticleColor: 'amber',
    });
    // Gränsvärdena själva är giltiga och bevaras – även 0 för röstvolymen.
    expect(
      sanitizeSettings({
        hipSensitivity: 0.3,
        adsSensitivity: 2.0,
        scopeMultiplier: 0.5,
        announcerVolume: 0,
      }),
    ).toMatchObject({
      hipSensitivity: 0.3,
      adsSensitivity: 2.0,
      scopeMultiplier: 0.5,
      announcerVolume: 0,
    });
    expect(sanitizeSettings({ announcerVolume: 1 }).announcerVolume).toBe(1);
  });

  it('bevarar announcerVolume 0 (Av) och ger 0.8 för äldre objekt utan fältet', () => {
    const off = sanitizeSettings({ announcerVolume: 0 });
    expect(off.announcerVolume).toBe(0);
    expect(off).toEqual({ ...DEFAULT_SETTINGS, announcerVolume: 0 });
    expect(formatSettingValue(off.announcerVolume)).toBe('Av');

    // Äldre sparad form: alla tidigare fält finns, men announcerVolume saknas.
    const legacy = sanitizeSettings({
      hipSensitivity: 1.25,
      adsSensitivity: 0.6,
      scopeMultiplier: 1.1,
      reticleColor: 'green',
    });
    expect(legacy.announcerVolume).toBe(0.8);
    expect(formatSettingValue(legacy.announcerVolume)).toBe('80 %');
    expect(legacy).toEqual({
      hipSensitivity: 1.25,
      adsSensitivity: 0.6,
      scopeMultiplier: 1.1,
      announcerVolume: 0.8,
      reticleColor: 'green',
    });
  });

  it('avvisar NaN, Infinity och icke-numeriska fältvärden – fält för fält', () => {
    const nonFinite = sanitizeSettings({
      hipSensitivity: Number.NaN,
      adsSensitivity: Infinity,
      scopeMultiplier: -Infinity,
      announcerVolume: Number.NaN,
      reticleColor: 'magenta',
    });
    expect(nonFinite).toEqual({ ...DEFAULT_SETTINGS, reticleColor: 'magenta' });

    const wrongTypes: unknown[] = ['1.2', null, true, {}, [], ['1'], () => 1, new Number(1.2)];
    for (const bad of wrongTypes) {
      expect(
        sanitizeSettings({
          hipSensitivity: bad,
          adsSensitivity: bad,
          scopeMultiplier: bad,
          announcerVolume: bad,
          reticleColor: 'green',
        }),
      ).toEqual({ ...DEFAULT_SETTINGS, reticleColor: 'green' });
    }

    // Röstvolymen har samma fallback: NaN, Infinity och fel typ → 0.8 (inte 0/Av).
    for (const bad of [Number.NaN, Infinity, -Infinity, '0', null, true, {}, [], () => 0.8]) {
      expect(sanitizeSettings({ announcerVolume: bad }).announcerVolume).toBe(0.8);
    }
  });

  it('avrundar ändliga värden säkert till hela procent', () => {
    const rounded = sanitizeSettings({
      hipSensitivity: 1.23456,
      adsSensitivity: 0.7200000000000001,
      scopeMultiplier: 1.4999,
      announcerVolume: 0.804,
    });
    expect(rounded.hipSensitivity).toBe(1.23);
    expect(rounded.adsSensitivity).toBe(0.72);
    expect(rounded.scopeMultiplier).toBe(1.5);
    expect(rounded.announcerVolume).toBe(0.8);
    expect(sanitizeSettings({ announcerVolume: 0.126 }).announcerVolume).toBe(0.13);
    expect(sanitizeSettings({ announcerVolume: 0.999 }).announcerVolume).toBe(1);
    expect(sanitizeSettings({ announcerVolume: 0.004 }).announcerVolume).toBe(0);
    expect(toPercent(0.72)).toBe(72);
    expect(toPercent(1)).toBe(100);
    expect(toPercent(2.5)).toBe(250);
    expect(toPercent(0.5)).toBe(50);
    // Avrundning får aldrig lämna intervallet.
    for (const key of NUMERIC_KEYS) {
      const bounds = SETTINGS_BOUNDS[key];
      for (const value of [-999, 0.001, 0.999, 2.4999, 9999]) {
        const result = sanitizeSettings({ [key]: value })[key] as unknown as number;
        expect(result).toBeGreaterThanOrEqual(bounds.min);
        expect(result).toBeLessThanOrEqual(bounds.max);
      }
    }
  });

  it('ogiltig riktmedelsfärg → classic och alla palett-id:n accepteras', () => {
    for (const id of RETICLE_COLOR_IDS) {
      expect(sanitizeSettings({ reticleColor: id }).reticleColor).toBe(id);
    }
    const invalid: unknown[] = ['purple', 'GREEN', '', ' green', 'green ', null, 5, {}, [], ['green']];
    for (const bad of invalid) {
      expect(sanitizeSettings({ reticleColor: bad }).reticleColor).toBe('classic');
    }
    expect(isReticleColorId('cyan')).toBe(true);
    expect(isReticleColorId('Cyan')).toBe(false);
    expect(isReticleColorId(undefined)).toBe(false);
  });

  it('exponerar en svensk palett med fem unika swatchfärger och tydlig mittprick', () => {
    expect(RETICLE_PALETTE.map((entry) => entry.id)).toEqual(RETICLE_COLOR_IDS);
    expect(RETICLE_COLOR_IDS).toEqual(['classic', 'green', 'amber', 'cyan', 'magenta']);
    expect(RETICLE_PALETTE.map((entry) => entry.label)).toEqual(['Klassisk', 'Grön', 'Bärnsten', 'Cyan', 'Magenta']);
    expect(new Set(RETICLE_PALETTE.map((entry) => entry.swatch)).size).toBe(5);
    for (const entry of RETICLE_PALETTE) {
      expect(entry.swatch).toMatch(/^#[0-9a-f]{6}$/i);
      expect(entry.tick).toMatch(/^#[0-9a-f]{6}$/i);
      expect(entry.dot).toMatch(/^#[0-9a-f]{6}$/i);
      expect(entry.dot).not.toBe(entry.tick);
      expect(entry.glow).toContain('rgba(');
      expect(entry.label.length).toBeGreaterThan(0);
    }
    expect(RETICLE_PALETTE.find((entry) => entry.id === 'classic')).toMatchObject({
      tick: '#fbf7ee',
      dot: '#ff5b24',
    });
  });

  it('kastar aldrig på objekt med kastande getters eller proxys', () => {
    const hostile: Record<string, unknown> = { hipSensitivity: 1.5, reticleColor: 'green' };
    Object.defineProperty(hostile, 'adsSensitivity', {
      enumerable: true,
      get() {
        throw new Error('boom');
      },
    });
    expect(sanitizeSettings(hostile)).toEqual({
      hipSensitivity: 1.5,
      adsSensitivity: 0.72,
      scopeMultiplier: 1,
      announcerVolume: 0.8,
      reticleColor: 'green',
    });
    const trapped = new Proxy(
      {},
      {
        get() {
          throw new Error('proxy');
        },
      },
    );
    expect(() => sanitizeSettings(trapped)).not.toThrow();
    expect(sanitizeSettings(trapped)).toEqual(DEFAULT_SETTINGS);

    // Även en kastande announcerVolume-getter ger standard 0.8.
    const hostileAnnouncer: Record<string, unknown> = { hipSensitivity: 1.5, reticleColor: 'green' };
    Object.defineProperty(hostileAnnouncer, 'announcerVolume', {
      enumerable: true,
      get() {
        throw new Error('boom');
      },
    });
    expect(sanitizeSettings(hostileAnnouncer).announcerVolume).toBe(0.8);
  });
});

describe('formatering, panel och patchning', () => {
  it('formaterar 0 som Av och övriga värden som hela procent', () => {
    expect(formatSettingValue(0)).toBe('Av');
    expect(formatSettingValue(-0)).toBe('Av');
    expect(formatSettingValue(0.8)).toBe('80 %');
    expect(formatSettingValue(0.05)).toBe('5 %');
    expect(formatSettingValue(0.72)).toBe('72 %');
    expect(formatSettingValue(1)).toBe('100 %');
  });

  it('har fyra reglage i tab-ordning: hip → ADS → scope → announcer', () => {
    expect(SETTING_SLIDERS.map(({ key, testId, valueTestId }) => [key, testId, valueTestId])).toEqual([
      ['hipSensitivity', 'setting-hip', 'setting-hip-value'],
      ['adsSensitivity', 'setting-ads', 'setting-ads-value'],
      ['scopeMultiplier', 'setting-scope', 'setting-scope-value'],
      ['announcerVolume', 'setting-announcer', 'setting-announcer-value'],
    ]);
    const announcer = SETTING_SLIDERS.find((slider) => slider.key === 'announcerVolume');
    expect(announcer?.label).toBe('Röst-/Announcer-volym');
    expect(announcer?.hint).toBe('Taktiska röst-callouts. 0 % = Av.');
    expect(SETTINGS_PANEL_META).toBe('Mus, ljud & riktmedel');
  });

  it('patchFor mappar varje reglage till rätt fält och bevarar 0', () => {
    for (const key of NUMERIC_KEYS) {
      expect(patchFor(key, 0.35)).toEqual({ [key]: 0.35 });
      expect(Object.keys(patchFor(key, 0.35))).toEqual([key]);
    }
    expect(patchFor('announcerVolume', 0)).toEqual({ announcerVolume: 0 });
    expect(patchFor('announcerVolume', 0.05)).toEqual({ announcerVolume: 0.05 });
  });
});
