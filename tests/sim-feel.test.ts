import { afterEach, describe, expect, it } from 'vitest';
import { PLAYER } from '../src/data/config';
import { FALL_RESET_Y } from '../src/sim/player';
import type { PlayerController } from '../src/sim/player';
import { box, cleanupEvents, create, DT, FLOOR, input, listen, tick } from './sim-helpers';

afterEach(cleanupEvents);

const PLATFORM = box('platform', 0, 0.5, 0, 4, 1, 6, 'metal'); // top y = 1, z in [-3, 3]

describe('footsteps', () => {
  it('emits distance-based footsteps with the surface actually underfoot', () => {
    const log = listen();
    const c = create([FLOOR, PLATFORM], [0, 1, 2]);
    expect(c.getState().grounded).toBe(true); // spawned standing on the platform
    tick(c, 300, { forward: 1 });

    const metal = log.steps.filter((step) => step.surface === 'metal');
    const concrete = log.steps.filter((step) => step.surface === 'concrete');
    expect(metal).toHaveLength(2); // the 5.4 m walk across the metal platform
    expect(concrete.length).toBeGreaterThanOrEqual(2);
    expect(log.steps.slice(0, 2).map((step) => step.surface)).toEqual(['metal', 'metal']);
    expect(log.steps.slice(2).every((step) => step.surface === 'concrete')).toBe(true);

    // Platform steps happen at y = 1, about one stride apart.
    for (const step of metal) expect(step.y).toBeCloseTo(1, 9);
    expect(metal[0]!.z).toBeLessThan(2 - PLAYER.strideLength); // first step after 2.1 m
    expect(metal[0]!.z).toBeGreaterThan(2 - PLAYER.strideLength - 0.1);
    expect(metal[0]!.z - metal[1]!.z).toBeGreaterThan(PLAYER.strideLength - 0.1);
    expect(metal[0]!.z - metal[1]!.z).toBeLessThan(PLAYER.strideLength + 0.1);

    // After dropping off the platform the same stride logic reports the floor.
    for (const step of concrete) expect(step.y).toBeCloseTo(0, 9);
    for (let i = 1; i < concrete.length; i++) {
      const gap = concrete[i - 1]!.z - concrete[i]!.z;
      expect(gap).toBeGreaterThan(PLAYER.strideLength - 0.1);
      expect(gap).toBeLessThan(PLAYER.strideLength + 0.1);
    }

    // The drop itself is a landing (impact = sqrt(2 * 25 * 1 m)), not a footstep.
    expect(log.lands).toHaveLength(1);
    expect(log.lands[0]!.y).toBeCloseTo(0, 9);
    expect(log.lands[0]!.impact).toBeGreaterThan(6.5);
    expect(log.lands[0]!.impact).toBeLessThan(7.5);
    // Events are flat payloads.
    expect(Object.keys(log.steps[0]!).sort()).toEqual(['surface', 'x', 'y', 'z']);
    expect(Object.keys(log.lands[0]!).sort()).toEqual(['impact', 'x', 'y', 'z']);
  });

  it('does not emit footsteps while standing still', () => {
    const log = listen();
    const c = create([FLOOR]);
    tick(c, 300, {});
    expect(log.steps).toHaveLength(0);
  });
});

describe('coyote time and jump buffer', () => {
  /** Walks off the metal ledge and returns the controller on the first airborne tick. */
  function walkOffLedge(): PlayerController {
    const c = create([PLATFORM], [0, 1, 2]);
    for (let i = 0; i < 300 && c.getState().grounded; i++) c.update(DT, input({ forward: 1 }));
    expect(c.getState().grounded).toBe(false);
    return c;
  }

  it('allows a late jump shortly after leaving a ledge, but not after the window', () => {
    // 5 ticks (0.042 s) after leaving the ledge: still inside the 0.1 s window.
    const inTime = walkOffLedge();
    const inTimeLog = listen();
    tick(inTime, 5, {});
    expect(inTimeLog.jumps).toHaveLength(0);
    inTime.update(DT, input({ jump: true }));
    expect(inTimeLog.jumps).toHaveLength(1);
    expect(inTime.getState().grounded).toBe(false);
    expect(inTime.getState().velocity.y).toBeGreaterThan(0);

    // 14 ticks (0.117 s) after leaving: the window has closed, so no jump.
    const late = walkOffLedge();
    const lateLog = listen();
    tick(late, 14, {});
    late.update(DT, input({ jump: true }));
    expect(lateLog.jumps).toHaveLength(0);
    expect(late.getState().grounded).toBe(false);
    expect(late.getState().velocity.y).toBeLessThan(0);
    // The press is not remembered either: it does not fire on a later tick.
    tick(late, 5, {});
    expect(lateLog.jumps).toHaveLength(0);
  });

  it('buffers a jump pressed just before touchdown and fires it on landing', () => {
    const log = listen();
    const c = create([FLOOR], [0, 0.6, 0]); // starts in the air, ~0.22 s above the floor
    expect(c.getState().grounded).toBe(false);
    let pressed = false;
    for (let i = 0; i < 200 && log.jumps.length === 0; i++) {
      const before = c.getState();
      const press = !pressed && !before.grounded && before.position.y < 0.2;
      if (press) pressed = true;
      c.update(DT, input({ jump: press }));
      if (press) {
        // Pressed in mid-air: no immediate jump, only a buffered request.
        expect(c.getState().grounded).toBe(false);
        expect(log.jumps).toHaveLength(0);
      }
    }
    expect(pressed).toBe(true);
    expect(log.jumps).toHaveLength(1);
    expect(log.lands).toHaveLength(1);
    // The landing came first and triggered the buffered jump on the next tick.
    expect(log.order).toEqual(['land', 'jump']);
    const s = c.getState();
    expect(s.grounded).toBe(false);
    expect(s.velocity.y).toBeCloseTo(PLAYER.jumpSpeed, 9);
    expect(s.position.y).toBeGreaterThan(0);
    expect(s.position.y).toBeLessThan(0.2);
  });

  it('does not buffer a jump pressed too early in the air', () => {
    const log = listen();
    const c = create([FLOOR], [0, 0.6, 0]);
    c.update(DT, input({ jump: true })); // ~0.22 s before touchdown > 0.12 s buffer
    expect(c.getState().grounded).toBe(false);
    expect(log.jumps).toHaveLength(0);
    const s = tick(c, 120, {});
    expect(s.grounded).toBe(true);
    expect(s.position.y).toBeCloseTo(0, 9);
    expect(log.lands).toHaveLength(1);
    expect(log.jumps).toHaveLength(0);
  });
});

describe('fall safety net and reset', () => {
  it('respawns silently at the spawn when the player falls below the arena', () => {
    const platform = box('platform', 0, -0.5, 0, 4, 1, 4); // top y = 0, z in [-2, 2]
    const log = listen();
    const c = create([platform], [0, 0, 1.5]);
    expect(c.getState().grounded).toBe(true);

    let sawDeep = false;
    let lowest = 0;
    let resetTick = -1;
    for (let i = 0; i < 500; i++) {
      c.update(DT, input({ forward: 1, sprint: true }));
      const s = c.getState();
      lowest = Math.min(lowest, s.position.y);
      if (s.position.y < -5) sawDeep = true;
      // Back at the exact spawn pose with no velocity: the reset happened.
      if (sawDeep && s.position.z === 1.5 && s.position.y === 0 && s.speed === 0) {
        resetTick = i;
        break;
      }
    }
    expect(sawDeep).toBe(true);
    expect(resetTick).toBeGreaterThan(0);
    expect(lowest).toBeGreaterThan(FALL_RESET_Y); // reset fires before dropping past the limit
    expect(lowest).toBeLessThan(-9);

    const s = c.getState();
    expect(s.position).toEqual({ x: 0, y: 0, z: 1.5 });
    expect(s.velocity).toEqual({ x: 0, y: 0, z: 0 });
    expect(s.yaw).toBe(0);
    expect(s.pitch).toBe(0);
    expect(s.speed).toBe(0);
    expect(s.sprinting).toBe(false);
    expect(s.grounded).toBe(true); // back on the platform
    expect(log.lands).toHaveLength(0); // the fall is not reported as a landing
    expect(log.jumps).toHaveLength(0);

    // The respawned player stays stable on the platform.
    const settled = tick(c, 30, {});
    expect(settled.position).toEqual({ x: 0, y: 0, z: 1.5 });
    expect(settled.grounded).toBe(true);
  });

  it('reset() restores the spawn state and clears movement, look and pending jumps', () => {
    const spawn: [number, number, number] = [1, 0, 2];
    const initial = create([FLOOR], spawn, 0.4).getState();
    expect(initial.grounded).toBe(true);
    expect(initial.pitch).toBe(0);
    expect(initial.yaw).toBe(0.4);

    const log = listen();
    const c = create([FLOOR], spawn, 0.4);
    tick(c, 30, { forward: 1, sprint: true });
    c.update(DT, input({ jump: true, forward: 1 }));
    tick(c, 6, { forward: 1, lookX: 40, lookY: 25 });
    c.update(DT, input({ jump: true })); // mid-air press: only buffered, never fires
    const dirty = c.getState();
    expect(dirty.position).not.toEqual(initial.position);
    expect(dirty.pitch).not.toBe(0);
    expect(dirty.yaw).not.toBeCloseTo(0.4, 6);
    expect(log.jumps).toHaveLength(1);
    expect(log.lands).toHaveLength(0);

    c.reset();
    expect(c.getState()).toEqual(initial);

    // Nothing from before the reset leaks: no buffered jump, no delayed landing.
    tick(c, 120, {});
    expect(log.jumps).toHaveLength(1);
    expect(log.lands).toHaveLength(0);
    expect(c.getState()).toEqual(initial);
  });

  it('getState() returns an independent snapshot', () => {
    const c = create([FLOOR]);
    const first = c.getState();
    first.position.x = 123;
    first.position.y = -50;
    first.velocity.z = 99;
    first.yaw = 3;
    first.pitch = 1;
    first.grounded = false;
    first.speed = 42;

    const second = c.getState();
    expect(second).toEqual({
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      grounded: true,
      sprinting: false,
      speed: 0,
    });
    expect(second).not.toBe(first);
    expect(second.position).not.toBe(first.position);
  });
});

describe('update() robustness', () => {
  it('ignores non-positive or non-finite dt and splits long updates without tunnelling', () => {
    const wall = box('wall', 0, 2, -1.75, 8, 4, 0.5, 'dark'); // near face z = -1.5
    const c = create([FLOOR, wall]);
    const before = c.getState();
    c.update(0, input({ forward: 1, lookX: 500 }));
    c.update(-1, input({ forward: 1, sprint: true }));
    c.update(Number.NaN, input({ forward: 1 }));
    expect(c.getState()).toEqual(before);

    // A single 0.25 s update (longer than one fixed step) is split into substeps;
    // sprinting straight at a thin wall must still stop at its face.
    c.update(0.25, input({ forward: 1, sprint: true }));
    const s = c.getState();
    expect(s.position.z).toBeCloseTo(-1.5 + PLAYER.radius, 9);
    expect(s.position.x).toBe(0);
    expect(s.grounded).toBe(true);
    expect(s.speed).toBe(0);

    // Absurd deltas are clamped: update(10) advances at most 0.25 s, not 10 s.
    const open = create([FLOOR]);
    open.update(10, input({ forward: 1, sprint: true }));
    const moved = open.getState();
    expect(moved.position.z).toBeLessThan(-1);
    expect(moved.position.z).toBeGreaterThan(-2);
    expect(moved.grounded).toBe(true);
  });
});
