import type { SurfaceKind } from '../data/types';
import type { WeaponId } from '../data/weapons';
import type {
  HudSnapshot,
  MatchEndReason,
  ScoreRow,
} from '../sim/types';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'ended';

export interface Vec3Event {
  x: number;
  y: number;
  z: number;
}

/**
 * Det kompletta kontraktet mellan input, simulering, presentation, ljud och UI.
 * `void`-händelser bär ingen payload. Alla fält är rena data (inga DOM-/Three-objekt).
 */
export interface GameEventMap {
  // --- Flöde & input ---------------------------------------------------------
  'ui:start-requested': void;
  'ui:restart-requested': void;
  'ui:menu-requested': void;
  'input:lock-changed': { locked: boolean };
  'input:lock-error': { message: string };
  'input:scoreboard-changed': { visible: boolean };
  'game:phase': { phase: GamePhase };
  'game:lock-error': { message: string };
  'fps:update': { fps: number };

  // --- Rörelse ---------------------------------------------------------------
  'player:jump': Vec3Event;
  'player:land': Vec3Event & { impact: number };
  'player:step': Vec3Event & { surface: SurfaceKind };
  'player:damaged': {
    health: number;
    maxHealth: number;
    damage: number;
    fromX: number;
    fromY: number;
    fromZ: number;
  };
  'player:died': { respawnIn: number; byName: string };
  'player:respawned': { x: number; y: number; z: number; protectedFor: number };

  // --- Vapen -----------------------------------------------------------------
  'weapon:fired': {
    weaponId: WeaponId;
    /**
     * 0 = hipfire, 1 = full ADS at the moment of the shot. Pure scalar data so
     * the audio layer can blend a subtle presence/EQ difference without the
     * simulation knowing anything about Web Audio.
     */
    adsProgress: number;
    ammoMag: number;
    magazineSize: number;
    viewKick: number;
    recoilPitch: number;
    recoilYaw: number;
  };
  'weapon:empty': { weaponId: WeaponId };
  'weapon:reload-start': { weaponId: WeaponId; duration: number };
  'weapon:reload-end': { weaponId: WeaponId; ammoMag: number };
  'weapon:switched': { weaponId: WeaponId; slot: number };
  'bot:fired': {
    botId: string;
    weaponId: WeaponId;
    from: Vec3Event;
    to: Vec3Event;
    distance: number;
    hitPlayer: boolean;
  };

  // --- Strid -----------------------------------------------------------------
  'combat:hit': {
    attackerId: string;
    victimId: string;
    victimName: string;
    damage: number;
    headshot: boolean;
    killed: boolean;
    health: number;
  };
  'combat:kill': {
    killerId: string;
    killerName: string;
    victimId: string;
    victimName: string;
    weaponId: WeaponId;
    weaponName: string;
    headshot: boolean;
    playerKill: boolean;
    playerDied: boolean;
  };
  'combat:impact': {
    x: number;
    y: number;
    z: number;
    surface: SurfaceKind | null;
    byPlayer: boolean;
  };

  // --- Match -----------------------------------------------------------------
  'match:started': { killLimit: number; durationSeconds: number };
  'match:ended': {
    winnerId: string;
    winnerName: string;
    playerWon: boolean;
    playerRank: number;
    playerKills: number;
    playerDeaths: number;
    reason: MatchEndReason;
    killLimit: number;
    durationSeconds: number;
    standings: readonly ScoreRow[];
  };
  'hud:update': HudSnapshot;
}

type Listener = (payload: unknown) => void;

/** Small typed event bus. Listeners are isolated so one failure cannot stop the loop. */
export class EventBus<Events extends object> {
  private readonly listeners = new Map<keyof Events, Set<Listener>>();

  on<K extends keyof Events>(type: K, handler: (payload: Events[K]) => void): () => void {
    let bucket = this.listeners.get(type);
    if (!bucket) {
      bucket = new Set<Listener>();
      this.listeners.set(type, bucket);
    }
    const listener = handler as Listener;
    bucket.add(listener);
    return () => {
      bucket?.delete(listener);
    };
  }

  emit<K extends keyof Events>(
    type: K,
    ...args: Events[K] extends void ? [] : [payload: Events[K]]
  ): void {
    const bucket = this.listeners.get(type);
    if (!bucket) return;
    for (const listener of [...bucket]) {
      try {
        (listener as (...listenerArgs: unknown[]) => void)(...args);
      } catch (error) {
        console.error(`[events] listener for "${String(type)}" failed`, error);
      }
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

/** Shared bus used by the running game. Tests may create isolated buses. */
export const events = new EventBus<GameEventMap>();
