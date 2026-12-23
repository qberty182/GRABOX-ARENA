import { afterEach, describe, expect, it, vi } from 'vitest';
import { SettingsStore, type SettingsStorage } from '../src/core/settings-store';
import { PLAYER } from '../src/data/config';
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  formatSettingValue,
  type GameSettings,
} from '../src/data/settings';

/** SettingsStore: säker inläsning/persistens, fallback och prenumerationer. */

class MemoryStorage implements SettingsStorage {
  readonly data = new Map<string, string>();
  reads = 0;
  writes = 0;
  failReads = false;
  failWrites = false;

  getItem(key: string): string | null {
    this.reads += 1;
    if (this.failReads) throw new Error('SecurityError: storage blocked');
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.writes += 1;
    if (this.failWrites) throw new Error('QuotaExceededError: storage full');
    this.data.set(key, value);
  }

  stored(): unknown {
    const raw = this.data.get(SETTINGS_STORAGE_KEY);
    return raw === undefined ? undefined : JSON.parse(raw);
  }
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('SettingsStore – säker persistens', () => {
  it('kör i minnesläge med standardvärden när ingen lagring finns (Node)', () => {
    const store = new SettingsStore();
    expect(store.current).toEqual(DEFAULT_SETTINGS);
    expect(store.snapshot()).toEqual(DEFAULT_SETTINGS);
    expect(store.persistent).toBe(false);
    expect(store.storageAvailable).toBe(false);

    const seen: GameSettings[] = [];
    const unsubscribe = store.subscribe((settings) => seen.push({ ...settings }));
    store.update({ hipSensitivity: 1.5, reticleColor: 'green' });
    expect(store.current).toMatchObject({ hipSensitivity: 1.5, reticleColor: 'green' });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toEqual(store.current);
    unsubscribe();
  });

  it('läser giltig JSON från den versionerade nyckeln och sanerar saknade fält', () => {
    const storage = new MemoryStorage();
    storage.data.set(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ hipSensitivity: 1.4, reticleColor: 'cyan' }),
    );
    const store = new SettingsStore(storage);
    expect(store.current).toEqual({
      hipSensitivity: 1.4,
      adsSensitivity: PLAYER.adsLookScale,
      scopeMultiplier: 1,
      announcerVolume: 0.8,
      reticleColor: 'cyan',
    });
    expect(store.persistent).toBe(true);
    expect(store.storageAvailable).toBe(true);
    expect(storage.reads).toBe(1);
  });

  it('läser äldre sparad JSON utan announcerVolume som 0.8 – samma nyckel, ingen version bump', () => {
    const storage = new MemoryStorage();
    storage.data.set(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        hipSensitivity: 1.3,
        adsSensitivity: 0.55,
        scopeMultiplier: 1.1,
        reticleColor: 'amber',
      }),
    );
    const store = new SettingsStore(storage);
    expect(store.current).toEqual({
      hipSensitivity: 1.3,
      adsSensitivity: 0.55,
      scopeMultiplier: 1.1,
      announcerVolume: 0.8,
      reticleColor: 'amber',
    });
    expect(formatSettingValue(store.current.announcerVolume)).toBe('80%');
    expect([...storage.data.keys()]).toEqual([SETTINGS_STORAGE_KEY]);
  });

  it('sanerar trasiga värden som redan ligger i lagringen', () => {
    const storage = new MemoryStorage();
    storage.data.set(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        hipSensitivity: 999,
        adsSensitivity: 'snabb',
        scopeMultiplier: null,
        announcerVolume: 'tyst',
        reticleColor: 'neon',
      }),
    );
    const store = new SettingsStore(storage);
    expect(store.current).toEqual({
      hipSensitivity: 2.5, // 999 kläms till övre gränsen
      adsSensitivity: PLAYER.adsLookScale, // "snabb" är inte ett tal → standard
      scopeMultiplier: 1, // null → standard
      announcerVolume: 0.8, // "tyst" är inte ett tal → standard
      reticleColor: 'classic', // okänd färg → classic
    });
    expect(store.persistent).toBe(true);
  });

  it('klämmer announcerVolume vid inläsning och bevarar 0 (Off)', () => {
    const cases: readonly (readonly [number, number])[] = [
      [7, 1],
      [-2, 0],
      [0, 0],
      [0.05, 0.05],
      [0.8, 0.8],
      [0.804, 0.8],
    ];
    for (const [stored, expected] of cases) {
      const storage = new MemoryStorage();
      storage.data.set(SETTINGS_STORAGE_KEY, JSON.stringify({ announcerVolume: stored }));
      const store = new SettingsStore(storage);
      expect(store.current.announcerVolume).toBe(expected);
    }
  });

  it('faller tillbaka på standardvärden för korrupt JSON och fel form utan att kasta', () => {
    for (const raw of ['{inte json', 'null', '[]', '"text"', '42', '{"hipSensitivity": NaN}', '']) {
      const storage = new MemoryStorage();
      storage.data.set(SETTINGS_STORAGE_KEY, raw);
      const store = new SettingsStore(storage);
      expect(store.current).toEqual(DEFAULT_SETTINGS);
      expect(store.persistent).toBe(true);
      expect(store.storageAvailable).toBe(true);
    }
  });

  it('överlever att getItem kastar (privat läge/blockerad lagring) och fortsätter i minnet', () => {
    const storage = new MemoryStorage();
    storage.failReads = true;
    storage.failWrites = true;
    const store = new SettingsStore(storage);
    expect(store.current).toEqual(DEFAULT_SETTINGS);
    expect(store.persistent).toBe(false);
    expect(store.storageAvailable).toBe(false);

    const seen: GameSettings[] = [];
    const unsubscribe = store.subscribe((settings) => seen.push({ ...settings }));
    expect(() => store.update({ hipSensitivity: 1.5, reticleColor: 'green' })).not.toThrow();
    expect(store.current).toMatchObject({ hipSensitivity: 1.5, reticleColor: 'green' });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ hipSensitivity: 1.5, reticleColor: 'green' });
    expect(store.persistent).toBe(false);
    expect(storage.data.has(SETTINGS_STORAGE_KEY)).toBe(false);
    unsubscribe();
  });

  it('behåller minnet och notifierar när setItem kastar – och persisterar igen när det går', () => {
    const storage = new MemoryStorage();
    const store = new SettingsStore(storage);
    const seen: Readonly<GameSettings>[] = [];
    store.subscribe((settings) => seen.push(settings));

    storage.failWrites = true;
    expect(() =>
      store.update({ hipSensitivity: 1.6, reticleColor: 'magenta', announcerVolume: 0 }),
    ).not.toThrow();
    expect(store.current).toMatchObject({
      hipSensitivity: 1.6,
      reticleColor: 'magenta',
      announcerVolume: 0,
    });
    expect(store.snapshot()).toEqual(store.current);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toBe(store.current);
    expect(store.persistent).toBe(false);
    expect(store.storageAvailable).toBe(true);
    expect(storage.data.has(SETTINGS_STORAGE_KEY)).toBe(false);

    storage.failWrites = false;
    store.update({ scopeMultiplier: 1.25 });
    expect(store.persistent).toBe(true);
    expect(storage.stored()).toMatchObject({
      hipSensitivity: 1.6,
      reticleColor: 'magenta',
      scopeMultiplier: 1.25,
      announcerVolume: 0,
    });
    expect(seen).toHaveLength(2);
  });

  it('gör en fullständig tur-och-retur via lagringen', () => {
    const storage = new MemoryStorage();
    const first = new SettingsStore(storage);
    first.update({
      hipSensitivity: 1.3,
      adsSensitivity: 0.45,
      scopeMultiplier: 1.2,
      announcerVolume: 0.6,
      reticleColor: 'green',
    });
    expect(storage.stored()).toEqual(first.snapshot());
    expect([...storage.data.keys()]).toEqual([SETTINGS_STORAGE_KEY]);

    const second = new SettingsStore(storage);
    expect(second.current).toEqual(first.snapshot());
    expect(second.current.announcerVolume).toBe(0.6);
    expect(second.persistent).toBe(true);

    // En partiell uppdatering bevarar övriga värden och persisterar hela objektet.
    first.update({ adsSensitivity: 0.36 });
    expect(storage.stored()).toEqual({
      hipSensitivity: 1.3,
      adsSensitivity: 0.36,
      scopeMultiplier: 1.2,
      announcerVolume: 0.6,
      reticleColor: 'green',
    });
    expect(new SettingsStore(storage).current.adsSensitivity).toBe(0.36);
    expect(new SettingsStore(storage).current.announcerVolume).toBe(0.6);
  });

  it('persisterar announcerVolume: 0 (Off) och läser tillbaka exakt 0 – ingen falsy-fallback', () => {
    const storage = new MemoryStorage();
    const store = new SettingsStore(storage);
    store.update({ announcerVolume: 0.45 });
    store.update({ announcerVolume: 0 });
    expect(store.current.announcerVolume).toBe(0);
    expect(storage.stored()).toMatchObject({ announcerVolume: 0 });
    expect(formatSettingValue(store.current.announcerVolume)).toBe('Off');

    const reloaded = new SettingsStore(storage);
    expect(reloaded.current.announcerVolume).toBe(0);
    expect(formatSettingValue(reloaded.current.announcerVolume)).toBe('Off');

    // En partiell uppdatering av ett annat fält bevarar Off.
    reloaded.update({ hipSensitivity: 1.2 });
    expect(reloaded.current.hipSensitivity).toBe(1.2);
    expect(reloaded.current.announcerVolume).toBe(0);
    expect(storage.stored()).toMatchObject({ hipSensitivity: 1.2, announcerVolume: 0 });

    // Standard är 0.8 och reset tar tillbaka dit.
    expect(DEFAULT_SETTINGS.announcerVolume).toBe(0.8);
    reloaded.reset();
    expect(reloaded.current.announcerVolume).toBe(0.8);
    expect(formatSettingValue(reloaded.current.announcerVolume)).toBe('80%');
    expect(storage.stored()).toMatchObject({ announcerVolume: 0.8 });
    expect([...storage.data.keys()]).toEqual([SETTINGS_STORAGE_KEY]);
  });

  it('reset återställer minne, lagring och prenumeranter – även om skrivningen kastar', () => {
    const storage = new MemoryStorage();
    const store = new SettingsStore(storage);
    store.update({
      hipSensitivity: 1.9,
      adsSensitivity: 0.35,
      scopeMultiplier: 1.4,
      announcerVolume: 0.25,
      reticleColor: 'amber',
    });
    expect(store.current.announcerVolume).toBe(0.25);

    const seen: GameSettings[] = [];
    const unsubscribe = store.subscribe((settings) => seen.push({ ...settings }));
    store.reset();
    expect(store.current).toEqual(DEFAULT_SETTINGS);
    expect(store.current.announcerVolume).toBe(0.8);
    expect(seen).toEqual([DEFAULT_SETTINGS]);
    expect(storage.stored()).toEqual(DEFAULT_SETTINGS);
    expect(new SettingsStore(storage).current).toEqual(DEFAULT_SETTINGS);
    expect(storage.stored()).toMatchObject({ announcerVolume: 0.8 });

    storage.failWrites = true;
    store.update({ hipSensitivity: 1.5, announcerVolume: 0 });
    expect(() => store.reset()).not.toThrow();
    expect(store.current).toEqual(DEFAULT_SETTINGS);
    expect(store.current.announcerVolume).toBe(0.8);
    expect(store.persistent).toBe(false);
    expect(seen.at(-1)).toEqual(DEFAULT_SETTINGS);
    unsubscribe();
  });

  it('slog ihop partiella patchar, sanerar dem och bevarar övriga fält', () => {
    const store = new SettingsStore(null);
    store.update({ hipSensitivity: 1.4, reticleColor: 'cyan' });
    store.update({ adsSensitivity: 0.33 });
    expect(store.current).toMatchObject({
      hipSensitivity: 1.4,
      adsSensitivity: 0.33,
      reticleColor: 'cyan',
      announcerVolume: 0.8,
    });

    const corrupt: Partial<GameSettings> = {
      hipSensitivity: 99,
      reticleColor: 'neon' as unknown as GameSettings['reticleColor'],
    };
    store.update(corrupt);
    expect(store.current.hipSensitivity).toBe(2.5);
    expect(store.current.reticleColor).toBe('classic');

    store.update({ adsSensitivity: Number.NaN });
    expect(store.current.adsSensitivity).toBe(PLAYER.adsLookScale);
    expect(store.current.hipSensitivity).toBe(2.5);

    // Announcer-volymen kläms, faller tillbaka på 0.8 och bevarar 0 (Off).
    store.update({ announcerVolume: 9 });
    expect(store.current.announcerVolume).toBe(1);
    store.update({ announcerVolume: -3 });
    expect(store.current.announcerVolume).toBe(0);
    store.update({ announcerVolume: Number.NaN });
    expect(store.current.announcerVolume).toBe(0.8);
    store.update({ announcerVolume: 0 });
    expect(store.current.announcerVolume).toBe(0);
    expect(store.current.adsSensitivity).toBe(PLAYER.adsLookScale);
    expect(store.current.reticleColor).toBe('classic');
  });

  it('snapshot är en defensiv kopia och current är ett stabilt fryst objekt', () => {
    const store = new SettingsStore(null);
    const before = store.current;
    expect(Object.isFrozen(before)).toBe(true);
    expect(store.current).toBe(before);

    const copy = store.snapshot();
    copy.hipSensitivity = 2.2;
    copy.reticleColor = 'magenta';
    expect(store.current.hipSensitivity).toBe(1);
    expect(store.current.reticleColor).toBe('classic');

    store.update({ hipSensitivity: 1.2 });
    expect(store.current).not.toBe(before);
    expect(Object.isFrozen(store.current)).toBe(true);
    expect(before.hipSensitivity).toBe(1);
    expect(store.current.hipSensitivity).toBe(1.2);
  });

  it('unsubscribe stoppar leveranser och en kastande lyssnare stör inte de andra', () => {
    const store = new SettingsStore(null);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const a: number[] = [];
    const b: number[] = [];
    const offA = store.subscribe((settings) => a.push(settings.hipSensitivity));
    store.subscribe(() => {
      throw new Error('listener boom');
    });
    store.subscribe((settings) => b.push(settings.hipSensitivity));

    store.update({ hipSensitivity: 1.1 });
    expect(a).toEqual([1.1]);
    expect(b).toEqual([1.1]);
    expect(consoleError).toHaveBeenCalledTimes(1);

    offA();
    offA(); // idempotent
    store.update({ hipSensitivity: 1.2 });
    expect(a).toEqual([1.1]);
    expect(b).toEqual([1.1, 1.2]);
    expect(consoleError).toHaveBeenCalledTimes(2);
  });

  it('respekterar ett kastande window.localStorage som standardlagring', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('SecurityError: localStorage blocked');
      },
    });
    const store = new SettingsStore();
    expect(store.current).toEqual(DEFAULT_SETTINGS);
    expect(store.storageAvailable).toBe(false);
    expect(store.persistent).toBe(false);
  });

  it('hittar globalThis.localStorage när window saknas (Node med injicerad lagring)', () => {
    const storage = new MemoryStorage();
    vi.stubGlobal('localStorage', storage);
    const store = new SettingsStore();
    expect(store.storageAvailable).toBe(true);
    expect(store.persistent).toBe(true);
    store.update({ hipSensitivity: 1.2, reticleColor: 'green', announcerVolume: 0 });
    expect(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY) ?? '{}')).toMatchObject({
      hipSensitivity: 1.2,
      reticleColor: 'green',
      announcerVolume: 0,
    });
  });
});
