import { afterEach, describe, expect, it } from 'vitest';
import { PLAYER } from '../src/data/config';
import { moveHorizontalWithStep } from '../src/sim/step';
import { buildSolids } from '../src/sim/collision';
import { cleanupEvents, create, DT, FLOOR, input, tick } from './sim-helpers';
import { box } from './sim-helpers';

afterEach(cleanupEvents);

describe('crouch, ADS och sprintboost', () => {
  it('går långsammare och sänker ögonhöjden när man hukar, och reser sig igen', () => {
    const c = create([FLOOR]);
    expect(c.getStance()).toEqual({ crouching: false, crouchAmount: 0, eyeHeight: PLAYER.eyeHeight });
    const crouched = tick(c, 90, { forward: 1, crouch: true });
    expect(crouched.speed).toBeCloseTo(PLAYER.walkSpeed * PLAYER.crouchSpeedScale, 6);
    expect(crouched.sprinting).toBe(false);
    const stance = c.getStance();
    expect(stance.crouching).toBe(true);
    expect(stance.crouchAmount).toBeCloseTo(1, 3);
    expect(stance.eyeHeight).toBeCloseTo(PLAYER.crouchEyeHeight, 3);
    // getState håller sitt gamla kontrakt
    expect(Object.keys(crouched).sort()).toEqual(
      ['grounded', 'pitch', 'position', 'speed', 'sprinting', 'velocity', 'yaw'].sort(),
    );

    tick(c, 40, {});
    expect(c.getStance().crouching).toBe(false);
    expect(c.getStance().eyeHeight).toBeCloseTo(PLAYER.eyeHeight, 3);
  });

  it('ADS bromsar gången, förhindrar sprint och ger mindre spridning', () => {
    const ads = create([FLOOR]);
    const state = tick(ads, 90, { forward: 1, ads: true, sprint: true });
    expect(state.speed).toBeCloseTo(PLAYER.walkSpeed * PLAYER.adsMoveScale, 6);
    expect(state.sprinting).toBe(false);

    const sprint = tick(create([FLOOR]), 90, { forward: 1, sprint: true, ads: false });
    expect(sprint.sprinting).toBe(true);
    expect(sprint.speed).toBeCloseTo(PLAYER.sprintSpeed, 6);
  });

  it('SMG:s sprintboost ger mätbart snabbare sprint', () => {
    const normal = tick(create([FLOOR]), 90, { forward: 1, sprint: true });
    const boosted = tick(create([FLOOR]), 90, { forward: 1, sprint: true, sprintBoost: 1.06 });
    expect(boosted.speed).toBeCloseTo(PLAYER.sprintSpeed * 1.06, 6);
    expect(boosted.speed).toBeGreaterThan(normal.speed + 0.3);
  });

  it('teleport flyttar spelaren till en ny säker punkt och rensar tillstånd', () => {
    const c = create([FLOOR]);
    tick(c, 60, { forward: 1, sprint: true, crouch: true });
    c.teleport({ position: [4, 0, -3], yaw: 1.2 });
    const s = c.getState();
    expect(s.position).toEqual({ x: 4, y: 0, z: -3 });
    expect(s.yaw).toBe(1.2);
    expect(s.pitch).toBe(0);
    expect(s.velocity).toEqual({ x: 0, y: 0, z: 0 });
    expect(s.grounded).toBe(true);
    expect(c.getStance().crouching).toBe(false);
    c.reset();
    expect(c.getState().position).toEqual({ x: 4, y: 0, z: -3 });
  });
});

describe('trappklättring (step-up)', () => {
  const steps = Array.from({ length: 5 }, (_, i) => {
    const h = 0.25 * (i + 1);
    return box(`step-${i}`, 0, h / 2, -(0.6 + i * 0.6), 3, h, 0.6, 'concrete');
  });
  const landing = box('landing', 0, 0.625, -4.15, 3, 1.25, 1.7, 'concrete');

  it('klättrar en trappa med 0.25 m steg utan att hoppa och stannar på övre planet', () => {
    const c = create([FLOOR, ...steps, landing], [0, 0, 0.8]);
    let climbed = false;
    for (let i = 0; i < 360 && !climbed; i++) {
      c.update(DT, input({ forward: 1 }));
      const s = c.getState();
      expect(s.position.x).toBeCloseTo(0, 6);
      expect(Number.isFinite(s.position.y)).toBe(true);
      if (s.position.z < -3.5 && s.position.y >= 1.24) climbed = true;
    }
    expect(climbed).toBe(true);
    const s = c.getState();
    expect(s.position.y).toBeCloseTo(1.25, 5);
    expect(s.grounded).toBe(true);
  });

  it('klättrar inte upp på ett 1 m högt hinder men kan hoppa upp på det', () => {
    const crate = box('crate', 0, 0.5, -2, 2, 1, 2, 'metal');
    const solids = buildSolids([FLOOR, crate]);
    const c = create([FLOOR, crate], [0, 0, 1]);
    const stopped = tick(c, 150, { forward: 1 });
    expect(stopped.position.y).toBeCloseTo(0, 6);
    expect(stopped.position.z).toBeCloseTo(-1 + PLAYER.radius, 4);
    expect(stopped.speed).toBe(0);
    expect(solids.length).toBe(2);

    // Hopp: spring framåt och tryck Space precis innan hindret.
    const jumper = create([FLOOR, crate], [0, 0, 0.5]);
    let landedOnCrate = false;
    for (let i = 0; i < 180; i++) {
      const jumping = i === 6;
      jumper.update(DT, input({ forward: 1, jump: jumping }));
      const s = jumper.getState();
      if (s.grounded && s.position.y > 0.95) {
        landedOnCrate = true;
        break;
      }
    }
    expect(landedOnCrate).toBe(true);
  });

  it('step-up återställer positionen vid en hel vägg', () => {
    const wall = box('wall', 0, 2, -1.2, 8, 4, 0.6, 'concrete');
    const solids = buildSolids([FLOOR, wall]);
    const p = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 60; i++) {
      moveHorizontalWithStep(p, 'z', -0.05, solids, PLAYER, true);
    }
    expect(p.y).toBe(0);
    expect(p.z).toBeCloseTo(-0.9 + PLAYER.radius, 4);
  });

  it('en låg tröskel på 0.28 m klättras men inte en på 0.36 m', () => {
    const low = box('low', 0, 0.14, -1, 2, 0.28, 0.6, 'concrete');
    const high = box('high', 0, 0.18, -1, 2, 0.36, 0.6, 'concrete');
    const lowC = create([FLOOR, low], [0, 0, 0.3]);
    let reachedTop = false;
    for (let i = 0; i < 90; i++) {
      lowC.update(DT, input({ forward: 1 }));
      const s = lowC.getState();
      if (s.grounded && Math.abs(s.position.y - 0.28) < 1e-4) {
        reachedTop = true;
        break;
      }
    }
    expect(reachedTop).toBe(true);
    const highC = create([FLOOR, high], [0, 0, 0.3]);
    tick(highC, 90, { forward: 1 });
    expect(highC.getState().position.y).toBeCloseTo(0, 5);
    expect(highC.getState().position.z).toBeCloseTo(-1 + 0.3 + PLAYER.radius, 4);
  });
});
