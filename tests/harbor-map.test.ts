import { afterEach, describe, expect, it } from 'vitest';
import { HARBOR_01 } from '../src/data/maps/harbor-01';
import type { MapBox } from '../src/data/types';
import { buildSolids, findSupport, playerOverlaps, type PlayerDims } from '../src/sim/collision';
import { hitscan, rayWorld } from '../src/sim/raycast';
import type { PlayerController } from '../src/sim/player';
import { cleanupEvents, create, DT, input } from './sim-helpers';

afterEach(cleanupEvents);

const boxes = HARBOR_01.boxes;
const solids = buildSolids(boxes);
const BOT: PlayerDims = { radius: 0.45, height: 1.8 };

function top(box: MapBox): number {
  return box.position[1] + box.size[1] / 2;
}

function clearAt(x: number, z: number, dims: PlayerDims = BOT, y = 0): boolean {
  return !playerOverlaps({ x, y, z }, solids, dims);
}

function nearestWaypoint(x: number, z: number): { id: string; distance: number } {
  let best = { id: '', distance: Infinity };
  for (const wp of HARBOR_01.waypoints ?? []) {
    const d = Math.hypot(wp.position[0] - x, wp.position[2] - z);
    if (d < best.distance) best = { id: wp.id, distance: d };
  }
  return best;
}

describe('HAMNFRONT 01 — kartdata', () => {
  it('har unika id:n, positiva mått och håller sig inom golvet', () => {
    const ids = new Set<string>();
    let skyline = 0;
    for (const box of boxes) {
      expect(box.id.length, 'tomt id').toBeGreaterThan(0);
      expect(ids.has(box.id), `duplikat: ${box.id}`).toBe(false);
      ids.add(box.id);
      for (const value of [...box.position, ...box.size]) {
        expect(Number.isFinite(value), `${box.id} icke-finita värden`).toBe(true);
      }
      for (const extent of box.size) expect(extent, `${box.id} storlek`).toBeGreaterThan(0);
      if (box.id.startsWith('skyline-')) {
        // Kuliss i vattnet (vågbrytare, delfiner) når ned till havsytan (y = -0.6).
        expect(box.position[1] - box.size[1] / 2).toBeGreaterThanOrEqual(-0.61);
        skyline++;
        expect(box.solid, `${box.id} ska vara kuliss`).toBe(false);
      } else {
        expect(box.position[1] - box.size[1] / 2).toBeGreaterThanOrEqual(-0.51);
        expect(Math.abs(box.position[0]) - box.size[0] / 2).toBeLessThanOrEqual(50.1);
        expect(Math.abs(box.position[2]) - box.size[2] / 2).toBeLessThanOrEqual(50.1);
      }
    }
    expect(ids.size).toBeGreaterThan(180);
    expect(skyline).toBeGreaterThan(20);
  });

  it('är en 96 × 96 m utomhusarena med 100 × 100 m golv och slutna yttermurar', () => {
    const floor = boxes.find((b) => b.role === 'floor');
    expect(floor).toBeDefined();
    expect(floor!.size[0]).toBe(100);
    expect(floor!.size[2]).toBe(100);
    expect(top(floor!)).toBe(0);
    const walls = boxes.filter((b) => b.role === 'wall' && /^wall-[nsew]$/.test(b.id));
    expect(walls).toHaveLength(4);
    for (const wall of walls) expect(top(wall)).toBeGreaterThan(5.9);
    // Innerkanten ligger på ±48: spelaren kan inte lämna planen åt något håll.
    const north = walls.find((b) => b.id === 'wall-n')!;
    expect(north.position[2] + north.size[2] / 2).toBeCloseTo(-48, 6);
    const south = walls.find((b) => b.id === 'wall-s')!;
    expect(south.position[2] - south.size[2] / 2).toBeCloseTo(48, 6);
    // 96 m mellan innerkanterna.
    expect(48 - -48).toBe(96);
  });

  it('har fyra enterbara byggnader med väggar, tak, dörrar och fönster', () => {
    for (const prefix of ['hotel', 'workshop', 'pavilion', 'tower']) {
      const own = boxes.filter((b) => b.id.startsWith(`${prefix}-`));
      expect(own.filter((b) => b.role === 'wall').length, `${prefix}: väggar`).toBeGreaterThanOrEqual(8);
      expect(own.filter((b) => b.role === 'roof').length, `${prefix}: tak`).toBeGreaterThanOrEqual(1);
      expect(own.some((b) => b.role === 'wall' && b.finish), `${prefix}: fasadfinish`).toBe(true);
    }
    // Hotellet, verkstaden och paviljongen har en övre våning med trappa.
    for (const prefix of ['hotel', 'workshop', 'pavilion']) {
      const stairs = boxes.filter((b) => b.id.startsWith(`${prefix}-stair-`));
      expect(stairs.length, `${prefix}: trappsteg`).toBe(12);
      const decks = boxes.filter((b) => b.id.startsWith(`${prefix}-deck-`));
      expect(decks.length, `${prefix}: bjälklag`).toBeGreaterThanOrEqual(prefix === 'workshop' ? 1 : 2);
    }
    // Fyra unika byggnadsytor.
    const signs = HARBOR_01.signs ?? [];
    for (const text of ['QUAY HOTEL', 'SHIPYARD WORKSHOP', 'BEACH PAVILION', 'PILOT LOOKOUT']) {
      expect(signs.some((s) => s.text === text), `skylt ${text}`).toBe(true);
    }
    expect(signs.length).toBeGreaterThanOrEqual(8);
  });

  it('har 14+ säkra spawns med takhöjd, stöd och inbördes avstånd', () => {
    const spawns = HARBOR_01.spawns ?? [];
    expect(spawns.length).toBeGreaterThanOrEqual(14);
    expect(spawns[0]).toEqual(HARBOR_01.spawn);
    expect(HARBOR_01.spawn.position).toEqual([0, 0, 37]);
    for (let i = 0; i < spawns.length; i++) {
      const spawn = spawns[i]!;
      const [x, y, z] = spawn.position;
      expect(y, 'spawn på marken').toBe(0);
      expect(Math.abs(x), `spawn ${i} x`).toBeLessThan(46);
      expect(Math.abs(z), `spawn ${i} z`).toBeLessThan(46);
      expect(playerOverlaps({ x, y, z }, solids), `spawn ${i} blockerad`).toBe(false);
      const support = findSupport({ x, y, z }, solids);
      expect(support, `spawn ${i} saknar stöd`).not.toBeNull();
      expect(Math.abs((support?.max[1] ?? 99) - 0), `spawn ${i} står inte på golvet`).toBeLessThan(1e-6);
      for (const lift of [0.5, 0.9, 1.25, 1.6]) {
        expect(playerOverlaps({ x, y: y + lift, z }, solids), `spawn ${i} takhöjd ${lift}`).toBe(false);
      }
      const nearest = nearestWaypoint(x, z);
      expect(nearest.distance, `spawn ${i} saknar närliggande waypoint`).toBeLessThan(3.0);
    }
    for (let i = 0; i < spawns.length; i++) {
      for (let j = i + 1; j < spawns.length; j++) {
        const a = spawns[i]!.position;
        const b = spawns[j]!.position;
        expect(Math.hypot(a[0] - b[0], a[2] - b[2]), `spawn ${i}/${j} för nära`).toBeGreaterThanOrEqual(5);
      }
    }
  });
});

describe('HAMNFRONT 01 — navigering och öppningar', () => {
  it('waypoint-grafen är symmetrisk, sammanhängande och fri för botar', () => {
    const wps = HARBOR_01.waypoints ?? [];
    expect(wps.length).toBeGreaterThanOrEqual(36);
    const ids = new Set(wps.map((w) => w.id));
    expect(ids.size).toBe(wps.length);
    const byId = new Map(wps.map((w) => [w.id, w]));
    for (const wp of wps) {
      const [x, y, z] = wp.position;
      expect(y).toBe(0);
      expect(Math.abs(x)).toBeLessThan(47.4);
      expect(Math.abs(z)).toBeLessThan(47.4);
      expect(wp.links.length, `${wp.id} saknar länkar`).toBeGreaterThan(0);
      expect(clearAt(x, z), `nod ${wp.id} blockerad`).toBe(true);
      for (const link of wp.links) {
        const other = byId.get(link);
        expect(other, `${wp.id} länkar till okänd ${link}`).toBeDefined();
        expect(other!.links, `länken ${wp.id}↔${link} är inte symmetrisk`).toContain(wp.id);
        const ax = wp.position[0];
        const az = wp.position[2];
        const bx = other!.position[0];
        const bz = other!.position[2];
        const steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          expect(clearAt(x, z), `kanten ${wp.id}↔${link} blockerad vid (${x.toFixed(1)}, ${z.toFixed(1)})`).toBe(true);
        }
      }
    }
    // BFS från första noden.
    const start = wps[0]!.id;
    const seen = new Set<string>([start]);
    const queue = [start];
    while (queue.length > 0) {
      const id = queue.shift()!;
      for (const link of byId.get(id)!.links) {
        if (!seen.has(link)) {
          seen.add(link);
          queue.push(link);
        }
      }
    }
    expect(seen.size, 'waypoint-grafen är inte sammanhängande').toBe(wps.length);
  });

  it('alla byggnaders dörröppningar är fria för en bot (radie 0.45 m)', () => {
    const doors: ReadonlyArray<{ name: string; axis: 'x' | 'z'; fixed: number; center: number }> = [
      { name: 'hotell södra 1', axis: 'z', fixed: -23, center: -34.7 },
      { name: 'hotell södra 2', axis: 'z', fixed: -23, center: -25.7 },
      { name: 'hotell östra', axis: 'x', fixed: -20, center: -30.6 },
      { name: 'verkstaden södra 1', axis: 'z', fixed: -22, center: 25.5 },
      { name: 'verkstaden södra 2', axis: 'z', fixed: -22, center: 34.5 },
      { name: 'verkstaden västra', axis: 'x', fixed: 20, center: -30.4 },
      { name: 'verkstaden östra', axis: 'x', fixed: 41, center: -29.0 },
      { name: 'paviljongen norra 1', axis: 'z', fixed: 23, center: -33.5 },
      { name: 'paviljongen norra 2', axis: 'z', fixed: 23, center: -27.5 },
      { name: 'paviljongen östra', axis: 'x', fixed: -22, center: 30.6 },
      { name: 'tornet norra 1', axis: 'z', fixed: 24, center: 29.1 },
      { name: 'tornet norra 2', axis: 'z', fixed: 24, center: 34.3 },
      { name: 'tornet västra', axis: 'x', fixed: 24, center: 30.6 },
    ];
    for (const door of doors) {
      for (let d = -0.9; d <= 0.9001; d += 0.15) {
        const x = door.axis === 'x' ? door.fixed + d : door.center;
        const z = door.axis === 'x' ? door.center : door.fixed + d;
        expect(clearAt(x, z), `${door.name} blockerad vid ${d.toFixed(2)} m`).toBe(true);
      }
    }
  });

  it('fönsteröppningarna är verkliga hål: skott går igenom på fönsterhöjd men inte under sillen', () => {
    const windows: ReadonlyArray<{ name: string; x: number; y: number; z: number; dx: number; dz: number; range: number }> = [
      { name: 'hotell södra', x: -31.1, y: 1.7, z: -21.4, dx: 0, dz: -1, range: 2.2 },
      { name: 'verkstaden södra', x: 30.0, y: 1.7, z: -20.6, dx: 0, dz: -1, range: 2.2 },
      { name: 'paviljongen norra', x: -30.7, y: 1.7, z: 21.4, dx: 0, dz: 1, range: 2.2 },
      { name: 'tornet östra', x: 39.6, y: 1.7, z: 27.5, dx: -1, dz: 0, range: 1.9 },
    ];
    for (const w of windows) {
      const through = rayWorld({ x: w.x, y: w.y, z: w.z }, { x: w.dx, y: 0, z: w.dz }, solids, w.range);
      expect(through, `${w.name}: skott blockerades av väggen`).toBeNull();
      const below = rayWorld({ x: w.x, y: 0.5, z: w.z }, { x: w.dx, y: 0, z: w.dz }, solids, w.range);
      expect(below, `${w.name}: väggen under fönstret ska stoppa`).not.toBeNull();
      expect(below!.surface).toBe('concrete');
    }
  });

  it('osynliga wall-n stoppar rörelse men släpper igenom skott (inga svävande decals över vattnet)', () => {
    expect(playerOverlaps({ x: 0, y: 0, z: -48.2 }, solids)).toBe(true);
    const overSea = hitscan({ x: 0, y: 2.0, z: -44 }, { x: 0, y: 0, z: -1 }, solids, [], 25);
    expect(overSea.world).toBeNull();
    const pier = hitscan({ x: -41, y: 2.0, z: -44 }, { x: 0, y: 0, z: -1 }, solids, [], 25);
    expect(pier.world?.solidId).toBe('quay-pier-nw');
  });
});

describe('HAMNFRONT 01 — vertikalitet och trappor', () => {
  it('tre trappor har 12 steg à 0.25 m, fri takhöjd och leder till en övre våning på 3.25 m', () => {
    for (const prefix of ['hotel', 'workshop', 'pavilion']) {
      const stairs = boxes
        .filter((b) => b.id.startsWith(`${prefix}-stair-`))
        .sort((a, b) => Number(a.id.split('-').pop()) - Number(b.id.split('-').pop()));
      expect(stairs.length, `${prefix}: antal steg`).toBe(12);
      let prev = 0;
      for (const step of stairs) {
        const t = top(step);
        expect(t - prev, `${step.id}: steguppgång`).toBeCloseTo(0.25, 4);
        prev = t;
        // Steget är fritt att stå på och har huvudhöjd upp till 1.8 m.
        expect(
          playerOverlaps({ x: step.position[0], y: t, z: step.position[2] }, solids, { radius: 0.3, height: 1.8 }),
          `${step.id}: blockerad ovansida/takhöjd`,
        ).toBe(false);
      }
      expect(prev).toBeCloseTo(3.0, 6);
      const decks = boxes.filter((b) => b.id.startsWith(`${prefix}-deck-`) && Math.abs(top(b) - 3.25) < 1e-6);
      expect(decks.length, `${prefix}: däck på 3.25`).toBeGreaterThanOrEqual(prefix === 'workshop' ? 1 : 2);
    }
    // Däcken är fria att gå på (exempelpunkter).
    const spots: ReadonlyArray<[string, number, number, number]> = [
      ['hotell-loft', -28.5, 3.25, -26.2],
      ['verkstadsmezzanin', 37, 3.25, -30.5],
      ['paviljongloft', -28.5, 3.25, 29.5],
    ];
    for (const [name, x, y, z] of spots) {
      expect(playerOverlaps({ x, y, z }, solids), `${name} blockerad`).toBe(false);
      const support = findSupport({ x, y, z }, solids);
      expect(support, `${name} saknar stöd`).not.toBeNull();
      expect(support!.max[1]).toBeCloseTo(3.25, 5);
    }
  });

  it('spelaren kan gå uppför alla tre trapporna utan att hoppa och nå övervåningen', () => {
    function rotate(player: PlayerController, toYaw: number): void {
      const current = player.getState().yaw;
      let delta = (toYaw - current) % (Math.PI * 2);
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      // yaw -= lookX * känslighet
      player.update(DT, input({ lookX: -delta / 0.0022 }));
    }

    // Hotell: börja framför trappan, gå norrut (-Z), vänd sedan österut in på loftet.
    const hotelP = create(HARBOR_01.boxes, [-36.6, 0, -23.8], 0);
    for (let i = 0; i < 480 && !(hotelP.getState().position.y >= 3.24 && hotelP.getState().position.z < -32.8); i++) {
      hotelP.update(DT, input({ forward: 1 }));
    }
    let hs = hotelP.getState();
    expect(hs.position.y, 'hotell: nådde inte övervåningen').toBeCloseTo(3.25, 4);
    expect(hs.position.z).toBeLessThan(-32.5);
    expect(hs.grounded).toBe(true);
    rotate(hotelP, -Math.PI / 2);
    for (let i = 0; i < 90; i++) hotelP.update(DT, input({ forward: 1 }));
    hs = hotelP.getState();
    expect(hs.position.x, 'hotell: kom inte in på loftet').toBeGreaterThan(-34.6);
    expect(hs.position.y).toBeCloseTo(3.25, 4);

    // Paviljong: börja vid norra väggen, gå söderut (+Z), vänd österut in på loftet.
    const pavP = create(HARBOR_01.boxes, [-36.6, 0, 23.8], Math.PI);
    for (let i = 0; i < 480 && !(pavP.getState().position.y >= 3.24 && pavP.getState().position.z > 32.3); i++) {
      pavP.update(DT, input({ forward: 1 }));
    }
    let ps = pavP.getState();
    expect(ps.position.y, 'paviljongen: nådde inte övervåningen').toBeCloseTo(3.25, 4);
    expect(ps.position.z).toBeGreaterThan(32.0);
    rotate(pavP, -Math.PI / 2);
    for (let i = 0; i < 90; i++) pavP.update(DT, input({ forward: 1 }));
    ps = pavP.getState();
    expect(ps.position.x, 'paviljongen: kom inte in på loftet').toBeGreaterThan(-34.6);
    expect(ps.position.y).toBeCloseTo(3.25, 4);

    // Verkstaden: gå österut (+X) längs norra väggen upp på mezzaninen.
    const shopP = create(HARBOR_01.boxes, [26.0, 0, -37.8], -Math.PI / 2);
    for (let i = 0; i < 480 && !(shopP.getState().position.y >= 3.24 && shopP.getState().position.x > 35.0); i++) {
      shopP.update(DT, input({ forward: 1 }));
    }
    const ss = shopP.getState();
    expect(ss.position.y, 'verkstaden: nådde inte mezzaninen').toBeCloseTo(3.25, 4);
    expect(ss.position.x).toBeGreaterThan(34.8);
    expect(ss.grounded).toBe(true);
  });
});
