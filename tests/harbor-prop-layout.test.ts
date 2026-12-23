import { describe, expect, it } from 'vitest';
import { HARBOR_01 } from '../src/data/maps/harbor-01';
import {
  HARBOR_AUTHORED_LAYOUT,
  HARBOR_AUTHORED_SPECS,
  HARBOR_COMPASS,
  type HarborPropKind,
  type HarborPropPlacement,
} from '../src/render/harbor-authored-layout';

/**
 * Nya Blenderprops är rena dekorationer. Layouten ska därför vara tät kring
 * kompassrosen men lämna startspawn, waypoint-korridorer, solida kartboxar,
 * kompassrosen och andra props fria – och aldrig ändra kartans kollision.
 */

const solids = HARBOR_01.boxes.filter((box) => box.solid !== false && box.role !== 'floor');
const waypoints = HARBOR_01.waypoints ?? [];
const spawns = HARBOR_01.spawns ?? [];

interface Edge {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  id: string;
}
const edges: Edge[] = [];
for (const waypoint of waypoints) {
  for (const otherId of waypoint.links ?? []) {
    if (waypoint.id >= otherId) continue;
    const other = waypoints.find((item) => item.id === otherId);
    if (other) edges.push({ ax: waypoint.position[0], az: waypoint.position[2], bx: other.position[0], bz: other.position[2], id: `${waypoint.id}~${other.id}` });
  }
}

/** Sampling längs den roterade fotavtrycksrektangeln i världens x/z-plan. */
function sampleFootprint(p: HarborPropPlacement, step = 0.1): Array<[number, number]> {
  const spec = HARBOR_AUTHORED_SPECS[p.kind];
  const scale = p.scale ?? 1;
  const hw = (spec.footprint[0] * scale) / 2;
  const hd = (spec.footprint[1] * scale) / 2;
  const cos = Math.cos(p.yaw);
  const sin = Math.sin(p.yaw);
  const points: Array<[number, number]> = [];
  const nu = Math.max(2, Math.ceil((hw * 2) / step));
  const nv = Math.max(2, Math.ceil((hd * 2) / step));
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      // Kant + gles insida räcker för avståndsmätning och håller testet snabbt.
      if (i > 0 && i < nu && j > 0 && j < nv && (i + j) % 2 === 1) continue;
      const u = -hw + (2 * hw * i) / nu;
      const v = -hd + (2 * hd * j) / nv;
      points.push([p.x + u * cos + v * sin, p.z - u * sin + v * cos]);
    }
  }
  return points;
}

function pointToSolid(x: number, z: number): number {
  let best = Infinity;
  for (const box of solids) {
    const low = box.position[1] - box.size[1] / 2;
    const high = box.position[1] + box.size[1] / 2;
    if (high <= 0.04 || low >= 1.45) continue;
    const dx = Math.max(Math.abs(x - box.position[0]) - box.size[0] / 2, 0);
    const dz = Math.max(Math.abs(z - box.position[2]) - box.size[2] / 2, 0);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

function pointToSegment(x: number, z: number, edge: Edge): number {
  const vx = edge.bx - edge.ax;
  const vz = edge.bz - edge.az;
  const length2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((x - edge.ax) * vx + (z - edge.az) * vz) / length2));
  return Math.hypot(x - (edge.ax + vx * t), z - (edge.az + vz * t));
}

function footprintGap(a: HarborPropPlacement, b: HarborPropPlacement): number {
  const sample = (p: HarborPropPlacement): Array<[number, number]> => {
    const spec = HARBOR_AUTHORED_SPECS[p.kind];
    const scale = p.scale ?? 1;
    const hw = (spec.footprint[0] * scale) / 2;
    const hd = (spec.footprint[1] * scale) / 2;
    const cos = Math.cos(p.yaw);
    const sin = Math.sin(p.yaw);
    const points: Array<[number, number]> = [];
    for (let i = 0; i <= 4; i++) {
      for (let j = 0; j <= 4; j++) {
        const u = -hw + (2 * hw * i) / 4;
        const v = -hd + (2 * hd * j) / 4;
        points.push([p.x + u * cos + v * sin, p.z - u * sin + v * cos]);
      }
    }
    return points;
  };
  const distanceTo = (p: HarborPropPlacement, x: number, z: number): number => {
    const spec = HARBOR_AUTHORED_SPECS[p.kind];
    const scale = p.scale ?? 1;
    const hw = (spec.footprint[0] * scale) / 2;
    const hd = (spec.footprint[1] * scale) / 2;
    const cos = Math.cos(p.yaw);
    const sin = Math.sin(p.yaw);
    const dx = x - p.x;
    const dz = z - p.z;
    const u = dx * cos - dz * sin;
    const v = dx * sin + dz * cos;
    return Math.hypot(Math.max(Math.abs(u) - hw, 0), Math.max(Math.abs(v) - hd, 0));
  };
  let best = Infinity;
  for (const [x, z] of sample(a)) best = Math.min(best, distanceTo(b, x, z));
  for (const [x, z] of sample(b)) best = Math.min(best, distanceTo(a, x, z));
  return best;
}

const kinds = Object.keys(HARBOR_AUTHORED_SPECS) as HarborPropKind[];

describe('Blender-hamnprops — deklarativ layout', () => {
  it('har minst 24 instanser av alla fyra typer och håller sig inom spelplanen', () => {
    expect(HARBOR_AUTHORED_LAYOUT.length).toBeGreaterThanOrEqual(24);
    expect(HARBOR_AUTHORED_LAYOUT.length).toBeLessThanOrEqual(40);
    for (const kind of kinds) {
      expect(HARBOR_AUTHORED_LAYOUT.some((p) => p.kind === kind), `typ saknas: ${kind}`).toBe(true);
    }
    for (const p of HARBOR_AUTHORED_LAYOUT) {
      expect(kinds).toContain(p.kind);
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.z)).toBe(true);
      expect(Number.isFinite(p.yaw)).toBe(true);
      expect(Math.abs(p.x)).toBeLessThan(45);
      expect(Math.abs(p.z)).toBeLessThan(45);
      const scale = p.scale ?? 1;
      expect(scale).toBeGreaterThanOrEqual(0.85);
      expect(scale).toBeLessThanOrEqual(1.15);
      const y = p.y ?? 0;
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(1.2);
    }
  });

  it('lämnar startspawn, waypoint-korridorer, kompassrosen, solida boxar och andra props fria', () => {
    const problems: string[] = [];
    HARBOR_AUTHORED_LAYOUT.forEach((p, index) => {
      const points = sampleFootprint(p);
      let solidClear = Infinity;
      let routeClear = Infinity;
      let routeId = '';
      let spawnClear = Infinity;
      let waypointClear = Infinity;
      let compassEdge = Infinity;
      let centerCorridor = false;
      for (const [x, z] of points) {
        solidClear = Math.min(solidClear, pointToSolid(x, z));
        for (const edge of edges) {
          const distance = pointToSegment(x, z, edge);
          if (distance < routeClear) {
            routeClear = distance;
            routeId = edge.id;
          }
        }
        for (const spawn of spawns) spawnClear = Math.min(spawnClear, Math.hypot(spawn.position[0] - x, spawn.position[2] - z));
        for (const waypoint of waypoints) waypointClear = Math.min(waypointClear, Math.hypot(waypoint.position[0] - x, waypoint.position[2] - z));
        compassEdge = Math.min(compassEdge, Math.hypot(x - HARBOR_COMPASS.x, z - HARBOR_COMPASS.z) - HARBOR_COMPASS.radius);
        if (Math.abs(x) < 2.3 && z > 28.6 && z < 37.4) centerCorridor = true;
      }
      const label = `#${index} ${p.kind} (${p.x}, ${p.z})`;
      if (solidClear < 0.25) problems.push(`${label}: solid clearance ${solidClear.toFixed(2)}`);
      if (routeClear < 0.9) problems.push(`${label}: botroute ${routeId} clearance ${routeClear.toFixed(2)}`);
      if (spawnClear < 1.6) problems.push(`${label}: spawn clearance ${spawnClear.toFixed(2)}`);
      if (waypointClear < 1.2) problems.push(`${label}: waypoint clearance ${waypointClear.toFixed(2)}`);
      if (compassEdge < 0.35) problems.push(`${label}: compass clearance ${compassEdge.toFixed(2)}`);
      if (centerCorridor) problems.push(`${label}: inne i startkorridoren`);
    });
    for (let i = 0; i < HARBOR_AUTHORED_LAYOUT.length; i++) {
      for (let j = i + 1; j < HARBOR_AUTHORED_LAYOUT.length; j++) {
        const a = HARBOR_AUTHORED_LAYOUT[i]!;
        const b = HARBOR_AUTHORED_LAYOUT[j]!;
        // Staplade lådor delar medvetet fotavtryck med sin baslåda.
        if ((a.y ?? 0) > 0.2 || (b.y ?? 0) > 0.2) continue;
        const gap = footprintGap(a, b);
        if (gap < 0.05) problems.push(`#${i} ${a.kind} och #${j} ${b.kind} överlappar/nuddar (${gap.toFixed(2)} m)`);
      }
    }
    expect(problems).toEqual([]);
  });
});
