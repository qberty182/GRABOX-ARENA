import { afterEach, describe, expect, it } from 'vitest';
import { PLAYER } from '../src/data/config';
import { cleanupEvents, create, DT, FLOOR, input, tick } from './sim-helpers';

afterEach(cleanupEvents);

describe('movement relative to yaw', () => {
  it('maps W/A/S/D onto the yaw basis for forward, back and strafe', () => {
    const cases: Array<{
      yaw: number;
      move: Parameters<typeof input>[0];
      x: -1 | 0 | 1;
      z: -1 | 0 | 1;
    }> = [
      { yaw: 0, move: { forward: 1 }, x: 0, z: -1 }, // yaw 0 faces -Z
      { yaw: 0, move: { forward: -1 }, x: 0, z: 1 },
      { yaw: 0, move: { strafe: 1 }, x: 1, z: 0 }, // right is +X at yaw 0
      { yaw: 0, move: { strafe: -1 }, x: -1, z: 0 },
      { yaw: Math.PI / 2, move: { forward: 1 }, x: -1, z: 0 }, // +90 deg faces -X
      { yaw: Math.PI / 2, move: { strafe: 1 }, x: 0, z: -1 }, // right is -Z there
      { yaw: Math.PI, move: { forward: 1 }, x: 0, z: 1 }, // 180 deg faces +Z
      { yaw: -Math.PI / 2, move: { forward: 1 }, x: 1, z: 0 }, // -90 deg faces +X
    ];
    for (const testCase of cases) {
      const c = create([FLOOR], [0, 0, 0], testCase.yaw);
      const s = tick(c, 60, testCase.move);
      expect(s.speed).toBeCloseTo(PLAYER.walkSpeed, 9);
      for (const axis of ['x', 'z'] as const) {
        const expected = testCase[axis];
        if (expected === 0) {
          expect(s.position[axis]).toBeCloseTo(0, 9);
        } else {
          expect(Math.sign(s.position[axis])).toBe(expected);
          expect(Math.abs(s.position[axis])).toBeGreaterThan(2.5);
        }
      }
    }
  });

  it('normalises diagonal input so it is never faster than straight walking', () => {
    const c = create([FLOOR]);
    let maxSpeed = 0;
    for (let i = 0; i < 60; i++) {
      c.update(DT, input({ forward: 1, strafe: 1 }));
      maxSpeed = Math.max(maxSpeed, c.getState().speed);
    }
    const s = c.getState();
    expect(maxSpeed).toBeLessThanOrEqual(PLAYER.walkSpeed + 1e-9);
    expect(s.speed).toBeCloseTo(PLAYER.walkSpeed, 9);
    expect(s.velocity.x).toBeGreaterThan(0);
    expect(s.velocity.z).toBeLessThan(0);
    expect(s.velocity.x).toBeCloseTo(-s.velocity.z, 9);
    expect(s.position.x).toBeCloseTo(-s.position.z, 9);

    // No input on the ground: friction brings the player to a full stop.
    const stopped = tick(c, 90, {});
    expect(stopped.speed).toBe(0);
    expect(stopped.velocity).toEqual({ x: 0, y: 0, z: 0 });
    expect(stopped.grounded).toBe(true);
    const rest = tick(c, 30, {});
    expect(rest.position).toEqual(stopped.position);
  });

  it('sprints faster than walking, but only when moving forward', () => {
    const walk = tick(create([FLOOR]), 60, { forward: 1 });
    expect(walk.speed).toBeCloseTo(PLAYER.walkSpeed, 9);
    expect(walk.sprinting).toBe(false);

    const sprintC = create([FLOOR]);
    const sprint = tick(sprintC, 60, { forward: 1, sprint: true });
    expect(sprint.speed).toBeCloseTo(PLAYER.sprintSpeed, 9);
    expect(sprint.sprinting).toBe(true);
    expect(Math.abs(sprint.position.z)).toBeGreaterThan(Math.abs(walk.position.z) * 1.3);

    // Releasing Shift while still holding W drops the target back to walk speed.
    const eased = tick(sprintC, 30, { forward: 1 });
    expect(eased.speed).toBeCloseTo(PLAYER.walkSpeed, 9);
    expect(eased.sprinting).toBe(false);

    // Shift does nothing while strafing or backpedalling.
    const strafe = tick(create([FLOOR]), 60, { strafe: 1, sprint: true });
    expect(strafe.speed).toBeCloseTo(PLAYER.walkSpeed, 9);
    expect(strafe.sprinting).toBe(false);
    const back = tick(create([FLOOR]), 60, { forward: -1, sprint: true });
    expect(back.speed).toBeCloseTo(PLAYER.walkSpeed, 9);
    expect(back.sprinting).toBe(false);
  });
});

describe('mouse look', () => {
  it('applies mouse look with the FPS sign convention and clamps pitch', () => {
    const c = create([FLOOR]);
    c.update(DT, input({ lookX: 100 })); // mouse right
    let s = c.getState();
    expect(s.yaw).toBeCloseTo(-100 * PLAYER.lookSensitivity, 12);
    expect(s.pitch).toBe(0);
    expect(s.position).toEqual({ x: 0, y: 0, z: 0 }); // looking around does not move the player
    expect(s.grounded).toBe(true);

    // Mouse down (lookY > 0) looks down; pitch is clamped to +/- maxPitch.
    c.update(DT, input({ lookY: 100_000 }));
    s = c.getState();
    expect(s.pitch).toBe(-PLAYER.maxPitch);
    expect(s.yaw).toBeCloseTo(-0.22, 12); // lookY never touches yaw
    c.update(DT, input({ lookY: -100_000 }));
    expect(c.getState().pitch).toBe(PLAYER.maxPitch);
    c.update(DT, input({ lookY: 1_000_000 }));
    expect(c.getState().pitch).toBe(-PLAYER.maxPitch);
    expect(Math.abs(c.getState().pitch)).toBeLessThanOrEqual(PLAYER.maxPitch);

    // Partial deltas accumulate, and lookX never touches pitch.
    c.update(DT, input({ lookX: -200, lookY: -300 }));
    s = c.getState();
    expect(s.yaw).toBeCloseTo(0.22, 12);
    expect(s.pitch).toBeCloseTo(-PLAYER.maxPitch + 300 * PLAYER.lookSensitivity, 12);
  });

  it('turning right with the mouse makes forward movement veer toward +X', () => {
    const c = create([FLOOR]);
    c.update(DT, input({ lookX: 100 })); // yaw = -0.22 rad: facing right of -Z
    const s = tick(c, 60, { forward: 1 });
    expect(s.position.x).toBeGreaterThan(0.3);
    expect(s.position.z).toBeLessThan(-2.5);
    expect(s.speed).toBeCloseTo(PLAYER.walkSpeed, 9);
    // Velocity points along the yaw direction: atan2(vx, -vz) = -yaw. (The path
    // bends a degree or so while accelerating, so only the heading is exact.)
    expect(Math.atan2(s.velocity.x, -s.velocity.z)).toBeCloseTo(0.22, 9);
    expect(Math.atan2(s.position.x, -s.position.z)).toBeGreaterThan(0.15);
    expect(Math.atan2(s.position.x, -s.position.z)).toBeLessThan(0.3);
  });
});
