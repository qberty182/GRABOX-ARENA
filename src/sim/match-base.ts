import { events } from '../core/events';
import { MATCH_RULES, PLAYER_ID, BOT_ROSTER, type MatchRules } from '../data/match';
import type { MapDefinition, MapSpawn } from '../data/types';
import { WEAPONS, type WeaponDef } from '../data/weapons';
import { BotController, type BotContext } from './bot';
import { buildSolids, type SolidAabb } from './collision';
import type { BotRecord } from './match-types';
import { buildBotTargets } from './match-targets';
import {
  buildNavigation,
  pickBotRespawn,
  pickInitialBotSpawns,
  pickPlayerRespawn,
} from './match-respawns';
import {
  buildDebug,
  buildHud,
  buildRenderFrame,
  computeStandings,
  type MatchView,
} from './match-view';
import type { NavGraph, NavPoint } from './nav';
import type { DebugSnapshot, HudSnapshot, PlayerInputFrame, RenderFrame } from './types';
import { PlayerController } from './player';
import { WeaponSystem, type ShotIntent } from './weapon-system';

export interface MatchMap extends MapDefinition {
  spawns?: readonly MapSpawn[];
  waypoints?: readonly NavPoint[];
}

/**
 * Matchkärnan: livscykel, timer, rörelse, botuppdatering, respawns och
 * snapshots. Stridsmomentet (hitscan/skada/kill) ligger i MatchController
 * som ärver denna klass. Ren simulering – allt utåt går via events/snapshots.
 */
export abstract class MatchBase {
  readonly rules: MatchRules;

  protected readonly rng: () => number;
  protected readonly solids: readonly SolidAabb[];
  protected readonly nav: NavGraph;
  protected readonly spawns: readonly MapSpawn[];
  protected readonly player: PlayerController;
  protected readonly weapons: WeaponSystem;
  protected readonly botRecords: BotRecord[] = [];

  protected clock = 0;
  protected ended = false;
  protected playerAlive = true;
  protected playerHealth: number;
  protected playerKills = 0;
  protected playerDeaths = 0;
  protected playerRespawnTimer = 0;
  protected playerProtected = 0;
  protected lastDamageAt = -999;
  protected hurt = 0;
  protected hudTimer = 0;
  protected hudDirty = true;

  protected constructor(
    map: MatchMap,
    rules: MatchRules = MATCH_RULES,
    rng: () => number = Math.random,
  ) {
    this.rules = { ...rules };
    this.rng = rng;
    this.playerHealth = rules.maxHealth;
    this.solids = buildSolids(map.boxes);
    this.spawns = map.spawns && map.spawns.length > 0 ? map.spawns : [map.spawn];
    this.nav = buildNavigation(this.spawns, map.waypoints);
    this.player = new PlayerController({ spawn: this.spawns[0]!, boxes: map.boxes });
    this.weapons = new WeaponSystem(this.rng, (intent) => this.firePlayerShot(intent));
    const profiles = BOT_ROSTER.slice(0, Math.max(0, Math.min(rules.botCount, BOT_ROSTER.length)));
    for (const profile of profiles) {
      const bot = new BotController(profile, WEAPONS[profile.weaponId], this.nav, this.solids, this.rng);
      this.botRecords.push({ bot, profile, kills: 0, deaths: 0 });
    }
    this.beginMatch(false);
  }

  /** Spelarens skott; MatchController gör hitscan och skada. */
  protected abstract firePlayerShot(intent: ShotIntent): void;

  /** Botens skott; MatchController gör hitscan, tracer-händelse och skada. */
  protected abstract fireBotShot(
    bot: BotController,
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    weapon: WeaponDef,
  ): void;

  /** Startar (eller startar om) en match och annonserar det till UI/ljud. */
  start(): void {
    this.beginMatch(true);
  }

  get isEnded(): boolean {
    return this.ended;
  }

  get timeRemaining(): number {
    return Math.max(0, this.rules.durationSeconds - this.clock);
  }

  // --- Matchlivscykel --------------------------------------------------------

  private beginMatch(announce: boolean): void {
    this.clock = 0;
    this.ended = false;
    this.playerAlive = true;
    this.playerHealth = this.rules.maxHealth;
    this.playerKills = 0;
    this.playerDeaths = 0;
    this.playerRespawnTimer = 0;
    this.playerProtected = 1.2;
    this.lastDamageAt = -999;
    this.hurt = 0;
    this.hudTimer = 0;
    this.hudDirty = true;
    this.weapons.reset();
    this.player.teleport(this.spawns[0]!);

    const st = this.player.getState();
    const initialSpawns = pickInitialBotSpawns(
      this.spawns, this.solids, this.botRecords.length, st.position, st.yaw, this.rng,
    );
    this.botRecords.forEach((record, index) => {
      record.kills = 0;
      record.deaths = 0;
      record.bot.spawnAt(initialSpawns[index]!);
    });
    if (announce) {
      events.emit('match:started', {
        killLimit: this.rules.killLimit,
        durationSeconds: this.rules.durationSeconds,
      });
    }
    this.emitHud();
  }

  /** Huvudtick från FixedStepEngine (120 Hz). */
  update(dt: number, frame: PlayerInputFrame): void {
    if (this.ended || !Number.isFinite(dt) || dt <= 0) return;
    this.clock += dt;
    this.hurt = Math.max(0, this.hurt - dt * 1.5);
    this.playerProtected = Math.max(0, this.playerProtected - dt);

    if (!this.playerAlive) {
      this.playerRespawnTimer = Math.max(0, this.playerRespawnTimer - dt);
      if (this.playerRespawnTimer <= 0) this.respawnPlayer();
    }

    const def = this.weapons.active;
    const playerFrame: PlayerInputFrame = this.playerAlive
      ? {
          ...frame,
          sprint: frame.sprint === true && frame.shoot !== true && frame.ads !== true && frame.crouch !== true,
          ads: frame.ads === true,
          sprintBoost: def.sprintBoost,
        }
      : {
          forward: 0, strafe: 0, jump: false, sprint: false, lookX: 0, lookY: 0,
          shoot: false, ads: false, crouch: false, reload: false, slot: null, cycle: 0,
        };
    this.player.update(dt, playerFrame);
    const state = this.player.getState();
    const stance = this.player.getStance();

    if (this.playerAlive) {
      this.weapons.update(dt, playerFrame, {
        alive: true,
        sprinting: state.sprinting,
        crouching: stance.crouching,
        speed: state.speed,
      });
      if (
        this.playerHealth < this.rules.maxHealth &&
        this.clock - this.lastDamageAt >= this.rules.regenDelay
      ) {
        this.playerHealth = Math.min(
          this.rules.maxHealth,
          this.playerHealth + this.rules.regenRate * dt,
        );
        this.hudDirty = true;
      }
    }

    // Botarna uppdateras sekventiellt; varje bot ser en färsk målbild.
    for (const record of this.botRecords) {
      const ctx: BotContext = {
        targets: buildBotTargets(
          this.playerAlive,
          this.rules.playerName,
          this.player.getState(),
          this.player.getStance(),
          this.botRecords,
        ),
        fire: (bot, origin, dir, weapon) => this.fireBotShot(bot, origin, dir, weapon),
      };
      record.bot.update(dt, ctx);
    }
    for (const record of this.botRecords) {
      if (!record.bot.alive && record.bot.respawnTimer <= 0) this.respawnBot(record);
    }

    if (!this.ended && this.clock >= this.rules.durationSeconds) this.endMatch('time');

    this.hudTimer -= dt;
    if (this.hudDirty || this.hudTimer <= 0) {
      this.emitHud();
      this.hudTimer = 0.05;
      this.hudDirty = false;
    }
  }

  protected endMatch(reason: 'score' | 'time'): void {
    if (this.ended) return;
    this.ended = true;
    this.playerProtected = 0;
    const standings = computeStandings(this.snapshotView());
    const winner = standings[0];
    const playerRank = Math.max(1, standings.findIndex((row) => row.isPlayer) + 1);
    this.hudDirty = true;
    events.emit('match:ended', {
      winnerId: winner?.id ?? PLAYER_ID,
      winnerName: winner?.name ?? this.rules.playerName,
      playerWon: winner?.id === PLAYER_ID,
      playerRank,
      playerKills: this.playerKills,
      playerDeaths: this.playerDeaths,
      reason,
      killLimit: this.rules.killLimit,
      durationSeconds: this.rules.durationSeconds,
      standings,
    });
    this.emitHud();
  }

  // --- Respawn & säkra spawns -------------------------------------------------

  private respawnPlayer(): void {
    const spawn = pickPlayerRespawn(this.spawns, this.solids, this.botRecords, this.rng);
    this.player.teleport(spawn);
    this.playerHealth = this.rules.maxHealth;
    this.playerAlive = true;
    this.playerRespawnTimer = 0;
    this.playerProtected = 1.5;
    this.lastDamageAt = -999;
    this.hurt = 0;
    this.weapons.refill();
    this.hudDirty = true;
    events.emit('player:respawned', {
      x: spawn.position[0], y: spawn.position[1], z: spawn.position[2], protectedFor: 1.5,
    });
  }

  private respawnBot(record: BotRecord): void {
    const st = this.player.getState();
    const stance = this.player.getStance();
    const spawn = pickBotRespawn(
      this.spawns, this.solids, this.botRecords, record,
      { alive: this.playerAlive, x: st.position.x, y: st.position.y, z: st.position.z, yaw: st.yaw, eyeHeight: stance.eyeHeight },
      this.rng,
    );
    record.bot.spawnAt(spawn);
    this.hudDirty = true;
  }

  // --- Datasnapshots ----------------------------------------------------------

  protected snapshotView(): MatchView {
    return {
      rules: this.rules,
      player: this.player,
      weapons: this.weapons,
      playerAlive: this.playerAlive,
      playerHealth: this.playerHealth,
      playerKills: this.playerKills,
      playerDeaths: this.playerDeaths,
      playerRespawnTimer: this.playerRespawnTimer,
      hurt: this.hurt,
      bots: this.botRecords,
      ended: this.ended,
      clock: this.clock,
    };
  }

  protected emitHud(): void {
    events.emit('hud:update', buildHud(this.snapshotView()));
  }

  /** Publik ögonblicksbild för tester och diagnostik. */
  getHudState(): HudSnapshot {
    return buildHud(this.snapshotView());
  }

  /** Renderarens bildrutedata. Simuleringen äger alla positioner. */
  getRenderFrame(): RenderFrame {
    return buildRenderFrame(this.snapshotView());
  }

  /** Skrivskyddad diagnostik för browser-QA. Avslöjar inga interna referenser. */
  getDebugState(): DebugSnapshot {
    return buildDebug(this.snapshotView());
  }
}
