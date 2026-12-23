/// <reference types="node" />
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HARBOR_AUTHORED_SPECS } from '../src/render/harbor-authored-layout';

/**
 * Blender-pipelinen: skripten i tools/ ska ha exporterat giltiga, lätta och
 * fasade GLB-modeller. Testet läser GLB-behållaren direkt (utan WebGL) och
 * vaktar triangelbudget, material, mått och frånvaro av inbäddade bilder.
 */

const ROOT = process.cwd();
const PUBLIC = join(ROOT, 'public');

interface GlbInfo {
  bytes: number;
  triangles: number;
  vertices: number;
  materials: string[];
  meshes: string[];
  images: number;
  textures: number;
  animations: number;
  size: [number, number, number];
  min: [number, number, number];
  max: [number, number, number];
}

function readGlb(rel: string): GlbInfo {
  const full = join(PUBLIC, rel);
  expect(existsSync(full), `${rel} saknas`).toBe(true);
  const buffer = readFileSync(full);
  expect(buffer.toString('ascii', 0, 4), `${rel}: magic`).toBe('glTF');
  expect(buffer.readUInt32LE(4), `${rel}: glTF-version`).toBe(2);
  expect(buffer.readUInt32LE(8), `${rel}: deklarerad längd`).toBe(buffer.length);
  const jsonLength = buffer.readUInt32LE(12);
  expect(buffer.toString('ascii', 16, 20), `${rel}: JSON-chunk`).toBe('JSON');
  const json = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength)) as {
    accessors?: Array<{ count: number; min?: number[]; max?: number[] }>;
    meshes?: Array<{ name?: string; primitives: Array<{ attributes: { POSITION: number }; indices?: number; mode?: number }> }>;
    materials?: Array<{ name?: string }>;
    images?: unknown[];
    textures?: unknown[];
    animations?: unknown[];
  };

  let triangles = 0;
  let vertices = 0;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const mesh of json.meshes ?? []) {
    for (const primitive of mesh.primitives) {
      const position = json.accessors?.[primitive.attributes.POSITION];
      expect(position, `${rel}: POSITION-accessor`).toBeDefined();
      const index = primitive.indices !== undefined ? json.accessors?.[primitive.indices] : null;
      vertices += position!.count;
      if ((primitive.mode ?? 4) === 4) triangles += (index ? index.count : position!.count) / 3;
      if (position!.min && position!.max && position!.min.length === 3 && position!.max.length === 3) {
        for (let i = 0; i < 3; i++) {
          min[i] = Math.min(min[i]!, position!.min[i]!);
          max[i] = Math.max(max[i]!, position!.max[i]!);
        }
      }
    }
  }
  for (const value of [...min, ...max]) expect(Number.isFinite(value), `${rel}: giltiga bounds`).toBe(true);
  expect(triangles, `${rel}: triangelantal`).toBeGreaterThan(0);
  expect(triangles % 1, `${rel}: hela trianglar`).toBe(0);
  return {
    bytes: statSync(full).size,
    triangles,
    vertices,
    materials: (json.materials ?? []).map((material) => material.name ?? ''),
    meshes: (json.meshes ?? []).map((mesh) => mesh.name ?? ''),
    images: json.images?.length ?? 0,
    textures: json.textures?.length ?? 0,
    animations: json.animations?.length ?? 0,
    size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
    min,
    max,
  };
}

interface Budget {
  maxTris: number;
  materialPrefix: string;
  maxBytes: number;
}

const WEAPON_SIGHTS: Record<string, Budget> = {
  'models/weapons/vk72-rear-sight.glb': { maxTris: 7_000, materialPrefix: 'Sight', maxBytes: 200_000 },
  'models/weapons/vk72-front-sight.glb': { maxTris: 8_000, materialPrefix: 'Sight', maxBytes: 200_000 },
  'models/weapons/rx7-scope.glb': { maxTris: 30_000, materialPrefix: 'Scope', maxBytes: 800_000 },
};

const HARBOR_PROPS: Record<string, Budget> = {
  'models/props/harbor/corrugated-barrier.glb': { maxTris: 2_500, materialPrefix: 'HarborBarrier', maxBytes: 120_000 },
  'models/props/harbor/supply-crate.glb': { maxTris: 2_000, materialPrefix: 'HarborCrate', maxBytes: 120_000 },
  'models/props/harbor/cable-drum.glb': { maxTris: 2_500, materialPrefix: 'HarborDrum', maxBytes: 120_000 },
  'models/props/harbor/scrap-pile.glb': { maxTris: 2_500, materialPrefix: 'HarborScrap', maxBytes: 120_000 },
};

describe('Blender-pipelinen — siktes-GLB', () => {
  it('har skript och exporterade, rena siktesmodeller utan texturer', () => {
    for (const script of ['tools/blender_weapon_sights.py', 'tools/generate_harbor_props.py', 'tools/blender_harbor_common.py']) {
      expect(existsSync(join(ROOT, script)), script).toBe(true);
      expect(statSync(join(ROOT, script)).size).toBeGreaterThan(2_000);
    }
    for (const [rel, budget] of Object.entries(WEAPON_SIGHTS)) {
      const info = readGlb(rel);
      expect(info.triangles, `${rel}: detaljrikedom`).toBeGreaterThan(1_000);
      expect(info.triangles, `${rel}: triangelbudget`).toBeLessThanOrEqual(budget.maxTris);
      expect(info.bytes, `${rel}: filstorlek`).toBeLessThanOrEqual(budget.maxBytes);
      expect(info.materials.length, `${rel}: material`).toBeGreaterThanOrEqual(3);
      for (const name of info.materials) expect(name, `${rel}: materialnamn`).toMatch(new RegExp(`^${budget.materialPrefix}`));
      expect(info.images, `${rel}: inga inbäddade bilder`).toBe(0);
      expect(info.textures, `${rel}: inga texturer`).toBe(0);
      expect(info.animations, `${rel}: inga animationer`).toBe(0);
      expect(info.meshes.length, `${rel}: en samlad mesh`).toBe(1);
    }
  });

  it('håller vapensiktens mått och siktlinje inom riggens lokala rum', () => {
    const rear = readGlb('models/weapons/vk72-rear-sight.glb');
    // Ringens öppning ligger i origin; låg bas under ringen och diskret vindratt.
    expect(rear.size[0]).toBeGreaterThan(0.055);
    expect(rear.size[0]).toBeLessThan(0.075);
    expect(rear.size[1]).toBeGreaterThan(0.065);
    expect(rear.size[1]).toBeLessThan(0.095);
    expect(rear.size[2]).toBeGreaterThan(0.035);
    expect(rear.size[2]).toBeLessThan(0.06);
    expect(rear.min[1]).toBeLessThan(-0.04);

    const front = readGlb('models/weapons/vk72-front-sight.glb');
    expect(front.size[1]).toBeGreaterThan(0.1);
    expect(front.size[1]).toBeLessThan(0.14);
    expect(front.min[1]).toBeLessThan(-0.08);

    const scope = readGlb('models/weapons/rx7-scope.glb');
    // 30 mm tub men ~71 mm klockor, solskydd + okular, längd ca 50 cm.
    expect(scope.size[0]).toBeGreaterThan(0.08);
    expect(scope.size[0]).toBeLessThan(0.12);
    expect(scope.size[1]).toBeGreaterThan(0.08);
    expect(scope.size[1]).toBeLessThan(0.12);
    expect(scope.size[2]).toBeGreaterThan(0.45);
    expect(scope.size[2]).toBeLessThan(0.55);
    expect(scope.min[2]).toBeLessThan(-0.27);
    expect(scope.max[2]).toBeGreaterThan(0.19);
    expect(scope.materials).toContain('ScopeLens');
    expect(scope.materials).toContain('ScopeCoating');
  });
});

describe('Blender-pipelinen — hamnprops-GLB', () => {
  it('har fyra lätta, fasade och texturfria hamnprops med rätt material', () => {
    let totalTris = 0;
    let totalBytes = 0;
    for (const [rel, budget] of Object.entries(HARBOR_PROPS)) {
      const info = readGlb(rel);
      totalTris += info.triangles;
      totalBytes += info.bytes;
      expect(info.triangles, `${rel}: detaljrikedom`).toBeGreaterThan(800);
      expect(info.triangles, `${rel}: triangelbudget`).toBeLessThanOrEqual(budget.maxTris);
      expect(info.bytes, `${rel}: filstorlek`).toBeLessThanOrEqual(budget.maxBytes);
      expect(info.materials.length, `${rel}: material`).toBeGreaterThanOrEqual(3);
      for (const name of info.materials) expect(name, `${rel}: materialnamn`).toMatch(new RegExp(`^${budget.materialPrefix}`));
      expect(info.images, `${rel}: inga inbäddade bilder`).toBe(0);
      expect(info.textures, `${rel}: inga texturer`).toBe(0);
      expect(info.animations, `${rel}: inga animationer`).toBe(0);
      expect(info.min[1], `${rel}: foten på marken`).toBeGreaterThanOrEqual(-0.01);
      expect(info.min[1], `${rel}: foten på marken`).toBeLessThan(0.06);
    }
    expect(totalTris, 'samlad triangelbudget för alla fyra props').toBeLessThan(7_000);
    expect(totalBytes, 'samlad filstorlek').toBeLessThan(400_000);
  });

  it('matchar varje GLB mot sin layout-specifikation (fil, fotavtryck, höjd)', () => {
    for (const [kind, spec] of Object.entries(HARBOR_AUTHORED_SPECS)) {
      const info = readGlb(spec.file);
      const tolerance = 0.16;
      expect(Math.abs(info.size[0] - spec.footprint[0]), `${kind}: bredd`).toBeLessThan(spec.footprint[0] * tolerance);
      expect(Math.abs(info.size[2] - spec.footprint[1]), `${kind}: djup`).toBeLessThan(spec.footprint[1] * tolerance);
      expect(Math.abs(info.size[1] - spec.height), `${kind}: höjd`).toBeLessThan(Math.max(0.08, spec.height * tolerance));
      expect(spec.statusKey).toMatch(/^model:harbor-prop:[a-z-]+$/);
    }
  });
});
