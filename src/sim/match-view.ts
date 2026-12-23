import type { MatchRules } from '../data/match';
import type { PlayerController } from './player';
import type { WeaponSystem } from './weapon-system';
import type { BotRecord } from './match-types';
import { makeHudSnapshot, sortStandings, type StandingEntry } from './hud-state';
import type {
  DebugSnapshot,
  HudSnapshot,
  RenderFrame,
  ScoreRow,
} from './types';

/** Allt en ögonblicksbild behöver; MatchController skickar en färsk vy. */
export interface MatchView {
  rules: MatchRules;
  player: PlayerController;
  weapons: WeaponSystem;
  playerAlive: boolean;
  playerHealth: number;
  playerKills: number;
  playerDeaths: number;
  playerRespawnTimer: number;
  hurt: number;
  bots: readonly BotRecord[];
  ended: boolean;
  clock: number;
}

export function computeStandings(view: MatchView): ScoreRow[] {
  const entries: StandingEntry[] = [
    {
      id: 'player', name: view.rules.playerName, isPlayer: true, accent: null,
      kills: view.playerKills, deaths: view.playerDeaths, alive: view.playerAlive, order: 0,
    },
    ...view.bots.map((record, index) => ({
      id: record.bot.id, name: record.bot.name, isPlayer: false, accent: record.bot.accent,
      kills: record.kills, deaths: record.deaths, alive: record.bot.alive, order: index + 1,
    })),
  ];
  return sortStandings(entries);
}

export function buildHud(view: MatchView): HudSnapshot {
  const def = view.weapons.active;
  const state = view.player.getState();
  const stance = view.player.getStance();
  return makeHudSnapshot({
    health: view.playerAlive ? view.playerHealth : 0,
    maxHealth: view.rules.maxHealth,
    alive: view.playerAlive,
    respawnIn: view.playerAlive ? 0 : view.playerRespawnTimer,
    hurt: view.hurt,
    weaponId: def.id,
    weaponName: def.name,
    weaponRole: def.role,
    weaponMode: def.fireModeLabel,
    ammoMag: view.weapons.ammoMag,
    ammoReserve: view.weapons.ammoReserve,
    magazineSize: def.magazineSize,
    reloading: view.weapons.reloading,
    reloadProgress: view.weapons.reloadProgress,
    slots: view.weapons.slots,
    ads: view.weapons.adsActive,
    adsProgress: view.weapons.adsProgress,
    scope: def.scope,
    sprinting: state.sprinting,
    crouching: stance.crouching,
    timeRemaining: Math.max(0, view.rules.durationSeconds - view.clock),
    durationSeconds: view.rules.durationSeconds,
    killLimit: view.rules.killLimit,
    playerKills: view.playerKills,
    playerDeaths: view.playerDeaths,
    spreadPx: view.weapons.reticleSpread,
    standings: computeStandings(view),
  });
}

export function buildRenderFrame(view: MatchView): RenderFrame {
  return {
    player: view.player.getState(),
    stance: view.player.getStance(),
    playerAlive: view.playerAlive,
    weaponId: view.weapons.active.id,
    ads: view.weapons.adsProgress,
    sprint: view.weapons.sprintAmount,
    reload: view.weapons.reloading ? view.weapons.reloadProgress : -1,
    bots: view.bots.map((record) => record.bot.renderState()),
  };
}

export function buildDebug(view: MatchView): DebugSnapshot {
  const state = view.player.getState();
  const stance = view.player.getStance();
  const standings = computeStandings(view);
  return {
    ended: view.ended,
    elapsed: Math.min(view.clock, view.rules.durationSeconds),
    timeRemaining: Math.max(0, view.rules.durationSeconds - view.clock),
    player: {
      x: state.position.x, y: state.position.y, z: state.position.z,
      yaw: state.yaw, pitch: state.pitch,
      health: view.playerAlive ? Math.round(view.playerHealth) : 0,
      alive: view.playerAlive,
      grounded: state.grounded,
      crouching: stance.crouching,
      sprinting: state.sprinting,
      ads: view.weapons.adsActive,
      adsProgress: view.weapons.adsProgress,
      reloading: view.weapons.reloading,
      weaponId: view.weapons.active.id,
      ammoMag: view.weapons.ammoMag,
      ammoReserve: view.weapons.ammoReserve,
      respawnIn: view.playerAlive ? 0 : view.playerRespawnTimer,
    },
    bots: view.bots.map((record) => ({
      id: record.bot.id, name: record.bot.name,
      x: record.bot.position.x, y: record.bot.position.y, z: record.bot.position.z,
      yaw: record.bot.yaw, health: Math.max(0, Math.round(record.bot.health)),
      alive: record.bot.alive, mode: record.bot.mode,
    })),
    killLimit: view.rules.killLimit,
    durationSeconds: view.rules.durationSeconds,
    playerKills: view.playerKills,
    playerDeaths: view.playerDeaths,
    leaderId: standings[0]?.id ?? 'player',
    totalKills: view.playerKills + view.bots.reduce((sum, record) => sum + record.kills, 0),
  };
}
