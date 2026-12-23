import { describe, expect, it } from 'vitest';
import { PLAYER } from '../src/data/config';
import { ARENA_01 } from '../src/data/maps';
import type { MapBox } from '../src/data/types';
import { buildSolids, findSupport, playerOverlaps } from '../src/sim/collision';

const boxes = ARENA_01.boxes;
const solids = buildSolids(boxes);
const [spawnX, spawnY, spawnZ] = ARENA_01.spawn.position;

function top(box: MapBox): number {
  return box.position[1] + box.size[1] / 2;
}

function nearestSolidAlong(
  direction: '+x' | '-x' | '+z' | '-z',
  y: number,
  x: number,
  z: number,
  accept: (box: MapBox) => boolean = () => true,
): { box: MapBox; distance: number } | null {
  let nearest: { box: MapBox; distance: number } | null = null;
  for (const box of boxes) {
    if (box.solid === false || !accept(box)) continue;
    const [bx, by, bz] = box.position;
    const [w, h, d] = box.size;
    if (y <= by - h / 2 || y >= by + h / 2) continue;

    let distance: number;
    if (direction === '+x' || direction === '-x') {
      if (z <= bz - d / 2 || z >= bz + d / 2) continue;
      distance = direction === '+x' ? bx - w / 2 - x : x - (bx + w / 2);
    } else {
      if (x <= bx - w / 2 || x >= bx + w / 2) continue;
      distance = direction === '+z' ? bz - d / 2 - z : z - (bz + d / 2);
    }
    if (distance >= 0 && (nearest === null || distance < nearest.distance)) {
      nearest = { box, distance };
    }
  }
  return nearest;
}

describe('ARENA_01 data', () => {
  it('has unique finite ids and positive, finite dimensions', () => {
    const ids = new Set<string>();
    for (const box of boxes) {
      expect(box.id.length).toBeGreaterThan(0);
      expect(ids.has(box.id), `duplicate box id "${box.id}"`).toBe(false);
      ids.add(box.id);
      for (const value of [...box.position, ...box.size]) {
        expect(Number.isFinite(value), `${box.id} has a non-finite value`).toBe(true);
      }
      for (const extent of box.size) expect(extent, `${box.id} size`).toBeGreaterThan(0);
      // The floor slab itself sits just below y = 0; nothing may start lower.
      expect(box.position[1] - box.size[1] / 2).toBeGreaterThanOrEqual(-0.51);
    }
    expect(ids.size).toBeGreaterThan(40);
  });

  it('declares valid palette entries and well-formed signs', () => {
    for (const surface of ['concrete', 'dark', 'metal', 'grate', 'hazard'] as const) {
      expect(Number.isFinite(ARENA_01.theme.surfaces[surface])).toBe(true);
    }
    expect(ARENA_01.theme.accent).toBeGreaterThan(0);
    const signIds = new Set<string>();
    for (const sign of ARENA_01.signs ?? []) {
      expect(sign.text.length).toBeGreaterThan(0);
      expect(sign.width).toBeGreaterThan(0);
      expect(sign.height).toBeGreaterThan(0);
      expect(Number.isFinite(sign.rotationY)).toBe(true);
      expect(signIds.has(sign.id), `duplicate sign id "${sign.id}"`).toBe(false);
      signIds.add(sign.id);
    }
    expect(signIds.size).toBeGreaterThanOrEqual(6);
  });
});

describe('ARENA_01 playability invariants', () => {
  it('spawns standing on the floor with clear headroom for a full jump', () => {
    expect(ARENA_01.spawn.yaw).toBe(0);
    expect(spawnY).toBe(0);
    const support = findSupport({ x: spawnX, y: spawnY, z: spawnZ }, solids);
    expect(support?.surface).toBe('concrete');
    expect(Math.abs(support?.max[1] ?? 99)).toBeLessThan(1e-6);

    for (const offset of [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5]) {
      expect(
        playerOverlaps({ x: spawnX, y: spawnY + offset, z: spawnZ }, solids),
        `spawn blocked at lift ${offset}`,
      ).toBe(false);
    }
    // A full jump plus body height fits before the start-gate beam.
    const apex = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);
    expect(playerOverlaps({ x: spawnX, y: spawnY + apex, z: spawnZ }, solids)).toBe(false);
  });

  it('solid boundary walls stop sight and movement in every cardinal direction', () => {
    const eye = PLAYER.eyeHeight;
    const directions = ['+x', '-x', '+z', '-z'] as const;
    for (const direction of directions) {
      const hit = nearestSolidAlong(direction, eye, spawnX, spawnZ);
      expect(hit, `no solid hit toward ${direction}`).not.toBeNull();
      // A wall-mounted pilaster (z = 13.5) may stick out in front of the wall.
      expect(['wall', 'pillar'], `boundary toward ${direction}`).toContain(hit?.box.role);
      expect(hit?.box.surface).toBe('concrete');
      expect(hit!.distance).toBeGreaterThan(3);
      expect(hit!.distance).toBeLessThan(32);

      const wall = nearestSolidAlong(direction, eye, spawnX, spawnZ, (box) => box.role === 'wall');
      expect(wall, `no enclosing wall toward ${direction}`).not.toBeNull();
      expect(wall!.distance).toBeGreaterThan(3);
      expect(wall!.distance).toBeLessThan(32);
    }
  });

  it('encloses the space with tall wall boxes that reach above jump height', () => {
    const walls = boxes.filter((box) => box.role === 'wall' && box.solid !== false);
    expect(walls.length).toBeGreaterThanOrEqual(4);
    for (const wall of walls) expect(top(wall)).toBeGreaterThan(5);
  });

  it('every crate and cover piece is solid and jumpable (top at or below ~1.05 m)', () => {
    const jumpables = boxes.filter(
      (box) => box.solid !== false && (box.role === 'crate' || box.role === 'cover'),
    );
    expect(jumpables.length).toBeGreaterThanOrEqual(12);
    for (const box of jumpables) {
      expect(top(box), `${box.id} should be jumpable`).toBeLessThanOrEqual(1.06);
      expect(top(box), `${box.id} should provide low cover`).toBeGreaterThan(0.35);
    }
  });

  it('keeps the centre lane free of solid clutter from spawn to the north portal', () => {
    for (const z of [13.5, 11, 9, 5.5, 2, -2, -6, -10, -12.5]) {
      const hit = nearestSolidAlong('-z', PLAYER.eyeHeight, 0, z);
      // The lane is open; the first blocking object is always the far north wall.
      expect(hit?.box.role, `lane blocked at z=${z}`).toBe('wall');
      expect(hit?.distance ?? 0, `lane closes too early at z=${z}`).toBeGreaterThan(3);
    }
  });
});
