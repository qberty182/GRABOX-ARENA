/**
 * GRÅBOX — announcer line table and manifest mapping.
 *
 * Pure data: nine English tactical callouts, their default file, priority,
 * cooldown group and queue TTL. Nothing here touches the DOM or WebAudio, so
 * the table can be imported by tests, tooling and the Announcer alike.
 *
 * The voice assets live in `public/audio/voice/` and are discovered through
 * `manifest.json` (`{ version: 1, files: [...] }`). Only files the manifest
 * lists are ever fetched; an unknown or unlisted entry simply means the line
 * falls back to the radio squelch (or silence). For each line the first
 * listed file wins in the order mp3 → wav → ogg.
 */

export const ANNOUNCER_MANIFEST = 'audio/voice/manifest.json';
/** Public directory (relative to `public/`) that holds the voice clips. */
export const ANNOUNCER_VOICE_DIR = 'audio/voice/';

export const ANNOUNCER_LINE_IDS = [
  'match-start',
  'lead-taken',
  'lead-lost',
  'killstreak-3',
  'killstreak-5',
  'final-60',
  'low-ammo',
  'victory',
  'defeat',
] as const;

export type AnnouncerLineId = (typeof ANNOUNCER_LINE_IDS)[number];

export interface AnnouncerLineDef {
  /** Stable id used by triggers, debug() and `request()`. */
  readonly id: AnnouncerLineId;
  /** Default clip name relative to `audio/voice/`; the manifest may override the extension. */
  readonly file: string;
  /** English callout text (QA + docs; all nine files are English). */
  readonly text: string;
  /** Higher wins. 100 = critical (match start / end). */
  readonly priority: number;
  /** Minimum time between starts inside the same cooldown group (0 = none). */
  readonly cooldownMs: number;
  /** Shared cooldown key; omitted = the line id itself. */
  readonly cooldownGroup?: string;
  /** How long a queued request stays valid before it is dropped. */
  readonly ttlMs: number;
}

/**
 * The single source of truth for the announcer cue sheet.
 *
 * TTLs (ms): match-start 1500, lead 4500, streak 2500, final-60 4000,
 * low-ammo 5000, victory/defeat 6000. Cooldowns: `lead` group 12000,
 * `low-ammo` 30000; everything else 0 (match start/end happen once anyway and
 * streaks are gated by the streak counters).
 */
export const ANNOUNCER_LINES: Readonly<Record<AnnouncerLineId, AnnouncerLineDef>> = {
  'match-start': {
    id: 'match-start',
    file: 'match-start.mp3',
    text: 'Team Deathmatch. Weapons free.',
    priority: 100,
    cooldownMs: 0,
    ttlMs: 1500,
  },
  'lead-taken': {
    id: 'lead-taken',
    file: 'lead-taken.mp3',
    text: 'Taking the lead.',
    priority: 65,
    cooldownMs: 12000,
    cooldownGroup: 'lead',
    ttlMs: 4500,
  },
  'lead-lost': {
    id: 'lead-lost',
    file: 'lead-lost.mp3',
    text: 'Enemy in the lead.',
    priority: 65,
    cooldownMs: 12000,
    cooldownGroup: 'lead',
    ttlMs: 4500,
  },
  'killstreak-3': {
    id: 'killstreak-3',
    file: 'killstreak-3.mp3',
    text: 'Three in a row. Keep it up.',
    priority: 55,
    cooldownMs: 0,
    ttlMs: 2500,
  },
  'killstreak-5': {
    id: 'killstreak-5',
    file: 'killstreak-5.mp3',
    text: 'Five in a row. Unstoppable.',
    priority: 80,
    cooldownMs: 0,
    ttlMs: 2500,
  },
  'final-60': {
    id: 'final-60',
    file: 'final-60.mp3',
    text: 'Sixty seconds left.',
    priority: 75,
    cooldownMs: 0,
    ttlMs: 4000,
  },
  'low-ammo': {
    id: 'low-ammo',
    file: 'low-ammo.mp3',
    text: 'Low ammo. Reload.',
    priority: 25,
    cooldownMs: 30000,
    ttlMs: 5000,
  },
  victory: {
    id: 'victory',
    file: 'victory.mp3',
    text: 'Victory.',
    priority: 100,
    cooldownMs: 0,
    ttlMs: 6000,
  },
  defeat: {
    id: 'defeat',
    file: 'defeat.mp3',
    text: 'Defeat.',
    priority: 100,
    cooldownMs: 0,
    ttlMs: 6000,
  },
};

const LINE_ID_SET: ReadonlySet<string> = new Set(ANNOUNCER_LINE_IDS);
const EXTENSION_ORDER = ['mp3', 'wav', 'ogg'] as const;

export function isAnnouncerLineId(value: unknown): value is AnnouncerLineId {
  return typeof value === 'string' && LINE_ID_SET.has(value);
}

/**
 * Reduce a manifest entry such as `audio/voice/match-start.mp3`, `./match-start.mp3`
 * or `/audio/voice//match-start.mp3?x=1` to its base file name. Returns null for
 * anything that is not a usable file name.
 */
export function normalizeVoiceFileName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const withoutQuery = value.trim().split(/[?#]/, 1)[0] ?? '';
  const base = withoutQuery.split(/[\\/]/).pop() ?? '';
  const name = base.trim();
  if (!name || name === '.' || name === '..') return null;
  return name;
}

/**
 * Map a manifest `files` value to line ids. Only `<id>.(mp3|wav|ogg)` entries
 * are kept (mp3 has priority); every other listed file is ignored and never
 * fetched. The returned value is the normalised file name to request under
 * `audio/voice/`.
 */
export function mapManifestFiles(files: unknown): ReadonlyMap<AnnouncerLineId, string> {
  const names: string[] = [];
  if (Array.isArray(files)) {
    for (const raw of files) {
      const name = normalizeVoiceFileName(raw);
      if (name) names.push(name);
    }
  }
  const byLine = new Map<AnnouncerLineId, string>();
  for (const id of ANNOUNCER_LINE_IDS) {
    for (const ext of EXTENSION_ORDER) {
      const wanted = `${id}.${ext}`;
      const hit = names.find((name) => name.toLowerCase() === wanted);
      if (hit) {
        byLine.set(id, hit);
        break;
      }
    }
  }
  return byLine;
}
