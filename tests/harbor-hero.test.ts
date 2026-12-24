import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { HARBOR_01 } from '../src/data/maps/harbor-01';
import {
  HARBOR_HERO_BOLLARDS,
  HARBOR_HERO_CABINETS,
  HARBOR_HERO_CONDUITS,
  HARBOR_HERO_COUNTS,
  HARBOR_HERO_CRANES,
  HARBOR_HERO_LAYOUT,
  HARBOR_HERO_MAX_DRAW_CALLS,
  HARBOR_HERO_PALLETS,
  HARBOR_HERO_SHIPS,
  HARBOR_HERO_SPECS,
  HARBOR_SEA_Y,
  type HarborHeroKind,
} from '../src/data/maps/harbor-01/harbor-hero-anchors';
import { HARBOR_HERO_STATS } from '../src/render/harbor-hero-props';

/**
 * Harborfront 01 v2 – de Blender-byggda hero-propsen: deklarativ layout,
 * säker placering i kajens fickor, kranar/fartyg i havet och en låg
 * draw-call-budget. Själva GLB-budgetarna (trianglar, material, bilder) vaktas
 * i blender-assets.test.ts; här kontrolleras placering och integration.
 */

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');
const boxes = HARBOR_01.boxes;
const waypoints = HARBOR_01.waypoints ?? [];

/** Avstånd från (x,z) till närmaste solida box i kroppshöjd; golv och kuliss räknas inte. */
function solidGap(x: number, z: number): number {
  let best = Infinity;
  for (const box of boxes) {
    if (box.solid === false || box.role === 'floor' || box.id.startsWith('skyline-')) continue;
    const lo = box.position[1] - box.size[1] / 2;
    const hi = box.position[1] + box.size[1] / 2;
    if (hi <= 0.12 || lo >= 1.2) continue;
    const dx = Math.max(Math.abs(x - box.position[0]) - box.size[0] / 2, 0);
    const dz = Math.max(Math.abs(z - box.position[2]) - box.size[2] / 2, 0);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

function waypointGap(x: number, z: number): number {
  let best = Infinity;
  for (const wp of waypoints) best = Math.min(best, Math.hypot(wp.position[0] - x, wp.position[2] - z));
  return best;
}

function footprintSamples(x: number, z: number, hw: number, hd: number, yaw: number): Array<[number, number]> {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= 6; i++) {
    for (let j = 0; j <= 6; j++) {
      const u = -hw + (2 * hw * i) / 6;
      const v = -hd + (2 * hd * j) / 6;
      out.push([x + u * c + v * s, z - u * s + v * c]);
    }
  }
  return out;
}

describe('harbor-hero — Blender-lagret i Harborfront 01', () => {
  it('har sex deklarerade GLB-typer och en komplett, unik layout', () => {
    const kinds = Object.keys(HARBOR_HERO_SPECS) as HarborHeroKind[];
    expect(kinds).toHaveLength(6);
    expect(HARBOR_HERO_LAYOUT).toHaveLength(28);
    expect(HARBOR_HERO_STATS.instances).toBe(HARBOR_HERO_LAYOUT.length);
    expect(HARBOR_HERO_CRANES).toHaveLength(2);
    expect(HARBOR_HERO_SHIPS).toHaveLength(2);
    expect(HARBOR_HERO_BOLLARDS).toHaveLength(5);
    expect(HARBOR_HERO_PALLETS).toHaveLength(10);
    expect(HARBOR_HERO_CABINETS).toHaveLength(3);
    expect(HARBOR_HERO_CONDUITS).toHaveLength(6);
    const ids = HARBOR_HERO_LAYOUT.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const statuses = kinds.map((kind) => HARBOR_HERO_SPECS[kind].statusKey);
    expect(new Set(statuses).size).toBe(kinds.length);
    for (const kind of kinds) {
      const spec = HARBOR_HERO_SPECS[kind];
      expect(spec.file).toMatch(/^models\/harbor-hero\/[a-z-]+\.glb$/);
      expect(spec.statusKey).toMatch(/^model:harbor-hero:[a-z-]+$/);
      expect(existsSync(join(ROOT, 'public', spec.file)), spec.file).toBe(true);
      expect(readFileSync(join(ROOT, 'public', spec.file)).subarray(0, 4).toString('ascii')).toBe('glTF');
      expect(HARBOR_HERO_COUNTS[kind]).toBe(HARBOR_HERO_LAYOUT.filter((p) => p.kind === kind).length);
    }
    for (const p of HARBOR_HERO_LAYOUT) {
      for (const v of [p.x, p.y, p.z, p.yaw, p.scale]) expect(Number.isFinite(v), p.id).toBe(true);
      expect(p.scale).toBeGreaterThan(0.7);
      expect(p.scale).toBeLessThanOrEqual(1.1);
    }
    expect(HARBOR_HERO_MAX_DRAW_CALLS).toBeLessThanOrEqual(32);
    // Verifiera att faktiska primitivmaterial över alla sex GLB:er ryms i budgeten.
    let totalPrimitives = 0;
    for (const kind of kinds) {
      const buf = readFileSync(join(ROOT, 'public', HARBOR_HERO_SPECS[kind].file));
      const jsonLen = buf.readUInt32LE(12);
      const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen)) as {
        meshes?: Array<{ primitives: unknown[] }>;
      };
      for (const mesh of gltf.meshes ?? []) totalPrimitives += mesh.primitives.length;
    }
    expect(totalPrimitives).toBeLessThanOrEqual(HARBOR_HERO_MAX_DRAW_CALLS);
  });

  it('placerar kranar och fartyg i havet norr om den öppna kajen', () => {
    for (const crane of HARBOR_HERO_CRANES) {
      expect(crane.z).toBeLessThan(-60);
      expect(Math.abs(crane.x)).toBeLessThan(40);
      expect(crane.y).toBeGreaterThanOrEqual(0);
    }
    const cranes = HARBOR_HERO_CRANES.map((c) => `${c.x},${c.z}`).sort();
    expect(new Set(cranes).size).toBe(2);
    for (const ship of HARBOR_HERO_SHIPS) {
      expect(ship.z).toBeLessThan(-90);
      const waterline = HARBOR_HERO_SPECS[ship.kind].waterline!;
      // Vattenlinjen ska ligga i havsytan, inte flyta eller sjunka.
      expect(Math.abs(ship.y + waterline - HARBOR_SEA_Y), ship.id).toBeLessThan(0.02);
      expect(ship.z).toBeLessThan(HARBOR_HERO_CRANES[0]!.z);
    }
  });

  it('ställer slitna pallar, pollare och elskåp säkert i kajens fickor', () => {
    for (const p of [...HARBOR_HERO_PALLETS]) {
      expect(p.z).toBeLessThan(-46.4);
      expect(Math.abs(p.x)).toBeLessThan(31.5);
      expect(waypointGap(p.x, p.z), `${p.id} nära waypoint`).toBeGreaterThan(3.6);
      const halfX = (HARBOR_HERO_SPECS[p.kind].footprint[0] * p.scale) / 2;
      const halfZ = (HARBOR_HERO_SPECS[p.kind].footprint[1] * p.scale) / 2;
      for (const [x, z] of footprintSamples(p.x, p.z, halfX, halfZ, p.yaw)) {
        expect(solidGap(x, z), `${p.id} krockar med solid box`).toBeGreaterThan(-0.02);
      }
    }
    for (const b of HARBOR_HERO_BOLLARDS) {
      expect(b.z).toBeLessThan(-46.9);
      expect(b.z).toBeGreaterThan(-47.7);
      expect(Math.abs(b.x)).toBeLessThan(31);
      expect(waypointGap(b.x, b.z), `${b.id} nära waypoint`).toBeGreaterThan(4);
      for (const [x, z] of footprintSamples(b.x, b.z, 0.55 * b.scale, 0.55 * b.scale, b.yaw)) {
        expect(solidGap(x, z), `${b.id} krockar med solid box`).toBeGreaterThan(-0.01);
      }
    }
    for (const cab of HARBOR_HERO_CABINETS) {
      const halfX = (HARBOR_HERO_SPECS[cab.kind].footprint[0] * cab.scale) / 2;
      const halfZ = (HARBOR_HERO_SPECS[cab.kind].footprint[1] * cab.scale) / 2;
      for (const [x, z] of footprintSamples(cab.x, cab.z, halfX, halfZ, cab.yaw)) {
        expect(solidGap(x, z), `${cab.id} krockar med solid box`).toBeGreaterThan(-0.02);
      }
      if (cab.z < -40) expect(waypointGap(cab.x, cab.z)).toBeGreaterThan(3.5);
    }
  });

  it('fäster rörskenorna på murar, fasad och torn utan att hamna i luften', () => {
    const pier = HARBOR_HERO_CONDUITS.filter((p) => p.z < -40);
    expect(pier).toHaveLength(2);
    for (const p of pier) {
      expect(Math.abs(p.x)).toBeGreaterThan(32.2);
      expect(Math.abs(p.x)).toBeLessThan(46.3);
      expect(p.z).toBeGreaterThan(-48.06);
      expect(p.z).toBeLessThan(-47.9);
      expect(p.y).toBeGreaterThan(4.5);
      expect(p.y).toBeLessThan(6.0);
      expect(p.yaw).toBe(0);
    }
    const workshop = HARBOR_HERO_CONDUITS.filter((p) => Math.abs(p.z + 21.79) < 0.1);
    expect(workshop).toHaveLength(2);
    for (const p of workshop) {
      expect(p.yaw).toBe(0);
      expect(p.x).toBeGreaterThan(22);
      expect(p.x).toBeLessThan(40);
      expect(p.y).toBeGreaterThan(2.8);
      expect(p.y).toBeLessThan(3.8);
    }
    const hotel = HARBOR_HERO_CONDUITS.find((p) => p.id === 'hero-conduit-hotel')!;
    expect(hotel.x).toBeCloseTo(-19.81, 2);
    expect(hotel.yaw).toBeCloseTo(Math.PI / 2, 6);
    const tower = HARBOR_HERO_CONDUITS.find((p) => p.id === 'hero-conduit-tower')!;
    expect(tower.z).toBeCloseTo(23.78, 2);
    expect(tower.yaw).toBeCloseTo(Math.PI, 6);
  });

  it('är deklarativt, deterministiskt och instansierar per material', () => {
    const anchor = read('src/data/maps/harbor-01/harbor-hero-anchors.ts');
    expect(anchor).not.toMatch(/from ['"]three|Math\.random/);
    const renderer = read('src/render/harbor-hero-props.ts');
    expect(renderer).toContain('createHarborHeroProps(scene: THREE.Scene, map: MapDefinition)');
    expect(renderer).toContain('new THREE.InstancedMesh');
    expect(renderer).toContain('GLTFLoader');
    expect(renderer).toContain('assetStatus.set(spec.statusKey');
    expect(renderer).not.toContain('Math.random');
    expect(renderer).toContain('dispose(): void');
    const life = read('src/render/world-life.ts');
    expect(life).toContain('createHarborHeroProps');
    expect(life).toContain('harborHero.update(time)');
    expect(life).toContain('harborHero.dispose()');
    expect(HARBOR_HERO_LAYOUT.some((p) => /overcast|dressing/.test(p.id))).toBe(false);
  });
});
