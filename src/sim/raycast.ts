import type { SurfaceKind } from '../data/types';
import type { SolidAabb } from './collision';
import type { Vec3 } from './types';

/** Ren strålkastning mot kartans AABB:er och soldaternas träffboxar. */

export interface RayHit {
  distance: number;
  x: number;
  y: number;
  z: number;
  solidId: string | null;
  surface: SurfaceKind | null;
}

export interface TargetBox {
  id: string;
  /** Fötternas position. */
  position: Vec3;
  halfWidth: number;
  height: number;
}

export interface TargetHit {
  id: string;
  distance: number;
  x: number;
  y: number;
  z: number;
  headshot: boolean;
}

export function normalize(x: number, y: number, z: number): Vec3 {
  const len = Math.hypot(x, y, z);
  if (len < 1e-9) return { x: 0, y: 0, z: -1 };
  return { x: x / len, y: y / len, z: z / len };
}

/** Riktningsvektor ur yaw/pitch med samma konvention som kameran (yaw 0 = -Z). */
export function directionFromAngles(yaw: number, pitch: number): Vec3 {
  const cosPitch = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cosPitch,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cosPitch,
  };
}

/**
 * Sprid en riktning i en konisk slump inom `spread` radianer. Använder en
 * injicerad RNG så simuleringen kan vara deterministisk i tester.
 */
export function spreadDirection(
  yaw: number,
  pitch: number,
  spread: number,
  rng: () => number,
): Vec3 {
  if (!(spread > 0)) return directionFromAngles(yaw, pitch);
  const angle = rng() * Math.PI * 2;
  const radius = Math.sqrt(rng()) * spread;
  const spreadYaw = yaw + Math.cos(angle) * radius;
  const spreadPitch = Math.max(-1.5, Math.min(1.5, pitch + Math.sin(angle) * radius));
  return directionFromAngles(spreadYaw, spreadPitch);
}

/** Kortaste signerade vinkelskillnad i radianer. */
export function angleDelta(from: number, to: number): number {
  const tau = Math.PI * 2;
  let d = (to - from) % tau;
  if (d > Math.PI) d -= tau;
  if (d < -Math.PI) d += tau;
  return d;
}

/** Skärningsavstånd mellan en stråle och en AABB, eller null. */
export function rayAabb(
  origin: Vec3,
  dir: Vec3,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  maxDistance: number,
): number | null {
  let tMin = 0;
  let tMax = maxDistance;
  const o = [origin.x, origin.y, origin.z] as const;
  const d = [dir.x, dir.y, dir.z] as const;
  const lo = [minX, minY, minZ] as const;
  const hi = [maxX, maxY, maxZ] as const;
  for (let axis = 0; axis < 3; axis++) {
    const oa = o[axis]!;
    const da = d[axis]!;
    if (Math.abs(da) < 1e-9) {
      if (oa < lo[axis]! || oa > hi[axis]!) return null;
      continue;
    }
    let t1 = (lo[axis]! - oa) / da;
    let t2 = (hi[axis]! - oa) / da;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }
  return tMin >= 0 && tMin <= maxDistance ? tMin : null;
}

/** Närmaste solida kartbox längs strålen (eller null). */
export function rayWorld(
  origin: Vec3,
  dir: Vec3,
  solids: readonly SolidAabb[],
  maxDistance: number,
  ignoreIds?: ReadonlySet<string>,
  ignoreInvisible = false,
): RayHit | null {
  let best: RayHit | null = null;
  for (const solid of solids) {
    if (ignoreIds?.has(solid.id)) continue;
    if (ignoreInvisible && solid.invisible) continue;
    const t = rayAabb(
      origin, dir,
      solid.min[0], solid.min[1], solid.min[2],
      solid.max[0], solid.max[1], solid.max[2],
      best ? best.distance : maxDistance,
    );
    if (t === null || t >= (best ? best.distance : maxDistance)) continue;
    best = {
      distance: t,
      x: origin.x + dir.x * t,
      y: origin.y + dir.y * t,
      z: origin.z + dir.z * t,
      solidId: solid.id,
      surface: solid.surface,
    };
  }
  return best;
}

/** Närmaste träff bland levande mål (fötterna i position, box uppåt). */
export function rayTargets(
  origin: Vec3,
  dir: Vec3,
  targets: readonly TargetBox[],
  maxDistance: number,
  excludeId?: string,
): TargetHit | null {
  let best: TargetHit | null = null;
  for (const target of targets) {
    if (target.id === excludeId) continue;
    const { x, y, z } = target.position;
    const t = rayAabb(
      origin, dir,
      x - target.halfWidth, y, z - target.halfWidth,
      x + target.halfWidth, y + target.height, z + target.halfWidth,
      best ? best.distance : maxDistance,
    );
    if (t === null || t >= (best ? best.distance : maxDistance)) continue;
    const hy = origin.y + dir.y * t;
    best = {
      id: target.id,
      distance: t,
      x: origin.x + dir.x * t,
      y: hy,
      z: origin.z + dir.z * t,
      headshot: hy >= y + target.height - 0.36,
    };
  }
  return best;
}

export interface HitscanOutcome {
  target: TargetHit | null;
  world: RayHit | null;
  /** Träffpunkten, eller strålens slut om inget träffades. */
  end: Vec3;
}

/**
 * Löser en hitscan i världen: närmaste träff bland mål och kartboxar.
 * Mål som ligger bakom ett solidt hinder räknas inte.
 */
export function hitscan(
  origin: Vec3,
  dir: Vec3,
  solids: readonly SolidAabb[],
  targets: readonly TargetBox[],
  maxDistance: number,
  excludeId?: string,
): HitscanOutcome {
  const world = rayWorld(origin, dir, solids, maxDistance, undefined, true);
  const target = rayTargets(origin, dir, targets, world ? world.distance : maxDistance, excludeId);
  if (target) {
    return {
      target,
      world: null,
      end: { x: target.x, y: target.y, z: target.z },
    };
  }
  if (world) {
    return { target: null, world, end: { x: world.x, y: world.y, z: world.z } };
  }
  return {
    target: null,
    world: null,
    end: {
      x: origin.x + dir.x * maxDistance,
      y: origin.y + dir.y * maxDistance,
      z: origin.z + dir.z * maxDistance,
    },
  };
}

/** True när inget solidt hinder ligger mellan två ögonpunkter. */
export function hasLineOfSight(
  from: Vec3,
  to: Vec3,
  solids: readonly SolidAabb[],
  ignoreIds?: ReadonlySet<string>,
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance < 1e-6) return true;
  const dir = normalize(dx, dy, dz);
  const hit = rayWorld(from, dir, solids, Math.max(0, distance - 0.12), ignoreIds);
  return hit === null;
}
