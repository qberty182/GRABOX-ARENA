import { PLAYER } from '../data/config';
import type { MapBox, SurfaceKind } from '../data/types';
import type { Vec3 } from './types';

/** Faces closer than this (meters) are treated as touching. */
const EPS = 1e-6;

/** Axis-aligned collision box derived from a solid `MapBox`. */
export interface SolidAabb {
  readonly id: string;
  /** Minimum corner [x, y, z] in world meters. */
  readonly min: readonly [number, number, number];
  /** Maximum corner [x, y, z] in world meters. */
  readonly max: readonly [number, number, number];
  readonly surface: SurfaceKind;
  /** Osynlig kollisionsgräns (stoppar rörelse, släpper igenom skott/decals). */
  readonly invisible?: boolean;
}

/** The player is a vertical box: `radius` half-width, `height` tall, feet at `position`. */
export interface PlayerDims {
  readonly radius: number;
  readonly height: number;
}

export type Axis = 'x' | 'y' | 'z';

const AXIS_INDEX: Record<Axis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 };

export interface AxisMoveResult {
  /** Signed displacement actually applied along the axis. */
  readonly moved: number;
  /** True when a solid face stopped the motion, including resting contact. */
  readonly hit: boolean;
  /** The solid whose face did the stopping, if any. */
  readonly solid: SolidAabb | null;
}

type Bounds = {
  min: [number, number, number];
  max: [number, number, number];
};

function playerBounds(position: Vec3, dims: PlayerDims): Bounds {
  return {
    min: [position.x - dims.radius, position.y, position.z - dims.radius],
    max: [position.x + dims.radius, position.y + dims.height, position.z + dims.radius],
  };
}

/** True when two 1D ranges overlap by more than the contact tolerance. */
function overlaps(aMin: number, aMax: number, bMin: number, bMax: number): boolean {
  return aMax > bMin + EPS && aMin < bMax - EPS;
}

/**
 * Converts map boxes into collision AABBs. Only `solid: false` is non-solid, so
 * the default for a `MapBox` (solid) is to collide. Degenerate boxes are skipped.
 */
export function buildSolids(boxes: readonly MapBox[]): SolidAabb[] {
  const solids: SolidAabb[] = [];
  for (const box of boxes) {
    if (box.solid === false) continue;
    const [x, y, z] = box.position;
    const [w, h, d] = box.size;
    if (!(w > 0 && h > 0 && d > 0)) continue;
    solids.push({
      id: box.id,
      min: [x - w / 2, y - h / 2, z - d / 2],
      max: [x + w / 2, y + h / 2, z + d / 2],
      surface: box.surface,
      ...(box.invisible ? { invisible: true } : {}),
    });
  }
  return solids;
}

/**
 * Sweeps the player box along one axis and stops at the nearest solid face.
 *
 * The caller resolves X, then Z, then Y. A wall therefore cancels only motion
 * into that wall, so the player slides along it instead of sticking. The whole
 * path is tested, not just the destination, so a fast step cannot tunnel through
 * a thin box.
 *
 * A box whose face is at most EPS away counts as touching: movement into it is
 * clamped to zero and reported as a hit. That is what keeps a resting player
 * grounded (gravity pushes down, the floor allows zero movement). A player that
 * already penetrates a solid is not resolved here; spawns and resets must be
 * inside free space.
 */
export function moveAlongAxis(
  position: Vec3,
  axis: Axis,
  delta: number,
  solids: readonly SolidAabb[],
  dims: PlayerDims = PLAYER,
): AxisMoveResult {
  if (!Number.isFinite(delta) || delta === 0) {
    return { moved: 0, hit: false, solid: null };
  }

  const i = AXIS_INDEX[axis];
  const j = (i + 1) % 3;
  const k = (i + 2) % 3;
  const { min: pMin, max: pMax } = playerBounds(position, dims);

  let allowed = delta;
  let stopper: SolidAabb | null = null;

  for (const solid of solids) {
    // Only boxes overlapping the player on the two untouched axes can collide.
    if (!overlaps(pMin[j], pMax[j], solid.min[j], solid.max[j])) continue;
    if (!overlaps(pMin[k], pMax[k], solid.min[k], solid.max[k])) continue;

    if (delta > 0) {
      const gap = solid.min[i] - pMax[i]; // face gap: >= 0 means the box is ahead
      if (gap < -EPS || delta <= gap + EPS) continue;
      const limit = gap < 0 ? 0 : Math.min(delta, gap);
      if (limit < allowed) {
        allowed = limit;
        stopper = solid;
      }
    } else {
      const gap = solid.max[i] - pMin[i]; // face gap: <= 0 means the box is behind/below
      if (gap > EPS || delta >= gap - EPS) continue;
      const limit = gap > 0 ? 0 : Math.max(delta, gap);
      if (limit > allowed) {
        allowed = limit;
        stopper = solid;
      }
    }
  }

  position[axis] += allowed;
  return { moved: allowed, hit: stopper !== null, solid: stopper };
}

/**
 * The solid directly under the player's footprint whose top is level with the
 * feet (within EPS), preferring the highest one. Used to start/reset the player
 * already grounded when the spawn stands on a floor or crate.
 */
export function findSupport(
  position: Vec3,
  solids: readonly SolidAabb[],
  dims: PlayerDims = PLAYER,
): SolidAabb | null {
  const { min, max } = playerBounds(position, dims);
  let support: SolidAabb | null = null;
  for (const solid of solids) {
    if (!overlaps(min[0], max[0], solid.min[0], solid.max[0])) continue;
    if (!overlaps(min[2], max[2], solid.min[2], solid.max[2])) continue;
    const gap = solid.max[1] - min[1]; // feet height above this box top
    if (gap < -EPS || gap > EPS) continue;
    if (support === null || solid.max[1] > support.max[1]) support = solid;
  }
  return support;
}

/** True when the player box intersects a solid. Touching faces do not count. */
export function playerOverlaps(
  position: Vec3,
  solids: readonly SolidAabb[],
  dims: PlayerDims = PLAYER,
): boolean {
  const { min, max } = playerBounds(position, dims);
  return solids.some(
    (solid) =>
      overlaps(min[0], max[0], solid.min[0], solid.max[0]) &&
      overlaps(min[1], max[1], solid.min[1], solid.max[1]) &&
      overlaps(min[2], max[2], solid.min[2], solid.max[2]),
  );
}
