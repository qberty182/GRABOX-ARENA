import type { SolidAabb } from './collision';
import { moveAlongAxis } from './collision';
import type { NavGraph } from './nav';
import { hasLineOfSight } from './raycast';
import type { Vec3 } from './types';

const BOT_DIMS = { radius: 0.36, height: 1.76 } as const;

/**
 * Botens rörelseorgan: waypoint-följning, sidledsstrafning och skyddssökning.
 * Hålls separat från stridslogiken så båda delarna är lätta att läsa och testa.
 */
export class BotMover {
  readonly position: Vec3 = { x: 0, y: 0, z: 0 };
  strafing = false;
  path: number[] = [];
  pathIndex = 0;
  goalNode = -1;
  advanceTimer = 0;
  coverUntil = 0;
  moveDir = { x: 0, z: 0 };
  displaySpeed = 0;

  private readonly nav: NavGraph;
  private readonly solids: readonly SolidAabb[];
  private readonly rng: () => number;
  private strafeDir: 1 | -1 = 1;
  private strafeTimer = 0;
  private anchor = { x: 0, z: 0 };
  private nextCoverAt = 0;
  private stuckTimer = 0;

  constructor(nav: NavGraph, solids: readonly SolidAabb[], rng: () => number) {
    this.nav = nav;
    this.solids = solids;
    this.rng = rng;
  }

  /** Placera om kroppen och börja ett nytt patrulluppdrag. */
  resetAt(x: number, y: number, z: number): void {
    this.position.x = x;
    this.position.y = y;
    this.position.z = z;
    this.stop();
    this.advanceTimer = 0;
    this.coverUntil = 0;
    this.nextCoverAt = 0;
    this.stuckTimer = 0;
    this.displaySpeed = 0;
    this.choosePatrolGoal();
  }

  /** Rensa pågående väg/strafning, men behåll positionen. */
  stop(): void {
    this.strafing = false;
    this.path = [];
    this.pathIndex = 0;
    this.goalNode = -1;
    this.advanceTimer = 0;
    this.moveDir = { x: 0, z: 0 };
    this.stuckTimer = 0;
  }

  /** Avbryt planering men behåll ev. skyddstimer (används vid målbyte). */
  cancelPlan(): void {
    this.strafing = false;
    this.path = [];
    this.pathIndex = 0;
    this.goalNode = -1;
    this.advanceTimer = 0;
  }

  choosePatrolGoal(): void {
    const count = this.nav.points.length;
    if (count === 0) return;
    let choice = this.nav.nearest(this.position.x, this.position.z);
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = Math.floor(this.rng() * count);
      if (candidate === choice) continue;
      const p = this.nav.points[candidate]!.position;
      const d = Math.hypot(p[0] - this.position.x, p[2] - this.position.z);
      if (d > 7) {
        choice = candidate;
        break;
      }
    }
    if (!this.setPathToNode(choice)) {
      this.path = [this.nav.nearest(this.position.x, this.position.z)];
      this.pathIndex = 0;
    }
  }

  setPathToNode(goalIndex: number): boolean {
    if (goalIndex < 0 || goalIndex >= this.nav.points.length) return false;
    const from = this.nav.nearest(this.position.x, this.position.z);
    const path = this.nav.path(from, goalIndex);
    if (!path) return false;
    this.path = path;
    this.pathIndex = path.length > 1 ? 1 : 0;
    this.goalNode = goalIndex;
    return true;
  }

  followPath(dt: number, speed: number): void {
    let budget = speed * dt;
    this.moveDir = { x: 0, z: 0 };
    let guard = 0;
    while (this.pathIndex < this.path.length && budget > 1e-5 && guard < 4) {
      guard++;
      const node = this.nav.points[this.path[this.pathIndex]!]?.position;
      if (!node) {
        this.pathIndex++;
        continue;
      }
      const dx = node[0] - this.position.x;
      const dz = node[2] - this.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.5) {
        this.pathIndex++;
        continue;
      }
      const step = Math.min(budget, distance - 0.2);
      const dirX = dx / distance;
      const dirZ = dz / distance;
      this.moveDir = { x: dirX, z: dirZ };
      const moved = this.move(dirX * step, dirZ * step);
      budget -= step;
      if (moved < step * 0.35) {
        this.stuckTimer += dt;
        if (this.stuckTimer > 0.55) this.stop();
        break;
      }
      if (distance - step < 0.55) this.pathIndex++;
    }
  }

  startStrafe(): void {
    this.strafing = true;
    this.anchor = { x: this.position.x, z: this.position.z };
    this.strafeDir = this.rng() < 0.5 ? 1 : -1;
    this.strafeTimer = 0.6 + this.rng() * 0.8;
  }

  strafe(dt: number, targetX: number, targetZ: number): void {
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeDir = this.strafeDir === 1 ? -1 : 1;
      this.strafeTimer = 0.55 + this.rng() * 0.8;
    }
    const dx = targetX - this.position.x;
    const dz = targetZ - this.position.z;
    const len = Math.hypot(dx, dz) || 1;
    if (Math.hypot(this.position.x - this.anchor.x, this.position.z - this.anchor.z) > 2.0) {
      this.strafeDir = this.strafeDir === 1 ? -1 : 1;
      this.strafeTimer = 0.6 + this.rng() * 0.5;
    }
    const sx = (-dz / len) * this.strafeDir;
    const sz = (dx / len) * this.strafeDir;
    this.moveDir = { x: sx, z: sz };
    const moved = this.move(sx * 2.15 * dt, sz * 2.2 * dt);
    if (moved < 0.002) {
      this.strafeDir = this.strafeDir === 1 ? -1 : 1;
      this.strafeTimer = 0.5 + this.rng() * 0.4;
    }
  }

  /**
   * Välj en waypoint inom 17 m som inte syns från fiendens ögon, och lägg en
   * väg dit. Returnerar true om ett skydd hittades. `coverUntil` sätts så
   * stridslogiken vet hur länge boten ska hålla skyddet.
   */
  seekCover(targetEye: Vec3, time: number): boolean {
    this.nextCoverAt = time + 3.2;
    const from = this.nav.nearest(this.position.x, this.position.z);
    let bestNode = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < this.nav.points.length; i++) {
      if (i === from) continue;
      const p = this.nav.points[i]!.position;
      const d = Math.hypot(p[0] - this.position.x, p[2] - this.position.z);
      if (d < 2.2 || d > 17) continue;
      const eye = { x: p[0], y: 1.2, z: p[2] };
      if (hasLineOfSight(targetEye, eye, this.solids)) continue;
      if (!this.nav.path(from, i)) continue;
      const score = -d + this.rng() * 4;
      if (score > bestScore) {
        bestScore = score;
        bestNode = i;
      }
    }
    if (bestNode < 0 || !this.setPathToNode(bestNode)) return false;
    this.strafing = false;
    this.coverUntil = time + 2.1 + this.rng() * 1.6;
    return true;
  }

  /** True när boten får försöka söka skydd igen. */
  canSeekCover(time: number): boolean {
    return time >= this.nextCoverAt;
  }

  /** Kalla varje tick efter rörelse för att mjuka upp visuell gånghastighet. */
  updateDisplaySpeed(dt: number, beforeX: number, beforeZ: number): void {
    const speed = Math.hypot(this.position.x - beforeX, this.position.z - beforeZ) / Math.max(dt, 1e-5);
    this.displaySpeed += (Math.min(speed, 5) - this.displaySpeed) * (1 - Math.exp(-dt * 9));
    if (this.displaySpeed < 0.02) this.displaySpeed = 0;
  }

  private move(dx: number, dz: number): number {
    const beforeX = this.position.x;
    const beforeZ = this.position.z;
    const hitX = moveAlongAxis(this.position, 'x', dx, this.solids, BOT_DIMS).hit;
    const hitZ = moveAlongAxis(this.position, 'z', dz, this.solids, BOT_DIMS).hit;
    const moved = Math.hypot(this.position.x - beforeX, this.position.z - beforeZ);
    if ((hitX || hitZ) && moved < Math.hypot(dx, dz) * 0.25) this.stuckTimer += 0.05;
    return moved;
  }
}
