import { afterEach, describe, expect, it } from 'vitest';
import { PLAYER } from '../src/data/config';
import { buildSolids, playerOverlaps } from '../src/sim/collision';
import { box, cleanupEvents, create, DT, FLOOR, input, listen, tick } from './sim-helpers';

afterEach(cleanupEvents);

const CRATE = box('crate', 0, 0.5, -2, 2, 1, 2, 'metal'); // top y = 1, z in [-3, -1]
const WALL = box('wall', 0, 2, -4, 24, 4, 0.5, 'dark'); // near face z = -3.75

describe('gravity and jumping', () => {
  it('falls under gravity, lands on the floor and reports the impact once', () => {
    const log = listen();
    const high = create([FLOOR], [0, 2, 0]);
    expect(high.getState().grounded).toBe(false);

    high.update(DT, input());
    expect(high.getState().velocity.y).toBeLessThan(0);
    expect(high.getState().position.y).toBeLessThan(2);

    let ticks = 1;
    while (!high.getState().grounded && ticks < 300) {
      high.update(DT, input());
      ticks++;
    }
    const landed = high.getState();
    expect(ticks).toBeLessThan(100);
    expect(landed.grounded).toBe(true);
    expect(landed.position.y).toBeCloseTo(0, 9);
    expect(landed.velocity).toEqual({ x: 0, y: 0, z: 0 });
    expect(landed.speed).toBe(0);
    expect(log.lands).toHaveLength(1);
    const land = log.lands[0]!;
    expect(land).toMatchObject({ x: 0, y: 0, z: 0 });
    expect(land.impact).toBeCloseTo(10, 6); // sqrt(2 * 25 * 2 m)

    // Resting afterwards must not re-emit landings or footsteps.
    tick(high, 120, {});
    expect(high.getState().grounded).toBe(true);
    expect(log.lands).toHaveLength(1);
    expect(log.jumps).toHaveLength(0);
    expect(log.steps).toHaveLength(0);

    // A shorter drop produces a proportionally softer impact.
    const lowLog = listen();
    const low = create([FLOOR], [0, 0.5, 0]);
    for (let i = 0; i < 300 && !low.getState().grounded; i++) low.update(DT, input());
    expect(lowLog.lands).toHaveLength(1);
    expect(lowLog.lands[0]!.impact).toBeGreaterThan(4.5);
    expect(lowLog.lands[0]!.impact).toBeLessThan(land.impact);
  });

  it('jumps to an apex of about 1.5 m and emits one jump and one land event', () => {
    const log = listen();
    const c = create([FLOOR]);
    // Spawned on the floor: already grounded, and no settle thud is reported.
    expect(c.getState().grounded).toBe(true);
    tick(c, 3, {});
    expect(log.lands).toHaveLength(0);

    c.update(DT, input({ jump: true }));
    let s = c.getState();
    expect(log.jumps).toEqual([{ x: 0, y: 0, z: 0 }]);
    expect(s.grounded).toBe(false);
    expect(s.velocity.y).toBeCloseTo(PLAYER.jumpSpeed, 9);
    expect(log.lands).toHaveLength(0);

    let apex = 0;
    let airborneTicks = 1;
    while (!c.getState().grounded && airborneTicks < 300) {
      // A second press in mid-air must not double jump (the buffer expires long
      // before touchdown here).
      c.update(DT, input({ jump: airborneTicks === 2 }));
      s = c.getState();
      apex = Math.max(apex, s.position.y);
      airborneTicks++;
    }
    expect(s.grounded).toBe(true);
    expect(apex).toBeGreaterThan(1.4);
    expect(apex).toBeLessThan(1.6);
    expect(airborneTicks).toBeGreaterThan(60);
    expect(airborneTicks).toBeLessThan(110);
    expect(log.jumps).toHaveLength(1);
    expect(log.order).toEqual(['jump', 'land']);
    expect(log.lands).toHaveLength(1);
    const land = log.lands[0]!;
    expect(land).toMatchObject({ x: 0, y: 0, z: 0 });
    expect(land.y).toBeCloseTo(0, 9);
    expect(land.impact).toBeGreaterThan(8);
    expect(land.impact).toBeLessThan(9.5);

    tick(c, 120, {});
    expect(log.lands).toHaveLength(1);
    expect(log.steps).toHaveLength(0);
    expect(c.getState().grounded).toBe(true);
  });

  it('climbs onto a 1.0 m crate with a running jump and then stands on it', () => {
    const log = listen();
    const c = create([FLOOR, CRATE]);
    let apex = 0;
    let landed = false;
    for (let i = 0; i < 240 && !landed; i++) {
      c.update(DT, input({ forward: 1, jump: i === 0 }));
      const s = c.getState();
      apex = Math.max(apex, s.position.y);
      landed = s.grounded && s.position.y > 0.5;
    }
    expect(landed).toBe(true);
    const s = c.getState();
    expect(apex).toBeGreaterThan(1.0);
    expect(s.position.y).toBeCloseTo(1, 9);
    expect(s.grounded).toBe(true);
    expect(s.position.x).toBeCloseTo(0, 9);
    expect(s.position.z).toBeGreaterThan(-3.38); // over the crate footprint
    expect(s.position.z).toBeLessThan(-0.62);
    expect(log.lands).toHaveLength(1);
    expect(log.lands[0]!.y).toBeCloseTo(1, 9);
    expect(log.lands[0]!.z).toBeCloseTo(s.position.z, 9);

    // Release the keys: friction stops the slide and the crate keeps supporting us.
    tick(c, 50, {});
    const rest = c.getState();
    expect(rest.speed).toBe(0);
    expect(rest.grounded).toBe(true);
    expect(rest.position.y).toBeCloseTo(1, 9);
    expect(rest.position.z).toBeGreaterThan(-3.3);
    tick(c, 120, {});
    expect(c.getState().position.y).toBeCloseTo(1, 9);
    expect(c.getState().grounded).toBe(true);
  });

  it('a 1.0 m crate blocks walking until the player jumps', () => {
    const c = create([FLOOR, CRATE]);
    const s = tick(c, 240, { forward: 1 });
    expect(s.position.z).toBeCloseTo(-0.62, 9); // crate face -1 + player radius 0.38
    expect(s.position.y).toBeCloseTo(0, 9);
    expect(s.grounded).toBe(true);
    expect(s.velocity).toEqual({ x: 0, y: 0, z: 0 });
    expect(s.speed).toBe(0);
  });
});

describe('walls, corners and ceilings', () => {
  it('stops at a wall and slides along it instead of sticking', () => {
    const c = create([FLOOR, WALL]);
    let s = tick(c, 360, { forward: 1 });
    expect(s.position.z).toBeCloseTo(-3.37, 9); // -3.75 + radius
    expect(s.position.x).toBeCloseTo(0, 9);
    expect(s.position.y).toBeCloseTo(0, 9);
    expect(s.grounded).toBe(true);
    expect(s.velocity).toEqual({ x: 0, y: 0, z: 0 });
    expect(s.speed).toBe(0);

    // Pushing diagonally into the wall: Z stays blocked while X keeps sliding.
    s = tick(c, 60, { forward: 1, strafe: 1 });
    expect(s.position.z).toBeCloseTo(-3.37, 9);
    expect(s.position.x).toBeGreaterThan(1.5);
    // The along-wall component converges on the diagonal wish speed; pushing
    // into the wall costs a few mm/s, but X keeps sliding at nearly 4.5 m/s.
    const slideTarget = PLAYER.walkSpeed / Math.SQRT2;
    expect(s.speed).toBeGreaterThan(slideTarget - 0.1);
    expect(s.speed).toBeLessThanOrEqual(slideTarget + 1e-9);
    expect(s.grounded).toBe(true);
  });

  it('stops in an inner corner without penetrating or jittering', () => {
    const boxes = [
      FLOOR,
      box('wall-z', 0, 2, -2.25, 10, 4, 0.5, 'dark'), // inner face z = -2
      box('wall-x', 2.25, 2, 0, 0.5, 4, 10, 'dark'), // inner face x = 2
    ];
    const c = create(boxes);
    const first = tick(c, 240, { forward: 1, strafe: 1 });
    expect(first.position.x).toBeCloseTo(1.62, 9); // 2 - radius
    expect(first.position.z).toBeCloseTo(-1.62, 9);
    expect(first.position.y).toBeCloseTo(0, 9);
    expect(first.grounded).toBe(true);
    expect(first.velocity).toEqual({ x: 0, y: 0, z: 0 });
    expect(first.speed).toBe(0);
    expect(playerOverlaps(first.position, buildSolids(boxes))).toBe(false);

    const later = tick(c, 240, { forward: 1, strafe: 1 });
    expect(later.position).toEqual(first.position);
    expect(playerOverlaps(later.position, buildSolids(boxes))).toBe(false);
  });

  it('stops rising at a ceiling, stays airborne and then lands', () => {
    const ceiling = box('ceiling', 0, 2.8, 0, 6, 0.4, 6); // underside y = 2.6
    const log = listen();
    const c = create([FLOOR, ceiling]);
    let maxFeet = 0;
    let bonked = false;
    c.update(DT, input({ jump: true }));
    for (let i = 0; i < 240 && !(i > 20 && c.getState().grounded); i++) {
      c.update(DT, input());
      const s = c.getState();
      maxFeet = Math.max(maxFeet, s.position.y);
      if (!s.grounded && s.velocity.y === 0 && s.position.y > 0.7) bonked = true;
    }
    expect(bonked).toBe(true);
    expect(maxFeet).toBeCloseTo(2.6 - PLAYER.height, 9); // head just under the ceiling
    expect(maxFeet + PLAYER.height).toBeLessThanOrEqual(2.6 + 1e-9);
    const s = c.getState();
    expect(s.grounded).toBe(true);
    expect(s.position.y).toBeCloseTo(0, 9);
    expect(log.jumps).toHaveLength(1);
    expect(log.lands).toHaveLength(1);
    expect(log.lands[0]!.impact).toBeGreaterThan(5.5); // fell back from y = 0.8
    expect(log.lands[0]!.impact).toBeLessThan(7.5);
  });
});
