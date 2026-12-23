import { PLAYER } from './config';

/**
 * Spelarinställningar: mus-känslighet per sikte, röstvolym och riktmedelsfärg.
 * Ren data (inga DOM-/lagringsberoenden) så både UI, input och tester kan läsa den.
 */

export type ReticleColorId = 'classic' | 'green' | 'amber' | 'cyan' | 'magenta';

export interface GameSettings {
  /** Hipfire-faktor, 1.0 = nuvarande känsla. */
  hipSensitivity: number;
  /** ADS-faktor. Standard är PLAYER.adsLookScale (0.72) = nuvarande känsla. */
  adsSensitivity: number;
  /** Extra faktor för RX-7:s kikarsikte i ADS; 1.0 ändrar inget. */
  scopeMultiplier: number;
  /** Röst-/Announcer-volym 0..1. 0 är ett giltigt värde och betyder Av. */
  announcerVolume: number;
  reticleColor: ReticleColorId;
}

export type NumericSettingKey =
  | 'hipSensitivity'
  | 'adsSensitivity'
  | 'scopeMultiplier'
  | 'announcerVolume';

export interface SettingBounds {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly defaultValue: number;
}

export interface ReticlePalette {
  readonly id: ReticleColorId;
  /** Label shown for the colour option. */
  readonly label: string;
  /** Accentfärg till färgprovet i inställningspanelen. */
  readonly swatch: string;
  /** Ljus färg för streck, hårkors och mil-dot. */
  readonly tick: string;
  /** Accentfärg för mittprick och glöd. */
  readonly dot: string;
  /** Ljus nyans mitt i pricken. */
  readonly dotHi: string;
  /** Mörk nyans i prickens kant. */
  readonly dotDeep: string;
  /** Glöd kring mittpricken (rgba). */
  readonly glow: string;
  /** Svag, vidare glöd/halo kring mittpricken (rgba). */
  readonly glowSoft: string;
}

/** Versionerad nyckel för localStorage. Ändra versionssiffran vid brytande format. */
export const SETTINGS_STORAGE_KEY = 'grabox.settings.v1';

/** Slidernas och sanitizerns gränser. Värden är faktorer, procent = faktor × 100. */
export const SETTINGS_BOUNDS: Readonly<Record<NumericSettingKey, SettingBounds>> = {
  hipSensitivity: { min: 0.3, max: 2.5, step: 0.01, defaultValue: 1 },
  adsSensitivity: { min: 0.2, max: 2.0, step: 0.01, defaultValue: PLAYER.adsLookScale },
  scopeMultiplier: { min: 0.5, max: 1.5, step: 0.01, defaultValue: 1 },
  announcerVolume: { min: 0, max: 1, step: 0.05, defaultValue: 0.8 },
};

/** Reticle colours. Classic = the current off-white ticks + orange dot. */
export const RETICLE_PALETTE: readonly ReticlePalette[] = [
  {
    id: 'classic',
    label: 'Classic',
    swatch: '#ff5b24',
    tick: '#fbf7ee',
    dot: '#ff5b24',
    dotHi: '#ffc79f',
    dotDeep: '#e44f1a',
    glow: 'rgba(255, 91, 36, 0.55)',
    glowSoft: 'rgba(255, 91, 36, 0.14)',
  },
  {
    id: 'green',
    label: 'Green',
    swatch: '#39ff88',
    tick: '#9dffbe',
    dot: '#39ff88',
    dotHi: '#d2ffe2',
    dotDeep: '#18c95f',
    glow: 'rgba(57, 255, 136, 0.55)',
    glowSoft: 'rgba(57, 255, 136, 0.14)',
  },
  {
    id: 'amber',
    label: 'Amber',
    swatch: '#ffb52e',
    tick: '#ffe2a0',
    dot: '#ffb52e',
    dotHi: '#fff3cf',
    dotDeep: '#e08a0a',
    glow: 'rgba(255, 181, 46, 0.55)',
    glowSoft: 'rgba(255, 181, 46, 0.14)',
  },
  {
    id: 'cyan',
    label: 'Cyan',
    swatch: '#35e6ff',
    tick: '#b6f6ff',
    dot: '#35e6ff',
    dotHi: '#e0fcff',
    dotDeep: '#12b7d8',
    glow: 'rgba(53, 230, 255, 0.55)',
    glowSoft: 'rgba(53, 230, 255, 0.14)',
  },
  {
    id: 'magenta',
    label: 'Magenta',
    swatch: '#ff4fd8',
    tick: '#ffc2ec',
    dot: '#ff4fd8',
    dotHi: '#ffe4f7',
    dotDeep: '#d421b1',
    glow: 'rgba(255, 79, 216, 0.55)',
    glowSoft: 'rgba(255, 79, 216, 0.14)',
  },
];

export const RETICLE_COLOR_IDS: readonly ReticleColorId[] = RETICLE_PALETTE.map(({ id }) => id);

/** Standardvärden = nuvarande känsla (hip 1.0, ADS 0.72, scope 1.0, röst 0.8, klassisk färg). */
export const DEFAULT_SETTINGS: Readonly<GameSettings> = Object.freeze({
  hipSensitivity: SETTINGS_BOUNDS.hipSensitivity.defaultValue,
  adsSensitivity: SETTINGS_BOUNDS.adsSensitivity.defaultValue,
  scopeMultiplier: SETTINGS_BOUNDS.scopeMultiplier.defaultValue,
  announcerVolume: SETTINGS_BOUNDS.announcerVolume.defaultValue,
  reticleColor: 'classic' as const,
});

/** Antal decimaler som musfaktorerna bevarar (1 % upplösning). */
const SENSITIVITY_PRECISION = 100;

export function isReticleColorId(value: unknown): value is ReticleColorId {
  return typeof value === 'string' && RETICLE_COLOR_IDS.includes(value as ReticleColorId);
}

/** Slider- och visningsvärde i hela procent: 1.0 → 100, 0.72 → 72. */
export function toPercent(value: number): number {
  return Math.round(value * 100);
}

/**
 * Visningstext för ett reglagevärde: 0 → "Off", annars hela procent.
 * Gäller alla reglage; bara röstvolymen har 0 i sitt intervall.
 */
export function formatSettingValue(value: number): string {
  return value === 0 ? 'Off' : `${toPercent(value)}%`;
}

function readField(raw: object, key: string): unknown {
  try {
    return (raw as Record<string, unknown>)[key];
  } catch {
    // T.ex. en Proxy/getter som kastar – behandla fältet som saknat.
    return undefined;
  }
}

function sanitizeNumber(value: unknown, bounds: SettingBounds): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return bounds.defaultValue;
  const clamped = Math.min(bounds.max, Math.max(bounds.min, value));
  const rounded = Math.round(clamped * SENSITIVITY_PRECISION) / SENSITIVITY_PRECISION;
  // Avruning kan i teorin hamna utanför en mycket snäv gräns; håll oss innanför.
  return Math.min(bounds.max, Math.max(bounds.min, rounded));
}

/**
 * Gör vilken okänd indata som helst till en komplett, giltig inställning.
 * Null, arrayer, fel typer, saknade/extra fält och korrupta värden kastar aldrig:
 * ogiltiga eller icke-finita tal → standard, ändliga tal utanför intervallet kläms,
 * 0 är ett giltigt värde (röstvolym Off), okänd riktmedelsfärg → 'classic'.
 */
export function sanitizeSettings(raw: unknown): GameSettings {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ...DEFAULT_SETTINGS };
  }
  const reticle = readField(raw, 'reticleColor');
  return {
    hipSensitivity: sanitizeNumber(readField(raw, 'hipSensitivity'), SETTINGS_BOUNDS.hipSensitivity),
    adsSensitivity: sanitizeNumber(readField(raw, 'adsSensitivity'), SETTINGS_BOUNDS.adsSensitivity),
    scopeMultiplier: sanitizeNumber(readField(raw, 'scopeMultiplier'), SETTINGS_BOUNDS.scopeMultiplier),
    announcerVolume: sanitizeNumber(readField(raw, 'announcerVolume'), SETTINGS_BOUNDS.announcerVolume),
    reticleColor: isReticleColorId(reticle) ? reticle : 'classic',
  };
}
