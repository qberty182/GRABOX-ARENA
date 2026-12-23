import type { BotProfile } from '../data/match';
import type { MapSpawn } from '../data/types';
import type { WeaponDef } from '../data/weapons';
import type { SolidAabb } from './collision';
import { clamp } from './motion-math';
import { BotMover } from './bot-movement';
import { aimPoint, chooseBotTarget, dist2d, shotDirection } from './bot-targeting';
import type { NavGraph } from './nav';
import { angleDelta, hasLineOfSight } from './raycast';
import type { BotMode, BotRenderState, Vec3 } from './types';

/** Lättviktsvy av en möjlig måltavla som boten får se. */
export interface BotTarget {
  id: string;
  name: string;
  isPlayer: boolean;
  position: Vec3;
  velocity: Vec3;
  height: number;
  halfWidth: number;
}

export interface BotContext {
  targets: readonly BotTarget[];
  /** MatchController skickar iväg botens skott och räknar eventuell träff. */
  fire: (bot: BotController, origin: Vec3, dir: Vec3, weapon: WeaponDef) => void;
}

const TURN_RATE = 7.2;
const PATROL_SPEED = 2.8;
const ENGAGE_SPEED = 3.15;
const COVER_SPEED = 3.7;

/**
 * En bot i Deathmatch. Ren simulering: rörelsen delegeras till BotMover;
 * här finns målval, line-of-sight, siktning, salvor, skydd och respawn.
 */
export class BotController {
  readonly id: string;
  readonly name: string;
  readonly accent: number;
  readonly weapon: WeaponDef;

  yaw = 0;
  pitch = 0;
  health = 100;
  maxHealth = 100;
  alive = false;
  mode: BotMode = 'dead';
  respawnTimer = 0;

  private readonly mover: BotMover;
  private readonly nav: NavGraph;
  private readonly solids: readonly SolidAabb[];
  private readonly rng: () => number;
  private readonly phase: number;

  private time = 0;
  private targetId: string | null = null;
  private targetVisible = false;
  private retargetTimer = 0;
  private losTimer = 0;
  private reaction = 0.5;
  private shotTimer = 0.6;
  private burstLeft = 0;
  private mag: number;
  private reloadTimer = 0;
  private aimYaw = 0;
  private aimPitch = 0;

  constructor(profile: BotProfile, weapon: WeaponDef, nav: NavGraph, solids: readonly SolidAabb[], rng: () => number) {
    this.id = profile.id;
    this.name = profile.name;
    this.accent = profile.accent;
    this.weapon = weapon;
    this.nav = nav;
    this.solids = solids;
    this.rng = rng;
    this.phase = rng() * Math.PI * 2;
    this.mag = weapon.magazineSize;
    this.mover = new BotMover(nav, solids, rng);
  }

  /** Fötternas position (ägs av BotMover). */
  get position(): Vec3 {
    return this.mover.position;
  }

  /** Placera boten på en säker spawn med full hälsa och nytt patrulluppdrag. */
  spawnAt(spawn: MapSpawn): void {
    const [x, y, z] = spawn.position;
    this.mover.resetAt(x, y, z);
    this.yaw = spawn.yaw;
    this.pitch = 0;
    this.health = this.maxHealth;
    this.alive = true;
    this.mode = 'patrol';
    this.respawnTimer = 0;
    this.time = 0;
    this.targetId = null;
    this.targetVisible = false;
    this.retargetTimer = 1.1 + this.rng() * 2.2;
    this.losTimer = 0;
    this.reaction = 0.45 + this.rng() * 0.5;
    this.shotTimer = 0.5 + this.rng() * 0.7;
    this.burstLeft = 0;
    this.mag = this.weapon.magazineSize;
    this.reloadTimer = 0;
  }

  die(respawnDelay: number): void {
    this.alive = false;
    this.mode = 'dead';
    this.respawnTimer = Math.max(0, respawnDelay);
    this.targetId = null;
    this.targetVisible = false;
    this.mover.stop();
    this.mover.displaySpeed = 0;
    this.aimPitch = 0;
    this.pitch = 0;
  }

  /** MatchController kallar när boten tar skada så den kan slå tillbaka. */
  noteDamaged(attackerId: string): void {
    if (!this.alive || attackerId === this.id || this.targetId === attackerId) return;
    this.targetId = attackerId;
    this.targetVisible = false;
    this.losTimer = 0;
    this.reaction = 0.16 + this.rng() * 0.22;
    this.retargetTimer = Math.max(this.retargetTimer, 2.4 + this.rng() * 2.2);
    if (this.mode !== 'cover') this.mover.cancelPlan();
  }

  renderState(): BotRenderState {
    return {
      id: this.id,
      name: this.name,
      accent: this.accent,
      position: { x: this.position.x, y: this.position.y, z: this.position.z },
      yaw: this.yaw,
      pitch: this.pitch,
      health: Math.max(0, this.health),
      maxHealth: this.maxHealth,
      alive: this.alive,
      speed: this.mover.displaySpeed,
      mode: this.mode,
    };
  }

  update(dt: number, ctx: BotContext): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    if (!this.alive) {
      this.respawnTimer = Math.max(0, this.respawnTimer - dt);
      return;
    }
    this.time += dt;
    this.losTimer -= dt;
    this.mover.advanceTimer -= dt;
    this.retargetTimer -= dt;
    this.shotTimer -= dt;
    this.reaction = Math.max(0, this.reaction - dt);

    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      if (this.reloadTimer === 0) this.mag = this.weapon.magazineSize;
    }

    const beforeX = this.position.x;
    const beforeZ = this.position.z;
    let target = this.targetId ? ctx.targets.find((t) => t.id === this.targetId) ?? null : null;
    if (!target || this.retargetTimer <= 0) {
      this.pickTarget(ctx);
      target = this.targetId ? ctx.targets.find((t) => t.id === this.targetId) ?? null : null;
    }

    if (target) {
      this.lastSeenUpdate(target);
      if (this.mode === 'cover' && this.time >= this.mover.coverUntil) {
        this.mode = 'patrol';
        this.mover.cancelPlan();
      }
      if (
        this.mode !== 'cover' && this.health < 46 && this.mover.canSeekCover(this.time) &&
        this.targetVisible && this.mover.seekCover(aimPoint(target), this.time)
      ) {
        this.mode = 'cover';
      }
      this.moveAndAim(dt, target);
      this.tryShoot(target, ctx);
    } else {
      this.targetVisible = false;
      if (this.mode === 'cover' && this.time >= this.mover.coverUntil) {
        this.mode = 'patrol';
        this.mover.cancelPlan();
      }
      this.mode = 'patrol';
      if (this.mover.pathIndex >= this.mover.path.length) this.mover.choosePatrolGoal();
      this.mover.followPath(dt, PATROL_SPEED);
      this.faceMovement(dt);
    }

    this.mover.updateDisplaySpeed(dt, beforeX, beforeZ);
  }

  // --- Målval och synlighet -------------------------------------------------

  private pickTarget(ctx: BotContext): void {
    const previous = this.targetId;
    const choice = chooseBotTarget(this.eye(), this.position, this.solids, ctx.targets, previous, this.id, this.rng);
    this.retargetTimer = 2.4 + this.rng() * 2.8;
    this.targetId = choice.id;
    this.targetVisible = choice.visible;
    if (choice.changed && choice.id !== null) {
      this.reaction = 0.28 + this.rng() * 0.45;
      this.losTimer = 0.1;
      if (this.mode !== 'cover') this.mover.cancelPlan();
    }
  }

  private lastSeenUpdate(target: BotTarget): void {
    if (this.losTimer > 0) return;
    this.losTimer = 0.12;
    this.targetVisible = hasLineOfSight(this.eye(), aimPoint(target), this.solids);
  }

  private eye(): Vec3 {
    return { x: this.position.x, y: this.position.y + 1.52, z: this.position.z };
  }

  // --- Rörelse + siktning ----------------------------------------------------

  private moveAndAim(dt: number, target: BotTarget): void {
    if (this.mode === 'cover') {
      this.mover.followPath(dt, COVER_SPEED);
      this.aimAt(target, dt);
      return;
    }
    const targetNode = this.nav.nearest(target.position.x, target.position.z);
    if (!this.targetVisible) {
      this.mover.strafing = false;
      this.mode = 'patrol';
      if (this.mover.pathIndex >= this.mover.path.length) {
        if (this.mover.goalNode === targetNode || dist2d(this.position, target.position) < 7) {
          this.mover.choosePatrolGoal();
        } else {
          this.mover.setPathToNode(targetNode);
        }
      }
      this.mover.followPath(dt, PATROL_SPEED);
      this.faceMovement(dt);
      return;
    }

    const targetDistance = dist2d(this.position, target.position);
    if (this.mover.strafing) {
      if (targetDistance > 27) {
        this.mover.strafing = false;
        this.mover.setPathToNode(targetNode);
        this.mover.advanceTimer = 0.85;
        this.mover.followPath(dt, ENGAGE_SPEED);
        this.mode = 'engage';
      } else {
        this.mover.strafe(dt, target.position.x, target.position.z);
        this.mode = 'strafe';
      }
    } else if (this.mover.pathIndex >= this.mover.path.length) {
      if (targetDistance > 15) {
        if (this.mover.goalNode !== targetNode) this.mover.setPathToNode(targetNode);
        this.mover.advanceTimer = 0.85;
        this.mover.followPath(dt, ENGAGE_SPEED);
        this.mode = 'engage';
      } else {
        this.mover.startStrafe();
        this.mover.strafe(dt, target.position.x, target.position.z);
        this.mode = 'strafe';
      }
    } else {
      if (this.mover.advanceTimer <= 0) {
        if (this.mover.goalNode !== targetNode) this.mover.setPathToNode(targetNode);
        this.mover.advanceTimer = 0.85;
      }
      this.mover.followPath(dt, ENGAGE_SPEED);
      this.mode = 'engage';
    }
    this.aimAt(target, dt);
  }

  // --- Siktning och skytte ---------------------------------------------------

  private aimAt(target: BotTarget, dt: number): void {
    const aim = aimPoint(target);
    const dx = aim.x - this.position.x;
    const dz = aim.z - this.position.z;
    const dy = aim.y - (this.position.y + 1.52);
    this.aimYaw = Math.atan2(-dx, -dz) + Math.sin(this.time * 1.35 + this.phase) * 0.016;
    this.aimPitch = Math.atan2(dy, Math.hypot(dx, dz)) + Math.sin(this.time * 0.9 + this.phase) * 0.01;
    this.yaw += clamp(angleDelta(this.yaw, this.aimYaw), -TURN_RATE * dt, TURN_RATE * dt);
    this.pitch = clamp(this.pitch + clamp(this.aimPitch - this.pitch, -5.4 * dt, 5.4 * dt), -1.15, 1.15);
  }

  private faceMovement(dt: number): void {
    if (Math.hypot(this.mover.moveDir.x, this.mover.moveDir.z) < 0.01) return;
    const desired = Math.atan2(-this.mover.moveDir.x, -this.mover.moveDir.z);
    this.yaw += clamp(angleDelta(this.yaw, desired), -6.2 * dt, 6.2 * dt);
    this.pitch += clamp(0 - this.pitch, -4 * dt, 4 * dt);
  }

  private tryShoot(target: BotTarget, ctx: BotContext): void {
    if (!this.targetVisible || this.reloadTimer > 0 || this.reaction > 0 || this.shotTimer > 0) return;
    if (Math.abs(angleDelta(this.yaw, this.aimYaw)) > 0.1 || Math.abs(this.pitch - this.aimPitch) > 0.1) return;
    const distance = dist2d(this.position, target.position);
    if (distance > this.weapon.maxRange || this.mag <= 0) return;
    if (this.burstLeft <= 0) {
      this.burstLeft = this.weapon.botBurstMin +
        Math.floor(this.rng() * (this.weapon.botBurstMax - this.weapon.botBurstMin + 1));
    }
    const targetSpeed = Math.hypot(target.velocity.x, target.velocity.z);
    const dir = shotDirection(this.yaw, this.pitch, distance, targetSpeed, this.weapon.scope, this.rng);
    ctx.fire(this, this.eye(), dir, this.weapon);
    this.mag -= 1;
    this.burstLeft -= 1;
    if (this.mag <= 0) {
      this.reloadTimer = this.weapon.reloadTime * 0.92;
      this.burstLeft = 0;
      this.shotTimer = this.reloadTimer + 0.1;
    } else if (this.burstLeft <= 0) {
      this.shotTimer = this.weapon.botBurstPauseMin +
        this.rng() * (this.weapon.botBurstPauseMax - this.weapon.botBurstPauseMin);
    } else {
      this.shotTimer = 60 / this.weapon.fireRate;
    }
  }
}
