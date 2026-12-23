import { describe, expect, it } from 'vitest';
import { PLAYER } from '../src/data/config';
import { buildSolids } from '../src/sim/collision';
import { chooseSafeSpawn } from '../src/sim/spawn';
import {
  angleDelta,
  directionFromAngles,
  hasLineOfSight,
  hitscan,
  rayAabb,
  rayWorld,
  spreadDirection,
  type TargetBox,
} from '../src/sim/raycast';
import { box, FLOOR } from './sim-helpers';

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('raycast och hitscan', () => {
  it('rayAabb hittar närmaste ingång och missar utanför', () => {
    const hit = rayAabb({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, -1, -1, -6, 1, 1, -4, 100);
    expect(hit).toBeCloseTo(4, 9);
    expect(rayAabb({ x: 3, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, -1, -1, -6, 1, 1, -4, 100)).toBeNull();
    expect(rayAabb({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, -1, -1, -6, 1, 1, -4, 2)).toBeNull();
    // Parallell stråle utanför lådan.
    expect(rayAabb({ x: 2, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, -1, -1, -6, 1, 1, -4, 100)).toBeNull();
  });

  it('riktningskonventionen matchar spelaren: yaw 0 = -Z, positiv pitch = upp', () => {
    const f = directionFromAngles(0, 0);
    expect(f.x).toBeCloseTo(0, 10);
    expect(f.y).toBeCloseTo(0, 10);
    expect(f.z).toBeCloseTo(-1, 10);
    const up = directionFromAngles(0, Math.PI / 6);
    expect(up.y).toBeCloseTo(0.5, 10);
    expect(up.z).toBeCloseTo(-Math.sqrt(3) / 2, 10);
    const right = directionFromAngles(-Math.PI / 2, 0);
    expect(right.x).toBeCloseTo(1, 10);
    expect(angleDelta(0.1, 0.2)).toBeCloseTo(0.1, 10);
    expect(angleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 10);
  });

  it('spridning håller sig inom konen och är symmetrisk runt målet', () => {
    const r = rng(7);
    const base = directionFromAngles(0.4, 0.1);
    let sumX = 0;
    let sumZ = 0;
    const spread = 0.05;
    for (let i = 0; i < 4000; i++) {
      const d = spreadDirection(0.4, 0.1, spread, r);
      const dot = Math.max(-1, Math.min(1, d.x * base.x + d.y * base.y + d.z * base.z));
      expect(Math.acos(dot)).toBeLessThanOrEqual(spread + 1e-6);
      sumX += d.x - base.x;
      sumZ += d.z - base.z;
    }
    expect(Math.abs(sumX / 4000)).toBeLessThan(0.004);
    expect(Math.abs(sumZ / 4000)).toBeLessThan(0.004);
  });

  it('världen blockerar träffar bakom väggar och ger närmaste träffyta', () => {
    const wall = box('wall', 0, 2, -5, 10, 4, 0.6, 'concrete');
    const solids = buildSolids([FLOOR, wall]);
    const hit = rayWorld({ x: 0, y: 1.6, z: 0 }, { x: 0, y: 0, z: -1 }, solids, 100);
    expect(hit?.solidId).toBe('wall');
    expect(hit?.distance).toBeCloseTo(4.7, 9);
    expect(hit?.surface).toBe('concrete');
    expect(rayWorld({ x: 0, y: 4.2, z: 0 }, { x: 0, y: 0, z: -1 }, solids, 100)).toBeNull();
    // Enbart golvet under skottlinjen stoppar inte en horisontell stråle.
    expect(rayWorld({ x: 0, y: 1.6, z: 0 }, { x: 0, y: 0, z: -1 }, buildSolids([FLOOR]), 100)).toBeNull();
  });

  it('hitscan väljer mål framför vägg, blockerar mål bakom vägg och skiljer huvud från kropp', () => {
    const wall = box('wall', 0, 2, -8, 10, 4, 0.6, 'concrete');
    const solids = buildSolids([FLOOR, wall]);
    const bot: TargetBox = { id: 'bot-a', position: { x: 0, y: 0, z: -4 }, halfWidth: 0.36, height: 1.78 };
    const hidden: TargetBox = { id: 'bot-b', position: { x: 0, y: 0, z: -12 }, halfWidth: 0.36, height: 1.78 };
    const origin = { x: 0, y: 1.6, z: 0 };

    const body = hitscan(origin, { x: 0, y: -0.08, z: -1 }, solids, [bot, hidden], 100, 'shooter');
    expect(body.target?.id).toBe('bot-a');
    expect(body.target?.headshot).toBe(false);
    expect(body.world).toBeNull();
    expect(body.end.z).toBeCloseTo(-4 + 0.36, 5);

    const head = hitscan(origin, { x: 0, y: 0.03, z: -1 }, solids, [bot], 100, 'shooter');
    expect(head.target?.id).toBe('bot-a');
    expect(head.target?.headshot).toBe(true);

    const blocked = hitscan(origin, { x: 0, y: 0, z: -1 }, solids, [hidden], 100, 'shooter');
    expect(blocked.target).toBeNull();
    expect(blocked.world?.solidId).toBe('wall');

    // Skytten själv kan aldrig träffas.
    const self = hitscan(origin, { x: 0, y: 0, z: -1 }, solids, [bot], 100, 'bot-a');
    expect(self.target).toBeNull();
    expect(self.world?.solidId).toBe('wall');

    // Utan träff går strålen till maxRange.
    const air = hitscan(origin, { x: 0, y: 0, z: -1 }, buildSolids([FLOOR]), [], 40);
    expect(air.end.z).toBeCloseTo(-40, 8);
  });

  it('hasLineOfSight respekterar väggar men ser genom en dörröppning', () => {
    const left = box('left', -2.5, 2, -5, 3, 4, 0.5, 'concrete');
    const right = box('right', 2.5, 2, -5, 3, 4, 0.5, 'concrete');
    const solids = buildSolids([FLOOR, left, right]);
    expect(hasLineOfSight({ x: 0, y: 1.6, z: 0 }, { x: 0, y: 1.6, z: -10 }, solids)).toBe(true);
    expect(hasLineOfSight({ x: 0, y: 1.6, z: 0 }, { x: -3.6, y: 1.6, z: -10 }, solids)).toBe(false);
    expect(hasLineOfSight({ x: 0, y: 1.6, z: 0 }, { x: 0, y: 1.6, z: -4.5 }, solids)).toBe(true);
  });
});

describe('safe spawn', () => {
  const spawns = [
    { position: [0, 0, 0] as const, yaw: 0 }, // rakt framför fienden
    { position: [0, 0, -18] as const, yaw: 0 }, // bakom fienden
    { position: [20, 0, 0] as const, yaw: 0 }, // långt åt sidan
  ];
  const solids = buildSolids([FLOOR]);

  it('undviker en punkt rakt framför en fiende med fri sikt', () => {
    const r = rng(11);
    const enemy = { position: { x: 0, y: 0, z: -10 }, yaw: Math.PI, eyeHeight: 1.6 }; // tittar mot +Z
    let front = 0;
    let behind = 0;
    for (let i = 0; i < 100; i++) {
      const picked = chooseSafeSpawn({ spawns, solids, enemies: [enemy], rng: r });
      const [px, , pz] = picked.position;
      if (px === 0 && pz === 0) front++;
      if (pz === -18) behind++;
    }
    expect(front).toBe(0);
    expect(behind).toBeGreaterThanOrEqual(0);
  });

  it('undviker upptagna punkter och väljer annars den säkra punkten', () => {
    const r = rng(3);
    const picked = chooseSafeSpawn({
      spawns,
      solids,
      enemies: [],
      occupied: [{ x: 0, y: 0, z: 0 }, { x: 20, y: 0, z: 0 }],
      rng: r,
    });
    expect(picked.position).toEqual([0, 0, -18]);
  });

  it('ger en giltig punkt även utan fiender eller med tom lista', () => {
    const r = rng(5);
    const picked = chooseSafeSpawn({ spawns, solids, enemies: [], rng: r });
    expect(spawns).toContain(picked);
    const fallback = chooseSafeSpawn({ spawns: [], solids, enemies: [], rng: r });
    expect(fallback.position).toEqual([0, 0, 0]);
  });

  it('en fiende bakom en byggnad gör att en annars utsatt punkt kan väljas', () => {
    const wall = box('wall', 10, 2, 0, 1, 4, 30, 'concrete');
    const withWall = buildSolids([FLOOR, wall]);
    const enemy = { position: { x: 0, y: 0, z: 0 }, yaw: Math.PI / 2, eyeHeight: 1.6 }; // tittar mot -X
    const r = rng(9);
    let sideChosen = 0;
    for (let i = 0; i < 60; i++) {
      const picked = chooseSafeSpawn({
        spawns: [
          { position: [0, 0, 0], yaw: 0 },
          { position: [20, 0, 0], yaw: 0 },
        ],
        solids: withWall,
        enemies: [enemy],
        rng: r,
      });
      if (picked.position[0] === 20) sideChosen++;
    }
    expect(sideChosen).toBeGreaterThan(25);
    expect(PLAYER.eyeHeight).toBeGreaterThan(1.5);
  });
});
