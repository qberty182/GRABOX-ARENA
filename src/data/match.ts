import type { WeaponId } from './weapons';

/** Regler och identiteter för Deathmatch (Free-for-All). Rena data. */

export interface MatchRules {
  killLimit: number;
  durationSeconds: number;
  botCount: number;
  respawnDelay: number;
  botRespawnDelay: number;
  playerName: string;
  maxHealth: number;
  regenDelay: number;
  regenRate: number;
  botDamageScale: number;
  botVsBotScale: number;
}

export const MATCH_RULES: MatchRules = {
  killLimit: 25,
  durationSeconds: 600,
  botCount: 6,
  respawnDelay: 2.2,
  botRespawnDelay: 3.6,
  playerName: 'DU',
  maxHealth: 100,
  regenDelay: 3.0,
  regenRate: 28,
  botDamageScale: 0.42,
  botVsBotScale: 0.72,
};

export interface BotProfile {
  id: string;
  name: string;
  /** Presentationsfärg som hexvärde; används av både renderare och HUD. */
  accent: number;
  weaponId: WeaponId;
}

export const BOT_ROSTER: readonly BotProfile[] = [
  { id: 'bot-korpen', name: 'KORPEN', accent: 0xff5a2a, weaponId: 'carbine' },
  { id: 'bot-blixten', name: 'BLIXTEN', accent: 0x4fd6ff, weaponId: 'smg' },
  { id: 'bot-skuggan', name: 'SKUGGAN', accent: 0xb77cff, weaponId: 'marksman' },
  { id: 'bot-vargen', name: 'VARGEN', accent: 0xffcf3f, weaponId: 'carbine' },
  { id: 'bot-raven', name: 'RÄVEN', accent: 0xff7d9c, weaponId: 'smg' },
  { id: 'bot-orren', name: 'ORREN', accent: 0x8cf06a, weaponId: 'carbine' },
];

export const PLAYER_ID = 'player';

/**
 * Läser valfria QA-överstyrningar ur URL:en, t.ex. `?kills=3&time=90&bots=4`.
 * Standardvärdena (25 kills / 10:00 / 6 bots) används alltid utan parametrar.
 */
export function resolveMatchRules(search: string, base: MatchRules = MATCH_RULES): MatchRules {
  const params = new URLSearchParams(search);
  const read = (key: string, lo: number, hi: number): number | null => {
    const raw = params.get(key);
    if (raw === null || raw.trim() === '') return null;
    const value = Number(raw);
    if (!Number.isFinite(value)) return null;
    return Math.max(lo, Math.min(hi, Math.round(value)));
  };
  const killLimit = read('kills', 1, 100);
  const durationSeconds = read('time', 10, 3600);
  const botCount = read('bots', 1, BOT_ROSTER.length);
  return {
    ...base,
    killLimit: killLimit ?? base.killLimit,
    durationSeconds: durationSeconds ?? base.durationSeconds,
    botCount: botCount ?? base.botCount,
  };
}

export function ruleSummary(rules: MatchRules): string {
  const minutes = Math.floor(rules.durationSeconds / 60);
  const seconds = rules.durationSeconds % 60;
  return `Först till ${rules.killLimit} kills · ${minutes}:${String(seconds).padStart(2, '0')}`;
}
