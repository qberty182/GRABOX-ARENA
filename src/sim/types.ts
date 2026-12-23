import type { MapBox, MapSpawn } from '../data/types';
import type { WeaponId } from '../data/weapons';

/** The only data that crosses from the browser into the simulation. */
export interface PlayerInputFrame {
  /** -1 (back) .. 1 (forward). */
  forward: number;
  /** -1 (left) .. 1 (right). */
  strafe: number;
  /** True only on the first tick of a jump press. */
  jump: boolean;
  sprint: boolean;
  /** Mouse movement accumulated since the previous simulation tick, in pixels. */
  lookX: number;
  lookY: number;
  /**
   * Färdigräknad musfaktor för det här ticket (hip/ADS/scope från inställningarna).
   * PlayerController använder den i stället för legacy-faktorn
   * `ads ? PLAYER.adsLookScale : 1`. Saknas/felaktigt värde → äldre beteende.
   */
  lookScale?: number;
  /** Held left mouse button (fire). Optional so movement tests stay minimal. */
  shoot?: boolean;
  /** Held right mouse button (ADS). */
  ads?: boolean;
  /** Held C / Ctrl (crouch). */
  crouch?: boolean;
  /** Edge-triggered manual reload (R). */
  reload?: boolean;
  /** Edge-triggered direct weapon slot (0–2), or null. */
  slot?: number | null;
  /** Edge-triggered scroll-wheel cycle (-1 / +1), or 0. */
  cycle?: -1 | 0 | 1;
  /** Vapenberoende sprintfaktor (SMG snabbare). */
  sprintBoost?: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PlayerInit {
  spawn: MapSpawn;
  boxes: readonly MapBox[];
}

export interface PlayerState {
  /** Feet position in meters. */
  position: Vec3;
  velocity: Vec3;
  yaw: number;
  pitch: number;
  grounded: boolean;
  sprinting: boolean;
  /** Current horizontal speed in m/s. */
  speed: number;
}

/** Rörelse/sikt som renderaren behöver men som inte ändrar det stabila PlayerState-kontraktet. */
export interface PlayerStance {
  crouching: boolean;
  /** 0..1 mjuk övergång för kamerans ögonhöjd. */
  crouchAmount: number;
  eyeHeight: number;
}

export type BotMode = 'patrol' | 'engage' | 'strafe' | 'cover' | 'dead';

/** Det renderaren ritar för en bot. Simuleringen äger positionen. */
export interface BotRenderState {
  id: string;
  name: string;
  accent: number;
  position: Vec3;
  yaw: number;
  pitch: number;
  health: number;
  maxHealth: number;
  alive: boolean;
  speed: number;
  mode: BotMode;
}

/** Allt som en bildruta behöver. Ingen Three.js-typ förekommer här. */
export interface RenderFrame {
  player: PlayerState;
  stance: PlayerStance;
  playerAlive: boolean;
  weaponId: WeaponId;
  ads: number;
  sprint: number;
  reload: number;
  bots: readonly BotRenderState[];
}

export interface ScoreRow {
  id: string;
  name: string;
  isPlayer: boolean;
  kills: number;
  deaths: number;
  score: number;
  alive: boolean;
  accent: number | null;
}

export interface WeaponSlotInfo {
  id: WeaponId;
  slot: number;
  name: string;
  shortName: string;
  active: boolean;
}

export type MatchEndReason = 'score' | 'time';

/** Pull-snapshot som UI får via `hud:update` (ca 20 Hz + vid viktiga ändringar). */
export interface HudSnapshot {
  health: number;
  maxHealth: number;
  alive: boolean;
  respawnIn: number;
  /** 0..1, bleknar efter senaste skadan. */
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
  playerRank: number;
  standings: readonly ScoreRow[];
  /** Crosshair-gap i pixlar, härlett ur aktuell spridning. */
  spreadPx: number;
}

/** Detaljerad, skrivskyddad diagnostik för browser-QA (`window.__GRABOX__`). */
export interface DebugSnapshot {
  ended: boolean;
  elapsed: number;
  timeRemaining: number;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    health: number;
    alive: boolean;
    grounded: boolean;
    crouching: boolean;
    sprinting: boolean;
    ads: boolean;
    adsProgress: number;
    reloading: boolean;
    weaponId: WeaponId;
    ammoMag: number;
    ammoReserve: number;
    respawnIn: number;
  };
  bots: readonly {
    id: string;
    name: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    health: number;
    alive: boolean;
    mode: BotMode;
  }[];
  killLimit: number;
  durationSeconds: number;
  playerKills: number;
  playerDeaths: number;
  leaderId: string;
  totalKills: number;
}
