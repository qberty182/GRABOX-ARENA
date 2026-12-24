import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HARBOR_01 } from '../src/data/maps/harbor-01';
import {
  bollards,
  chainRails,
  conduitDrops,
  conduitRuns,
  dressingSigns,
  drums,
  electricalCabinets,
  hawserSpans,
  lifebuoys,
  nordicTrees,
  overWallHawsers,
  palletStacks,
  puddleRipples,
  ropeCoils,
} from '../src/data/maps/harbor-01/overcast-dressing-anchors';
import { HARBOR_PROP_PLACEMENTS, PROP_LOOK, PROP_SPECS } from '../src/render/asset-prop-layout';
import { Parts, populateBackdrop } from '../src/render/overcast-backdrop-structures';
import { buildBollards, buildCabinets, buildConduits, buildHawsers, createPropBatch } from '../src/render/overcast-props-fixtures';
import { buildChainRails, buildDrums, buildLifebuoys, buildPalletStacks } from '../src/render/overcast-props-quay';
import { SIGN_ATLAS_COLS, SIGN_ATLAS_ROWS, signAtlasCell } from '../src/render/overcast-props-signs';

/**
 * Mulen nordisk hamn – dekorlagret: pollare, tampar, elskåp, skyltar, pallar,
 * tunnor, livbojar, kättingar, vatten, nordiska träd och fjärransilhuetter.
 * Allt är dekoration: layouten ska hålla sig i kajens fickor, lämna waypoints,
 * spawns och solida boxar fria och aldrig ändra kartans kollision.
 */

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');
const solids = HARBOR_01.boxes.filter((b) => b.solid !== false && b.role !== 'floor' && !b.id.startsWith('skyline-'));
const waypoints = HARBOR_01.waypoints ?? [];

/** Avstånd från en punkt till närmaste solida kartbox (y-intervall 0,12–1,2 m). */
function solidGap(x: number, z: number): number {
  let best = Infinity;
  for (const b of solids) {
    const lo = b.position[1] - b.size[1] / 2;
    const hi = b.position[1] + b.size[1] / 2;
    if (hi <= 0.12 || lo >= 1.2) continue;
    const dx = Math.max(Math.abs(x - b.position[0]) - b.size[0] / 2, 0);
    const dz = Math.max(Math.abs(z - b.position[2]) - b.size[2] / 2, 0);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

/** Närmaste solida box (id + avstånd) – bra felmeddelande vid layoutkontroll. */
function nearestSolid(x: number, z: number): string {
  let best = Infinity;
  let name = '';
  for (const b of solids) {
    const lo = b.position[1] - b.size[1] / 2;
    const hi = b.position[1] + b.size[1] / 2;
    if (hi <= 0.12 || lo >= 1.2) continue;
    const dx = Math.max(Math.abs(x - b.position[0]) - b.size[0] / 2, 0);
    const dz = Math.max(Math.abs(z - b.position[2]) - b.size[2] / 2, 0);
    const d = Math.hypot(dx, dz);
    if (d < best) {
      best = d;
      name = b.id;
    }
  }
  return `${name} (${best.toFixed(2)} m)`;
}

function waypointGap(x: number, z: number): number {
  let best = Infinity;
  for (const wp of waypoints) best = Math.min(best, Math.hypot(wp.position[0] - x, wp.position[2] - z));
  return best;
}

/** Hörnpunkter + kantprover på en roterad rektangel (pallars fotavtryck). */
function footprintSamples(x: number, z: number, hw: number, hd: number, yaw: number): Array<[number, number]> {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= 6; i++) {
    for (let j = 0; j <= 6; j++) {
      if (i > 0 && i < 6 && j > 0 && j < 6 && (i + j) % 2 === 1) continue;
      const u = -hw + (2 * hw * i) / 6;
      const v = -hd + (2 * hd * j) / 6;
      out.push([x + u * c + v * s, z - u * s + v * c]);
    }
  }
  return out;
}

const floorPoints: Array<{ id: string; x: number; z: number }> = [
  ...bollards.map((b) => ({ id: b.id, x: b.x, z: b.z })),
  ...drums.map((d) => ({ id: d.id, x: d.x, z: d.z })),
  ...ropeCoils.map((c) => ({ id: c.id, x: c.x, z: c.z })),
];

describe('overcast-dressing — deklarativa ankare', () => {
  it('har unika id:n och finita, rimliga koordinater för all dekor', () => {
    const ids = [
      ...bollards, ...hawserSpans, ...overWallHawsers, ...ropeCoils, ...electricalCabinets,
      ...conduitRuns, ...conduitDrops, ...dressingSigns, ...palletStacks, ...drums, ...lifebuoys,
      ...chainRails, ...puddleRipples, ...nordicTrees,
    ].map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^[a-z0-9-]+$/.test(id))).toBe(true);
  });

  it('placerar pollare, tampar, tunnor och pallar i kajens fickor – inte i stråk', () => {
    expect(bollards).toHaveLength(8);
    expect(bollards.map((b) => b.x)).toEqual(expect.arrayContaining([-42, -30, -17.2, -6, 6, 17.2, 30, 42]));
    for (const b of bollards) {
      expect(b.z).toBeLessThan(-46.9);
      expect(b.z).toBeGreaterThan(-47.7);
      expect(Math.abs(b.x)).toBeLessThan(43);
      expect(solidGap(b.x, b.z)).toBeGreaterThan(0.24);
      expect(waypointGap(b.x, b.z)).toBeGreaterThan(4);
    }
    expect(hawserSpans.length).toBeGreaterThanOrEqual(5);
    for (const span of hawserSpans) {
      const from = bollards.find((b) => Math.abs(b.x - span.fromX) < 0.01 && Math.abs(b.z - span.fromZ) < 0.01);
      const to = bollards.find((b) => Math.abs(b.x - span.toX) < 0.01 && Math.abs(b.z - span.toZ) < 0.01);
      expect(from, `${span.id}: saknar pollare`).toBeDefined();
      expect(to, `${span.id}: saknar pollare`).toBeDefined();
      expect(span.sag).toBeGreaterThan(0.1);
      expect(span.sag).toBeLessThan(0.7);
    }
    expect(overWallHawsers).toHaveLength(2);
    for (const line of overWallHawsers) {
      expect(line.points.length).toBeGreaterThanOrEqual(8);
      // Tamparna ska gå upp över muren (y > 6,2) och ned på sjösidan (z < −48,2).
      expect(Math.max(...line.points.map((p) => p[1]))).toBeGreaterThan(6.3);
      expect(Math.min(...line.points.map((p) => p[2]))).toBeLessThan(-48.2);
    }
    expect(ropeCoils).toHaveLength(4);
    for (const c of ropeCoils) {
      expect(c.z).toBeLessThan(-46.2);
      expect(solidGap(c.x, c.z) - (c.radius + 0.06)).toBeGreaterThan(0.02);
      expect(waypointGap(c.x, c.z)).toBeGreaterThan(4);
    }
    expect(palletStacks.length).toBeGreaterThanOrEqual(4);
    for (const p of palletStacks) {
      expect(p.z).toBeLessThan(-46.8);
      expect(solidGap(p.x, p.z) - 0.56).toBeGreaterThan(0.05);
      expect(waypointGap(p.x, p.z)).toBeGreaterThan(4);
      for (const [x, z] of footprintSamples(p.x, p.z, 0.64, 0.54, p.yaw)) {
        expect(solidGap(x, z), `pall ${p.id} krockar med solid box`).toBeGreaterThan(0.02);
      }
    }
    expect(drums.length).toBeGreaterThanOrEqual(8);
    for (const d of drums) {
      expect(d.z).toBeLessThan(-46.2);
      expect(['blue', 'rust']).toContain(d.kind);
      expect(solidGap(d.x, d.z) - 0.31).toBeGreaterThan(0.02);
      expect(waypointGap(d.x, d.z)).toBeGreaterThan(4);
    }
    // Inga botten-/däckprops står mitt i någon waypoint-korridor (z > −46,2 är fritt).
    for (const p of floorPoints) {
      expect(p.z, `${p.id} står för långt söderut`).toBeLessThan(-46.2);
      expect(waypointGap(p.x, p.z), `${p.id} står nära en waypoint`).toBeGreaterThan(4);
    }
    // Kättingräckena hör till kajens hörn, inte till mittgången.
    expect(chainRails.length).toBeGreaterThanOrEqual(2);
    for (const rail of chainRails) {
      for (const [x, z] of [[rail.x0, rail.z0], [rail.x1, rail.z1]] as const) {
        expect(Math.abs(x)).toBeGreaterThan(46.5);
        expect(z).toBeLessThan(-45.5);
        expect(solidGap(x, z)).toBeGreaterThan(0.3);
      }
    }
  });

  it('sätter elskåp, konduktörer och skyltar på murarna utan att gå genom dem', () => {
    expect(electricalCabinets.length).toBeGreaterThanOrEqual(5);
    for (const cab of electricalCabinets) {
      expect(cab.width).toBeGreaterThan(0.5);
      expect(cab.height).toBeGreaterThanOrEqual(1.0);
      expect(cab.height).toBeLessThanOrEqual(1.6);
      if (Math.abs(cab.rotationY) < 0.01 && cab.z < -40) {
        // Norra muren: baksidan ska ligga inom 6 cm från murlivets z = −48,0.
        expect(Math.abs(cab.z - cab.depth / 2 + 48.0)).toBeLessThan(0.06);
      } else if (Math.abs(cab.rotationY) < 0.01) {
        // Verkstadsfasaden: z = −21,82.
        expect(Math.abs(cab.z - cab.depth / 2 + 21.82)).toBeLessThan(0.06);
      } else {
        // Hotellets östfasad: x = −19,82, front mot +X.
        expect(Math.abs(cab.x - cab.depth / 2 + 19.82)).toBeLessThan(0.06);
      }
    }
    expect(conduitDrops.length).toBeGreaterThanOrEqual(3);
    expect(conduitRuns.length % 3).toBe(0);
    for (const run of conduitRuns) {
      expect(run.y).toBeGreaterThanOrEqual(3.3);
      expect(run.y).toBeLessThanOrEqual(3.7);
      expect(run.x0).toBeGreaterThanOrEqual(-47);
      expect(run.x1).toBeLessThanOrEqual(47);
      expect(run.z).toBeLessThan(-47.6);
      expect(['steel', 'copper']).toContain(run.material);
    }
    for (const drop of conduitDrops) expect(drop.y1).toBeGreaterThan(drop.y0);

    const texts = dressingSigns.map((s) => s.text);
    for (const required of ['DANGER · HIGH VOLTAGE', 'QUAY EDGE · NO ACCESS', 'SLIPPERY WHEN WET', 'HARD HAT AREA']) {
      expect(texts, `skylt saknas: ${required}`).toContain(required);
    }
    expect(dressingSigns.length).toBeLessThanOrEqual(SIGN_ATLAS_COLS * SIGN_ATLAS_ROWS);
    for (const sign of dressingSigns) {
      expect(/[åäöÅÄÖ]/.test(sign.text + sign.subtext), `${sign.id} innehåller svenska tecken`).toBe(false);
      expect(sign.subtext.length).toBeGreaterThan(5);
      expect(sign.width).toBeGreaterThan(0.6);
      expect(sign.width).toBeLessThan(1.8);
      expect(Number.isFinite(sign.rotationY)).toBe(true);
      expect(sign.position[1]).toBeGreaterThan(1.8);
      expect(sign.position[1]).toBeLessThan(4.6);
    }
    const cells = dressingSigns.map((_, i) => signAtlasCell(i));
    expect(new Set(cells.map((c) => `${c.u0},${c.v0}`)).size).toBe(cells.length);
    for (const c of cells) {
      expect(c.u0).toBeGreaterThanOrEqual(0);
      expect(c.u1).toBeLessThanOrEqual(1);
      expect(c.v0).toBeGreaterThanOrEqual(0);
      expect(c.v1).toBeLessThanOrEqual(1);
    }
    // Livbojar och skyltar sitter på norra muren (z ≈ −47,9).
    for (const b of lifebuoys) {
      expect(b.z).toBeLessThan(-47.8);
      expect(b.z).toBeGreaterThan(-47.95);
      expect(b.y).toBeGreaterThan(1.9);
      expect(b.y).toBeLessThan(2.6);
    }
    const wallSigns = dressingSigns.filter((s) => s.position[2] < -47);
    expect(wallSigns.length).toBeGreaterThanOrEqual(3);
    for (const s of wallSigns) expect(s.position[2]).toBeGreaterThan(-48.0);
  });

  it('ersätter de 15 palmerna med nordiska träd på samma/valda fotavtryck', () => {
    const palmPositions: readonly (readonly [number, number])[] = [
      [-21.8, 12.2], [21.6, 12.0], [-31.0, 46.35], [12.5, 46.45], [-14.0, -46.0], [40.0, -46.0],
      [-46.0, 26.0], [46.0, -33.0], [-24.4, 18.4], [25.4, 16.2], [34.0, 42.3], [-33.8, 42.4],
      [43.6, 43.4], [-43.6, 43.8], [-34.2, -40.2],
    ];
    expect(nordicTrees).toHaveLength(palmPositions.length);
    const actual = nordicTrees.map((t) => `${t.x.toFixed(1)},${t.z.toFixed(1)}`).sort();
    const expected = palmPositions.map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).sort();
    expect(actual).toEqual(expected);
    expect(nordicTrees.filter((t) => t.species === 'pine').length).toBeGreaterThanOrEqual(5);
    expect(nordicTrees.filter((t) => t.species === 'spruce').length).toBeGreaterThanOrEqual(5);
    for (const t of nordicTrees) {
      expect(t.height).toBeGreaterThanOrEqual(7);
      expect(t.height).toBeLessThanOrEqual(9.5);
      expect(Math.abs(t.lean)).toBeLessThanOrEqual(0.95);
      expect(waypointGap(t.x, t.z)).toBeGreaterThan(2.5);
      // 0,55 m räcker för stam + rotutbredning (≈0,4 m) med marginal; kronan sitter högre.
      expect(solidGap(t.x, t.z), `${t.id} (${t.x}, ${t.z}) nära ${nearestSolid(t.x, t.z)}`).toBeGreaterThan(0.55);
    }
    expect(puddleRipples).toHaveLength(3);
    for (const p of puddleRipples) expect(Math.hypot(p.x, p.z)).toBeGreaterThan(5);
  });
});

describe('overcast-dressing — layout, geometri och integration', () => {
  it('har tagit bort palmen ur PropKind/PROP_SPECS/layouten men lämnar GLB-filen kvar', () => {
    expect('palm' in PROP_SPECS).toBe(false);
    expect(Object.keys(PROP_SPECS).length).toBe(5);
    expect(HARBOR_PROP_PLACEMENTS.some((p) => (p.kind as string) === 'palm')).toBe(false);
    expect(HARBOR_PROP_PLACEMENTS).toHaveLength(58);
    for (const p of HARBOR_PROP_PLACEMENTS) {
      expect(Object.keys(PROP_SPECS)).toContain(p.kind);
      expect(Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.yaw)).toBe(true);
      expect(Math.abs(p.x)).toBeLessThan(48);
      expect(Math.abs(p.z)).toBeLessThan(48);
    }
    expect(existsSync(join(ROOT, 'public/models/props/palm-tree.glb'))).toBe(true);
    // Nedkyld, regnvåt palett för Quaternius-propsen.
    expect(PROP_LOOK.Wood?.color).toBe(0x6f5a45);
    expect(PROP_LOOK.DarkWood?.color).toBe(0x46372a);
    expect(PROP_LOOK.Metal?.color).toBe(0x626c73);
    expect(PROP_LOOK.Red?.color).toBe(0x843d33);
    expect(PROP_LOOK['DarkGrey.001']?.color).toBe(0x343b42);
  });

  it('kan slå ihop alla props till giltiga geometrier per material (deterministiskt)', () => {
    const build = (): Map<string, { count: number; bbox: number[] }> => {
      const batch = createPropBatch();
      buildBollards(batch, bollards);
      buildHawsers(batch, hawserSpans, overWallHawsers, ropeCoils);
      buildCabinets(batch, electricalCabinets);
      buildConduits(batch, conduitRuns, conduitDrops);
      buildPalletStacks(batch, palletStacks);
      buildDrums(batch, drums);
      buildLifebuoys(batch, lifebuoys);
      buildChainRails(batch, chainRails);
      const out = new Map<string, { count: number; bbox: number[] }>();
      for (const key of ['iron', 'rust', 'steel', 'copper', 'wood', 'tarp', 'blue', 'rope', 'buoy', 'led'] as const) {
        const list = batch.get(key);
        expect(list, `materialet ${key} saknas`).toBeDefined();
        const merged = mergeGeometries(list!, false);
        expect(merged, `kunde inte slå ihop ${key}`).not.toBeNull();
        merged!.computeBoundingBox();
        const pos = merged!.getAttribute('position');
        out.set(key, {
          count: pos.count,
          bbox: [...(merged!.boundingBox?.min.toArray() ?? []), ...(merged!.boundingBox?.max.toArray() ?? [])].map((v) => +v.toFixed(3)),
        });
        for (const g of list!) g.dispose();
        merged!.dispose();
      }
      return out;
    };
    const a = build();
    const b = build();
    expect(a.get('iron')!.count).toBeGreaterThan(3000);
    expect(a.get('rope')!.count).toBeGreaterThan(1000);
    expect(a.get('led')!.count).toBe(electricalCabinets.length * 63); // 8×6-segmentsfär = 63 hörn per LED
    for (const [key, value] of a) {
      expect(b.get(key), `andra bygget saknar ${key}`).toEqual(value);
      for (const v of value.bbox) expect(Number.isFinite(v)).toBe(true);
    }
    // Tyngre dekoren är i världskoordinater och håller sig inom kajen/spelplanen.
    const iron = a.get('iron')!.bbox;
    expect(iron[0]).toBeGreaterThan(-48.5);
    expect(iron[3]).toBeLessThan(48.5);
  });

  it('bygger backdrop-batchen till giltiga, icke-tomma material (deterministiskt)', () => {
    const build = (): Map<string, { count: number; bbox: number[] }> => {
      const P = new Parts();
      populateBackdrop(P);
      const out = new Map<string, { count: number; bbox: number[] }>();
      for (const [key, list] of P.lists) {
        const merged = mergeGeometries(list, false);
        expect(merged, `kunde inte slå ihop backdrop:${key}`).not.toBeNull();
        merged!.computeBoundingBox();
        out.set(key, {
          count: merged!.getAttribute('position').count,
          bbox: [...(merged!.boundingBox?.min.toArray() ?? []), ...(merged!.boundingBox?.max.toArray() ?? [])].map((v) => +v.toFixed(3)),
        });
        for (const g of list) g.dispose();
        merged!.dispose();
      }
      return out;
    };
    const a = build();
    const b = build();
    for (const key of ['steel', 'steelLight', 'accent', 'brick', 'plaster', 'roof', 'white', 'hull', 'window', 'beacon']) {
      expect(a.has(key), `backdrop saknar material ${key}`).toBe(true);
      expect(a.get(key)!.count).toBeGreaterThan(60);
      expect(b.get(key)).toEqual(a.get(key));
    }
    expect(a.get('window')!.count).toBeGreaterThan(2500);
    expect(a.get('beacon')!.count).toBeGreaterThan(300);
    // Allt som ligger under murens höjd (y < 7) ska stå utanför den spelbara rutan.
    const P = new Parts();
    populateBackdrop(P);
    let lowInside = 0;
    for (const list of P.lists.values()) {
      for (const g of list) {
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          if (y < 7 && Math.abs(x) < 55 && z > -55 && z < 55) lowInside += 1;
        }
        g.dispose();
      }
    }
    expect(lowInside, 'kulissgeometri under murens höjd inne på spelplanen').toBe(0);
    // Och silhuetterna når ut över hela norra/östra/västra horisonten.
    const steel = a.get('steel')!.bbox;
    expect(steel[0]).toBeLessThan(-70);
    expect(steel[3]).toBeGreaterThan(70);
    expect(steel[2]).toBeLessThan(-90);
  });

  it('är deterministiskt, utan externa assets, och håller varje fil under 300 rader', () => {
    const files = [
      'src/render/overcast-props.ts', 'src/render/overcast-props-fixtures.ts', 'src/render/overcast-props-quay.ts',
      'src/render/overcast-props-signs.ts', 'src/render/overcast-props-textures.ts', 'src/render/overcast-water.ts',
      'src/render/overcast-backdrop.ts', 'src/render/overcast-backdrop-structures.ts',
      'src/render/overcast-backdrop-shipyard.ts', 'src/render/overcast-trees.ts',
      'src/data/maps/harbor-01/overcast-dressing-anchors.ts',
    ];
    for (const file of files) {
      expect(existsSync(join(ROOT, file)), `${file} saknas`).toBe(true);
      const source = read(file);
      expect(source.split(/\r?\n/).length, `${file} är för lång`).toBeLessThanOrEqual(300);
      expect(source, `${file} använder Math.random`).not.toContain('Math.random');
      expect(source, `${file} bäddar in base64`).not.toMatch(/data:(?:image|audio)\/[^;]+;base64,/);
      expect(source, `${file} laddar externa assets`).not.toMatch(/GLTFLoader|fetch\(|https?:\/\//);
    }
    // Publika exportsignaturer (lead wirar dem i world-life.ts).
    for (const [file, name] of [
      ['src/render/overcast-props.ts', 'createOvercastProps'],
      ['src/render/overcast-water.ts', 'createOvercastWater'],
      ['src/render/overcast-backdrop.ts', 'createOvercastBackdrop'],
      ['src/render/overcast-trees.ts', 'createNordicTrees'],
    ] as const) {
      expect(read(file)).toContain(`export function ${name}(scene: THREE.Scene, map: MapDefinition)`);
      expect(read(file)).toContain('dispose(): void');
    }
    const life = read('src/render/world-life.ts');
    for (const [name, creator] of [
      ['overcastProps', 'createOvercastProps'],
      ['overcastWater', 'createOvercastWater'],
      ['overcastTrees', 'createNordicTrees'],
      ['overcastBackdrop', 'createOvercastBackdrop'],
    ] as const) {
      expect(life, `world-life saknar ${creator}`).toContain(creator);
      expect(life, `world-life saknar ${name}.update`).toContain(`${name}.update(time)`);
      expect(life, `world-life saknar ${name}.dispose`).toContain(`${name}.dispose()`);
    }
    // Dekorlagret ändrar aldrig kartans boxar/kollision.
    expect(HARBOR_01.boxes.some((b) => /overcast|dressing/.test(b.id))).toBe(false);
  });
});
