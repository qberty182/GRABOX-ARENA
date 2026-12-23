import type { WeaponId } from '../data/weapons';
import type { HudSnapshot, ScoreRow, WeaponSlotInfo } from './types';

/** Intern resultatrad innan den sorterats och gjorts om till UI-data. */
export interface StandingEntry {
  id: string;
  name: string;
  isPlayer: boolean;
  accent: number | null;
  kills: number;
  deaths: number;
  alive: boolean;
  order: number;
}

/**
 * Deathmatch-ranking: flest kills först, därefter färst dödsfall. Vid exakt
 * lika ställning går spelaren före botarna så en delad förstaplats känns rättvis.
 */
export function sortStandings(entries: readonly StandingEntry[]): ScoreRow[] {
  return [...entries]
    .sort(
      (a, b) =>
        b.kills - a.kills ||
        a.deaths - b.deaths ||
        Number(b.isPlayer) - Number(a.isPlayer) ||
        a.order - b.order,
    )
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      isPlayer: entry.isPlayer,
      kills: entry.kills,
      deaths: entry.deaths,
      score: entry.kills,
      alive: entry.alive,
      accent: entry.accent,
    }));
}

export interface HudInput {
  health: number;
  maxHealth: number;
  alive: boolean;
  respawnIn: number;
  hurt: number;
  weaponId: WeaponId;
  weaponName: string;
  weaponRole: string;
  weaponMode: string;
  ammoMag: number;
  ammoReserve: number;
  magazineSize: number;
  reloading: boolean;
  reloadProgress: number;
  slots: readonly WeaponSlotInfo[];
  ads: boolean;
  adsProgress: number;
  scope: boolean;
  sprinting: boolean;
  crouching: boolean;
  timeRemaining: number;
  durationSeconds: number;
  killLimit: number;
  playerKills: number;
  playerDeaths: number;
  spreadPx: number;
  standings: readonly ScoreRow[];
}

export function makeHudSnapshot(input: HudInput): HudSnapshot {
  const playerRow = input.standings.find((row) => row.isPlayer);
  const rank = Math.max(1, input.standings.findIndex((row) => row.isPlayer) + 1);
  return {
    health: Math.max(0, Math.min(input.maxHealth, Math.round(input.health))),
    maxHealth: input.maxHealth,
    alive: input.alive,
    respawnIn: Math.max(0, input.respawnIn),
    hurt: Math.max(0, Math.min(1, input.hurt)),
    weaponId: input.weaponId,
    weaponName: input.weaponName,
    weaponRole: input.weaponRole,
    weaponMode: input.weaponMode,
    ammoMag: Math.max(0, Math.round(input.ammoMag)),
    ammoReserve: Math.max(0, Math.round(input.ammoReserve)),
    magazineSize: input.magazineSize,
    reloading: input.reloading,
    reloadProgress: Math.max(0, Math.min(1, input.reloadProgress)),
    slots: input.slots,
    ads: input.ads,
    adsProgress: Math.max(0, Math.min(1, input.adsProgress)),
    scope: input.scope,
    sprinting: input.sprinting,
    crouching: input.crouching,
    timeRemaining: Math.max(0, input.timeRemaining),
    durationSeconds: input.durationSeconds,
    killLimit: input.killLimit,
    playerKills: input.playerKills,
    playerDeaths: input.playerDeaths,
    playerRank: playerRow ? rank : 1,
    standings: input.standings,
    spreadPx: input.spreadPx,
  };
}
