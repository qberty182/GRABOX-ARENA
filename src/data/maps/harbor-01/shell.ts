import type { FinishKind, MapBox } from '../../types';
import { at, decor, type Side } from './helpers';

/** Väggöppning: [a,b] längs väggen, [bottom,top] i höjd. Dörr = bottom 0. */
export interface WallOpening {
  side: Side;
  a: number;
  b: number;
  bottom?: number;
  top?: number;
}

export interface ShellOptions {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  height: number;
  thickness: number;
  finish: FinishKind;
  tone?: number;
  roofFinish: FinishKind;
  roofOverhang?: number;
  roofThickness?: number;
  roofTone?: number;
}

function makeWallBox(
  id: string,
  side: Side,
  fixed: number,
  alongA: number,
  alongB: number,
  thickness: number,
  bottom: number,
  top: number,
  finish: FinishKind,
  tone: number,
): MapBox {
  const len = alongB - alongA;
  const center = (alongA + alongB) / 2;
  const h = top - bottom;
  const y = bottom + h / 2;
  const x = side === 'e' || side === 'w' ? fixed : center;
  const z = side === 'e' || side === 'w' ? center : fixed;
  const w = side === 'e' || side === 'w' ? thickness : len;
  const d = side === 'e' || side === 'w' ? len : thickness;
  return { id, position: [x, y, z], size: [w, h, d], role: 'wall', surface: 'concrete', finish, tone };
}

/** Vägg med dörr- och fönsteröppningar. Öppningarna är helt öppna i kollisionen. */
export function wallWithOpenings(
  id: string,
  side: Side,
  fixed: number,
  from: number,
  to: number,
  thickness: number,
  height: number,
  openings: readonly WallOpening[],
  finish: FinishKind,
  tone = 0.6,
): MapBox[] {
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const specs = openings
    .filter((o) => o.side === side)
    .map((o) => ({
      a: Math.max(lo, Math.min(o.a, o.b)),
      b: Math.min(hi, Math.max(o.a, o.b)),
      bottom: Math.max(0, o.bottom ?? 0),
      top: Math.min(height, o.top ?? 2.6),
    }))
    .filter((o) => o.b > o.a + 0.05 && o.top > o.bottom + 0.05)
    .sort((p, q) => p.a - q.a);
  const cuts = new Set<number>([lo, hi]);
  for (const o of specs) {
    cuts.add(o.a);
    cuts.add(o.b);
  }
  const edges = [...cuts].sort((a, b) => a - b);
  const out: MapBox[] = [];
  let piece = 0;
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i]!;
    const b = edges[i + 1]!;
    if (b - a < 0.02) continue;
    const mid = (a + b) / 2;
    const covering = specs.filter((o) => mid > o.a && mid < o.b);
    // Dela upp denna kolumn i solida höjdfack mellan öppningarna.
    const intervals = covering.map((o) => [o.bottom, o.top] as const).sort((p, q) => p[0] - q[0]);
    let cursor = 0;
    for (const [bottom, top] of intervals) {
      if (bottom > cursor + 0.03) {
        out.push(makeWallBox(`${id}-${piece++}`, side, fixed, a, b, thickness, cursor, bottom, finish, tone));
      }
      cursor = Math.max(cursor, top);
    }
    if (cursor < height - 0.03) {
      out.push(makeWallBox(`${id}-${piece++}`, side, fixed, a, b, thickness, cursor, height, finish, tone));
    }
  }
  return out;
}

/** Bygg fyra ytterväggar, sockel och tak till en rektangulär byggnad. */
export function shell(id: string, options: ShellOptions, openings: readonly WallOpening[]): MapBox[] {
  const { x0, x1, z0, z1, height, thickness, finish, tone = 0.62, roofFinish } = options;
  const o = options.roofOverhang ?? 0.55;
  const rt = options.roofThickness ?? 0.3;
  return [
    ...wallWithOpenings(`${id}-wall-n`, 'n', z0, x0, x1, thickness, height, openings, finish, tone),
    ...wallWithOpenings(`${id}-wall-s`, 's', z1, x0, x1, thickness, height, openings, finish, tone),
    ...wallWithOpenings(`${id}-wall-w`, 'w', x0, z0, z1, thickness, height, openings, finish, tone),
    ...wallWithOpenings(`${id}-wall-e`, 'e', x1, z0, z1, thickness, height, openings, finish, tone),
    // Sockelband (dekor) och tak som överlappar väggarna.
    decor(`${id}-sockel-n`, (x0 + x1) / 2, 0.22, z0 - thickness / 2 - 0.02, x1 - x0 + 0.36, 0.44, 0.08, 'trimStone', { tone: 0.48 }),
    decor(`${id}-sockel-s`, (x0 + x1) / 2, 0.22, z1 + thickness / 2 + 0.02, x1 - x0 + 0.36, 0.44, 0.08, 'trimStone', { tone: 0.48 }),
    decor(`${id}-sockel-w`, x0 - thickness / 2 - 0.02, 0.22, (z0 + z1) / 2, 0.08, 0.44, z1 - z0 + 0.36, 'trimStone', { tone: 0.48 }),
    decor(`${id}-sockel-e`, x1 + thickness / 2 + 0.02, 0.22, (z0 + z1) / 2, 0.08, 0.44, z1 - z0 + 0.36, 'trimStone', { tone: 0.48 }),
    // Takfot/list runt om.
    decor(`${id}-fascia-n`, (x0 + x1) / 2, height - 0.16, z0 - thickness / 2 - 0.05, x1 - x0 + 2 * o - 0.3, 0.26, 0.2, 'iron', { tone: 0.46 }),
    decor(`${id}-fascia-s`, (x0 + x1) / 2, height - 0.16, z1 + thickness / 2 + 0.05, x1 - x0 + 2 * o - 0.3, 0.26, 0.2, 'iron', { tone: 0.46 }),
    decor(`${id}-fascia-w`, x0 - thickness / 2 - 0.05, height - 0.16, (z0 + z1) / 2, 0.2, 0.26, z1 - z0 + 2 * o - 0.3, 'iron', { tone: 0.46 }),
    decor(`${id}-fascia-e`, x1 + thickness / 2 + 0.05, height - 0.16, (z0 + z1) / 2, 0.2, 0.26, z1 - z0 + 2 * o - 0.3, 'iron', { tone: 0.46 }),
    at(`${id}-roof`, (x0 + x1) / 2, height + rt / 2, (z0 + z1) / 2, x1 - x0 + 2 * o, rt, z1 - z0 + 2 * o, 'roof', 'dark', {
      finish: roofFinish,
      tone: options.roofTone ?? 0.52,
    }),
  ];
}

/** Dekorativt fönsterbleck under en öppning (solid:false). */
export function sill(
  id: string,
  side: Side,
  fixed: number,
  a: number,
  b: number,
  y: number,
  thickness: number,
  finish: FinishKind = 'trimStone',
): MapBox {
  const len = b - a + 0.22;
  const center = (a + b) / 2;
  const x = side === 'e' || side === 'w' ? fixed + (side === 'e' ? thickness / 2 + 0.07 : -thickness / 2 - 0.07) : center;
  const z = side === 'e' || side === 'w' ? center : fixed + (side === 's' ? thickness / 2 + 0.07 : -thickness / 2 - 0.07);
  const w = side === 'e' || side === 'w' ? 0.18 : len;
  const d = side === 'e' || side === 'w' ? len : 0.18;
  return decor(id, x, y, z, w, 0.12, d, finish, { tone: 0.72 });
}

/** Veckad markis över en dörr (solid:false, ren dekoration). */
export function awning(
  id: string,
  side: Side,
  fixed: number,
  center: number,
  width: number,
  y: number,
  thickness: number,
  finish: FinishKind,
): MapBox[] {
  const depth = 1.25;
  const outward = side === 's' ? 1 : side === 'n' ? -1 : 0;
  const outwardX = side === 'e' ? 1 : side === 'w' ? -1 : 0;
  const x = side === 'e' || side === 'w' ? fixed + outwardX * (thickness / 2 + depth / 2) : center;
  const z = side === 'e' || side === 'w' ? center : fixed + outward * (thickness / 2 + depth / 2);
  const w = side === 'e' || side === 'w' ? depth : width;
  const d = side === 'e' || side === 'w' ? width : depth;
  return [
    at(`${id}-cloth`, x, y, z, w, 0.14, d, 'awning', 'concrete', { solid: false, finish, tone: 0.72 }),
    at(`${id}-valance`, side === 'e' || side === 'w' ? x + outwardX * (depth / 2) : x, y - 0.18, side === 'e' || side === 'w' ? z : z + outward * (depth / 2), side === 'e' || side === 'w' ? 0.08 : w, 0.34, side === 'e' || side === 'w' ? d : 0.08, 'awning', 'concrete', { solid: false, finish, tone: 0.58 }),
  ];
}
