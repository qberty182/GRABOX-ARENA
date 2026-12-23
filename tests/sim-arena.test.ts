import { afterEach, describe, expect, it } from 'vitest';
import { ARENA_01 } from '../src/data/maps/arena-01';
import { PLAYER } from '../src/data/config';
import { buildSolids, playerOverlaps } from '../src/sim/collision';
import { PlayerController } from '../src/sim/player';
import { cleanupEvents, DT, input, listen, tick } from './sim-helpers';

afterEach(cleanupEvents);

/** Small deterministic PRNG (mulberry32) so the randomised test never flakes. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('ARENA_01 integration', () => {
  it('spawns the player free and grounded on the arena floor, with no settle thud', () => {
    const log = listen();
    const player = new PlayerController({ spawn: ARENA_01.spawn, boxes: ARENA_01.boxes });
    const start = player.getState();

    expect(start.position).toEqual({ x: 0, y: 0, z: 13.5 });
    expect(start.yaw).toBe(ARENA_01.spawn.yaw);
    expect(start.pitch).toBe(0);
    expect(start.grounded).toBe(true);
    expect(playerOverlaps(start.position, buildSolids(ARENA_01.boxes))).toBe(false);

    // Idle: the player stays resting on the floor and no landing is reported.
    tick(player, 60, {});
    expect(player.getState().position).toEqual(start.position);
    expect(player.getState().grounded).toBe(true);
    expect(log.lands).toHaveLength(0);
    expect(log.jumps).toHaveLength(0);
  });

  it('lets W carry the player from spawn down the central corridor', () => {
    const log = listen();
    const player = new PlayerController({ spawn: ARENA_01.spawn, boxes: ARENA_01.boxes });
    const s = tick(player, 150, { forward: 1 }); // 1.25 s, yaw 0 faces -Z

    expect(Math.abs(s.position.x)).toBeLessThan(1e-9);
    expect(s.position.z).toBeLessThan(ARENA_01.spawn.position[2] - 7);
    expect(s.position.y).toBeCloseTo(0, 9);
    expect(s.grounded).toBe(true);
    expect(s.speed).toBeCloseTo(PLAYER.walkSpeed, 9);
    expect(log.lands).toHaveLength(0); // flat floor: no bumps or drops
    // Footsteps are reported on the concrete floor box.
    expect(log.steps.length).toBeGreaterThanOrEqual(3);
    expect(log.steps.every((step) => step.surface === 'concrete')).toBe(true);
    expect(log.steps[0]!.y).toBeCloseTo(0, 9);
  });

  it('randomised input (seeded) never overlaps a solid, leaves the floor or produces NaN', () => {
    const random = seededRandom(0xc0ffee);
    const solids = buildSolids(ARENA_01.boxes);
    const player = new PlayerController({ spawn: ARENA_01.spawn, boxes: ARENA_01.boxes });
    const pick = (): number => Math.floor(random() * 3) - 1;
    let frame = input();
    let maxHeight = 0;
    let overlaps = 0;
    let belowFloor = 0;
    let escaped = 0;
    let nonFinite = 0;

    for (let i = 0; i < 30_000; i++) {
      // Hold each random input for 12 ticks, roughly like a player would.
      if (i % 12 === 0) {
        frame = input({
          forward: pick(),
          strafe: pick(),
          sprint: random() < 0.5,
          jump: random() < 0.2,
          lookX: (random() - 0.5) * 80,
          lookY: (random() - 0.5) * 30,
        });
      } else {
        frame = { ...frame, jump: false };
      }
      player.update(DT, frame);
      const s = player.getState();

      const finite = [s.position.x, s.position.y, s.position.z, s.yaw, s.pitch, s.speed].every(
        Number.isFinite,
      );
      if (!finite) nonFinite++;
      if (playerOverlaps(s.position, solids)) overlaps++;
      if (s.position.y < 0) belowFloor++;
      // The inner wall faces are at x/z = +/-17.5; a 0.38 m radius keeps the centre inside.
      if (Math.abs(s.position.x) >= 17.5 || Math.abs(s.position.z) >= 17.5) escaped++;
      maxHeight = Math.max(maxHeight, s.position.y);
    }

    expect({ overlaps, belowFloor, escaped, nonFinite }).toEqual({
      overlaps: 0,
      belowFloor: 0,
      escaped: 0,
      nonFinite: 0,
    });
    // The run really did jump and climb onto arena geometry, not just walk on flat floor.
    expect(maxHeight).toBeGreaterThan(0.5);
  });
});
