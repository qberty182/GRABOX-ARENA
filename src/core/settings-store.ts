import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  sanitizeSettings,
  type GameSettings,
} from '../data/settings';

export { SETTINGS_STORAGE_KEY } from '../data/settings';

/** Minsta Web Storage-yta som butiken behöver – gör tester och privat läge enkla. */
export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type SettingsListener = (settings: Readonly<GameSettings>) => void;

function isStorage(value: unknown): value is SettingsStorage {
  if (typeof value !== 'object' || value === null) return false;
  try {
    const candidate = value as Partial<SettingsStorage>;
    return typeof candidate.getItem === 'function' && typeof candidate.setItem === 'function';
  } catch {
    // T.ex. en proxy/getter som kastar – behandla som ingen lagring.
    return false;
  }
}

/**
 * Standardlagring: `window.localStorage`, med `globalThis`-fallback för miljöer
 * utan window. Både själva uppslaget och anropen kan kasta (privat läge/blockerad
 * lagring) – därför fångas allt och vi faller tillbaka på minnesläge.
 */
function resolveDefaultStorage(): SettingsStorage | null {
  try {
    if (typeof window !== 'undefined') {
      const fromWindow: unknown = window.localStorage;
      if (isStorage(fromWindow)) return fromWindow;
    }
  } catch {
    return null;
  }
  try {
    const fromGlobal = (globalThis as { localStorage?: unknown }).localStorage;
    return isStorage(fromGlobal) ? fromGlobal : null;
  } catch {
    return null;
  }
}

function frozen(settings: GameSettings): Readonly<GameSettings> {
  return Object.freeze({ ...settings });
}

/**
 * Håller inställningarna i minnet och persisterar dem bäst vi kan.
 *
 * Kontrakt:
 * - Konstruktorn läser `grabox.settings.v1` via getItem → JSON.parse → sanitize.
 *   Korrupt JSON, saknad nyckel, blockerad lagring eller kastande getItem ger
 *   standardvärden – aldrig ett kastat fel.
 * - `update`/`reset` ändrar alltid minnet och notifierar, även om setItem kastar.
 * - `current` är ett stabilt fryst objekt för hot paths (input/sim).
 * - `snapshot()` ger en muterbar defensiv kopia.
 * - `persistent` = senaste läs-/skrivningen lyckades; `storageAvailable` = en
 *   lagring hittades och gick att läsa. UI visar en fallback-hint när något brister.
 */
export class SettingsStore {
  private readonly storage: SettingsStorage | null;
  private readonly listeners = new Set<SettingsListener>();
  private state: Readonly<GameSettings>;
  private storageAvailableFlag: boolean;
  private persistentFlag = false;

  constructor(storage?: Storage | SettingsStorage | null) {
    this.storage = storage === undefined ? resolveDefaultStorage() : isStorage(storage) ? storage : null;
    this.storageAvailableFlag = this.storage !== null;
    this.state = this.load();
  }

  /** Stabilt fryst objekt – ändras bara när inställningarna ändras. */
  get current(): Readonly<GameSettings> {
    return this.state;
  }

  /** True när senaste storage-läsningen/skrivningen lyckades. */
  get persistent(): boolean {
    return this.persistentFlag;
  }

  /** True när en fungerande lagring hittades och kunde läsas. */
  get storageAvailable(): boolean {
    return this.storageAvailableFlag;
  }

  /** Defensiv kopia: klienten kan mutera den utan att påverka butiken. */
  snapshot(): GameSettings {
    return { ...this.state };
  }

  /** Slår ihop patchen med nuvarande värden, sanerar, persisterar och notifierar. */
  update(patch: Partial<GameSettings>): Readonly<GameSettings> {
    let merged: unknown = this.state;
    try {
      if (typeof patch === 'object' && patch !== null) merged = { ...this.state, ...patch };
    } catch {
      merged = this.state;
    }
    this.state = frozen(sanitizeSettings(merged));
    this.persist();
    this.notify();
    return this.state;
  }

  /** Återställer standardvärdena (minnet + bästa möjliga persistens) och notifierar. */
  reset(): Readonly<GameSettings> {
    this.state = frozen(DEFAULT_SETTINGS);
    this.persist();
    this.notify();
    return this.state;
  }

  /** Prenumerera på uppdateringar/reset. Returnerar en idempotent avregistrering. */
  subscribe(listener: SettingsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private load(): Readonly<GameSettings> {
    const storage = this.storage;
    if (!storage) {
      this.persistentFlag = false;
      return frozen(DEFAULT_SETTINGS);
    }
    let raw: string | null;
    try {
      raw = storage.getItem(SETTINGS_STORAGE_KEY);
      this.persistentFlag = true;
    } catch {
      // Blockerad lagring (t.ex. SecurityError i privat läge): minnesläge.
      this.storageAvailableFlag = false;
      this.persistentFlag = false;
      return frozen(DEFAULT_SETTINGS);
    }
    if (typeof raw !== 'string' || raw.length === 0) return frozen(DEFAULT_SETTINGS);
    try {
      return frozen(sanitizeSettings(JSON.parse(raw)));
    } catch {
      // Korrupt JSON: lagringen fungerar, men innehållet är obrukbart → standard.
      return frozen(DEFAULT_SETTINGS);
    }
  }

  private persist(): void {
    const storage = this.storage;
    if (!storage) {
      this.storageAvailableFlag = false;
      this.persistentFlag = false;
      return;
    }
    try {
      storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.state));
      this.persistentFlag = true;
      this.storageAvailableFlag = true;
    } catch {
      // T.ex. quota/full disk eller blockerad skrivning: behåll minnet, sluta inte.
      this.persistentFlag = false;
    }
  }

  private notify(): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(this.state);
      } catch (error) {
        console.error('[settings] listener failed', error);
      }
    }
  }
}
