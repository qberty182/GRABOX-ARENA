import { describe, expect, it } from 'vitest';
import type { MapBox, SurfaceKind } from '../src/data/types';
import {
  buildSolids,
  findSupport,
  moveAlongAxis,
  playerOverlaps,
  type PlayerDims,
} from '../src/sim/collision';

function mapBox(
  id: string,
  [x, y, z]: [number, number, number],
  [w, h, d]: [number, number, number],
  surface: SurfaceKind = 'concrete',
  solid?: boolean,
): MapBox {
  return {
    id,
    position: [x, y, z],
    size: [w, h, d],
    role: 'structure',
    surface,
    ...(solid === undefined ? {} : { solid }),
  };
}

/** Small player AABB for readable numbers: 1 m wide (radius 0.5), 2 m tall. */
const DIMS: PlayerDims = { radius: 0.5, height: 2 };
const at = (x: number, y: number, z: number) => ({ x, y, z });

describe('buildSolids', () => {
  it('keeps solid boxes (default), maps bounds and surface, skips the rest', () => {
    const solids = buildSolids([
      mapBox('default', [0, 1, 0], [2, 2, 4], 'metal'),
      mapBox('ghost', [5, 1, 0], [2, 2, 4], 'concrete', false),
      mapBox('flat', [0, 0, 0], [2, 0, 2]),
      mapBox('negative', [0, 0, 0], [-1, 2, 2]),
    ]);
    expect(solids).toEqual([
      { id: 'default', min: [-1, 0, -2], max: [1, 2, 2], surface: 'metal' },
    ]);
  });
});

describe('moveAlongAxis', () => {
  it('moves freely when nothing is in the way and ignores zero deltas', () => {
    const position = at(0, 1, 0);
    expect(moveAlongAxis(position, 'x', 3, [], DIMS)).toEqual({ moved: 3, hit: false, solid: null });
    expect(position).toEqual({ x: 3, y: 1, z: 0 });
    moveAlongAxis(position, 'y', -0.5, [], DIMS);
    moveAlongAxis(position, 'z', 2, [], DIMS);
    expect(position).toEqual({ x: 3, y: 0.5, z: 2 });

    expect(moveAlongAxis(position, 'x', 0, [], DIMS)).toEqual({ moved: 0, hit: false, solid: null });
    expect(moveAlongAxis(position, 'x', Number.NaN, [], DIMS)).toEqual({
      moved: 0,
      hit: false,
      solid: null,
    });
    expect(position).toEqual({ x: 3, y: 0.5, z: 2 });
  });

  it('stops at the near face in both directions and reports the solid', () => {
    // Wall spans x 4..6, y 0..4, z -1..1.
    const [wall] = buildSolids([mapBox('wall', [5, 2, 0], [2, 4, 2])]);

    const fromLeft = at(0, 1, 0);
    const right = moveAlongAxis(fromLeft, 'x', 10, [wall!], DIMS);
    expect(right.moved).toBeCloseTo(3.5, 12); // 4 - radius
    expect(right.hit).toBe(true);
    expect(right.solid?.id).toBe('wall');
    expect(fromLeft.x).toBeCloseTo(3.5, 12);

    const fromRight = at(10, 1, 0);
    const left = moveAlongAxis(fromRight, 'x', -10, [wall!], DIMS);
    expect(left.moved).toBeCloseTo(-3.5, 12); // 6 + radius
    expect(left.hit).toBe(true);
    expect(fromRight.x).toBeCloseTo(6.5, 12);
  });

  it('sweeps the whole path so a thin wall cannot be tunnelled', () => {
    // 10 cm thin wall at z = -5; both sweeps are far longer than the wall.
    const [wall] = buildSolids([mapBox('thin', [0, 2, -5], [4, 4, 0.1])]);

    const fromFront = at(0, 1, 0);
    const forward = moveAlongAxis(fromFront, 'z', -8, [wall!], DIMS);
    expect(forward.hit).toBe(true);
    expect(forward.solid?.id).toBe('thin');
    expect(fromFront.z).toBeCloseTo(-4.45, 12); // -4.95 + radius

    const fromBehind = at(0, 1, -8);
    const backward = moveAlongAxis(fromBehind, 'z', 8, [wall!], DIMS);
    expect(backward.hit).toBe(true);
    expect(fromBehind.z).toBeCloseTo(-5.55, 12); // -5.05 - radius
  });

  it('treats a touching face as a hit with zero movement', () => {
    const solids = buildSolids([
      mapBox('floor', [0, -1, 0], [20, 2, 20]), // top y = 0
      mapBox('wall', [5, 2, 0], [2, 4, 2]), // near face x = 4
    ]);

    // Resting on the floor: gravity's downward step is clamped to zero.
    const rest = at(0, 0, 0);
    const down = moveAlongAxis(rest, 'y', -0.5, solids, DIMS);
    expect(down).toMatchObject({ moved: 0, hit: true });
    expect(down.solid?.id).toBe('floor');
    expect(rest.y).toBe(0);
    // Moving up is free again.
    const up = moveAlongAxis(rest, 'y', 0.5, solids, DIMS);
    expect(up).toMatchObject({ moved: 0.5, hit: false });
    expect(rest.y).toBe(0.5);

    // Standing right against the wall: pushing into it moves nothing.
    const touch = at(3.5, 1, 0);
    const push = moveAlongAxis(touch, 'x', 0.25, solids, DIMS);
    expect(push).toMatchObject({ moved: 0, hit: true });
    expect(push.solid?.id).toBe('wall');
    expect(touch.x).toBe(3.5);
  });

  it('ignores boxes that do not overlap on the other two axes', () => {
    const [wall] = buildSolids([mapBox('wall', [5, 2, 0], [2, 4, 2])]); // x 4..6, y 0..4, z -1..1

    const above = at(0, 5, 0); // feet at 5, wall top at 4
    expect(moveAlongAxis(above, 'x', 10, [wall!], DIMS).hit).toBe(false);
    expect(above.x).toBe(10);

    const beside = at(0, 1, 3); // z 2.5..3.5, wall ends at z = 1
    expect(moveAlongAxis(beside, 'x', 10, [wall!], DIMS).hit).toBe(false);
    expect(beside.x).toBe(10);

    // Same move at z = 0 does collide.
    const inFront = at(0, 1, 0);
    expect(moveAlongAxis(inFront, 'x', 10, [wall!], DIMS).hit).toBe(true);
    expect(inFront.x).toBeCloseTo(3.5, 12);
  });

  it('stops at the nearest of several solids in the path', () => {
    const solids = buildSolids([
      mapBox('far', [6, 2, 0], [2, 4, 6]), // x 5..7
      mapBox('near', [3, 2, 0], [2, 4, 6]), // x 2..4
    ]);
    const position = at(0, 1, 0);
    const result = moveAlongAxis(position, 'x', 20, solids, DIMS);
    expect(result.solid?.id).toBe('near');
    expect(result.moved).toBeCloseTo(1.5, 12);
    expect(position.x).toBeCloseTo(1.5, 12);
  });

  it('resolves vertical motion: floor tops from above, ceiling undersides from below', () => {
    const solids = buildSolids([
      mapBox('floor', [0, -1, 0], [20, 2, 20]), // top y = 0
      mapBox('ceiling', [0, 5, 0], [6, 1, 6]), // underside y = 4.5
    ]);

    const rising = at(0, 0, 0);
    const hitCeiling = moveAlongAxis(rising, 'y', 10, solids, DIMS);
    expect(hitCeiling.hit).toBe(true);
    expect(hitCeiling.solid?.id).toBe('ceiling');
    expect(hitCeiling.moved).toBeCloseTo(2.5, 12); // 4.5 - height 2
    expect(rising.y).toBeCloseTo(2.5, 12);

    const high = at(0, 2.5, 0);
    const hitFloor = moveAlongAxis(high, 'y', -10, solids, DIMS);
    expect(hitFloor.hit).toBe(true);
    expect(hitFloor.solid?.id).toBe('floor');
    expect(high.y).toBe(0);
  });
});

describe('findSupport', () => {
  // Floor top 0; platform spans x/z +/-2 with top 2.
  const solids = buildSolids([
    mapBox('floor', [0, -1, 0], [20, 2, 20]),
    mapBox('platform', [0, 1, 0], [4, 2, 4]),
  ]);

  it('finds the box top level with the feet', () => {
    expect(findSupport(at(0, 0, 0), solids, DIMS)?.id).toBe('floor');
    expect(findSupport(at(0, 2, 0), solids, DIMS)?.id).toBe('platform');
    // Touching the edge of the platform footprint still counts as standing on it.
    expect(findSupport(at(2.4, 2, 0), solids, DIMS)?.id).toBe('platform');
  });

  it('returns null when airborne, just off the edge, or below a surface', () => {
    expect(findSupport(at(0, 0.1, 0), solids, DIMS)).toBeNull();
    expect(findSupport(at(0, 2.1, 0), solids, DIMS)).toBeNull();
    expect(findSupport(at(2.6, 2, 0), solids, DIMS)).toBeNull();
    // Feet inside the platform volume are not a valid support.
    expect(findSupport(at(0, 1.5, 0), solids, DIMS)).toBeNull();
  });
});

describe('playerOverlaps', () => {
  const solids = buildSolids([
    mapBox('floor', [0, -1, 0], [20, 2, 20]),
    mapBox('wall', [5, 2, 0], [2, 4, 2]),
  ]);

  it('reports penetration but not mere face contact', () => {
    expect(playerOverlaps(at(0, 0, 0), solids, DIMS)).toBe(false); // standing on floor
    expect(playerOverlaps(at(0, -0.01, 0), solids, DIMS)).toBe(true); // sunk into floor
    expect(playerOverlaps(at(3.5, 1, 0), solids, DIMS)).toBe(false); // touching wall
    expect(playerOverlaps(at(3.6, 1, 0), solids, DIMS)).toBe(true); // inside wall
    expect(playerOverlaps(at(0, 4, 0), solids, DIMS)).toBe(false); // standing on wall top
  });
});
