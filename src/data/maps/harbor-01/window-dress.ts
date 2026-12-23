import type { FinishKind, MapBox } from '../../types';
import { at } from './helpers';

/**
 * Fönsterinramning: karmar, spröjs, glas, fönsterluckor och blomlådor.
 * Allt är dekor (solid: false) i och utanför de befintliga fönsterhålen, så
 * kollision, kulbanor och karttesternas fönsterprover påverkas inte.
 */

type Side = 'n' | 's' | 'e' | 'w';
interface Face {
  side: Side;
  /** Ytterväggens ytterkant (x för e/w, z för n/s). */
  plane: number;
  /** +1 om fasaden vetter mot +x/+z. */
  out: 1 | -1;
}

const hotelS: Face = { side: 's', plane: -22.82, out: 1 };
const hotelE: Face = { side: 'e', plane: -19.82, out: 1 };
const hotelW: Face = { side: 'w', plane: -39.18, out: -1 };
const hotelN: Face = { side: 'n', plane: -38.18, out: -1 };
const shopS: Face = { side: 's', plane: -21.82, out: 1 };
const shopE: Face = { side: 'e', plane: 41.18, out: 1 };
const shopW: Face = { side: 'w', plane: 19.82, out: -1 };
const shopN: Face = { side: 'n', plane: -39.18, out: -1 };
const pavN: Face = { side: 'n', plane: 22.82, out: 1 };
const pavE: Face = { side: 'e', plane: -21.82, out: 1 };
const pavS: Face = { side: 's', plane: 37.18, out: 1 };
const pavW: Face = { side: 'w', plane: -38.18, out: -1 };
const towN: Face = { side: 'n', plane: 23.8, out: -1 };
const towW: Face = { side: 'w', plane: 23.8, out: -1 };
const towE: Face = { side: 'e', plane: 38.2, out: 1 };
const towS: Face = { side: 's', plane: 38.2, out: 1 };

function onFace(
  id: string,
  face: Face,
  u: number,
  y: number,
  len: number,
  h: number,
  depth: number,
  role: MapBox['role'],
  extra: { solid?: boolean; tone?: number; finish?: FinishKind },
  offset = 0,
): MapBox {
  const p = face.plane + face.out * (offset + depth / 2);
  return face.side === 'e' || face.side === 'w'
    ? at(id, p, y, u, depth, h, len, role, 'concrete', extra)
    : at(id, u, y, p, len, h, depth, role, 'concrete', extra);
}

interface Win {
  a: number;
  b: number;
  bottom: number;
  top: number;
  cols?: number;
  rows?: number;
  glass?: boolean;
  shutter?: FinishKind | null;
  box?: FinishKind | null;
  hood?: boolean;
}

interface DressOptions {
  frame: FinishKind;
  frameTone?: number;
  sillTone?: number;
  /** Blomlådans bladverkston. */
  leaf?: number;
}

function dress(prefix: string, face: Face, wins: readonly Win[], o: DressOptions): MapBox[] {
  const out: MapBox[] = [];
  const frameTone = o.frameTone ?? 0.84;
  const sillTone = o.sillTone ?? 0.88;
  for (const w of wins) {
    const id = `${prefix}-u${Math.round((w.a + w.b) * 10)}-y${Math.round(w.bottom * 10)}`;
    const len = w.b - w.a;
    const h = w.top - w.bottom;
    const cy = (w.top + w.bottom) / 2;
    if (w.glass !== false) {
      out.push(onFace(`${id}-glass`, face, (w.a + w.b) / 2, cy, len, h, 0.03, 'glass', { solid: false, finish: 'glass', tone: 0.7 }, -0.16));
    }
    // Karm och spröjs.
    out.push(onFace(`${id}-head`, face, (w.a + w.b) / 2, w.top - 0.06, len + 0.3, 0.13, 0.16, 'trim', { solid: false, finish: o.frame, tone: frameTone }, 0.02));
    out.push(onFace(`${id}-sill`, face, (w.a + w.b) / 2, w.bottom + 0.07, len + 0.34, 0.15, 0.24, 'trim', { solid: false, finish: o.frame, tone: sillTone }, 0.05));
    out.push(onFace(`${id}-jamb-l`, face, w.a + 0.055, cy, 0.11, h, 0.14, 'trim', { solid: false, finish: o.frame, tone: frameTone }, 0.02));
    out.push(onFace(`${id}-jamb-r`, face, w.b - 0.055, cy, 0.11, h, 0.14, 'trim', { solid: false, finish: o.frame, tone: frameTone }, 0.02));
    for (let c = 0; c < (w.cols ?? 1); c++) {
      const u = w.a + (len * (c + 1)) / ((w.cols ?? 1) + 1);
      out.push(onFace(`${id}-mull-${c}`, face, u, cy, 0.075, h, 0.1, 'trim', { solid: false, finish: o.frame, tone: frameTone }, 0.03));
    }
    for (let r = 0; r < (w.rows ?? 0); r++) {
      const y = w.bottom + (h * (r + 1)) / ((w.rows ?? 0) + 1);
      out.push(onFace(`${id}-transom-${r}`, face, (w.a + w.b) / 2, y, len, 0.07, 0.1, 'trim', { solid: false, finish: o.frame, tone: frameTone }, 0.03));
    }
    if (w.hood) {
      out.push(onFace(`${id}-hood`, face, (w.a + w.b) / 2, w.top + 0.17, len + 0.56, 0.14, 0.26, 'trim', { solid: false, finish: 'trimStone', tone: 0.8 }, 0.02));
    }
    if (w.shutter) {
      const sw = Math.min(0.62, len * 0.26);
      for (const s of [-1, 1]) {
        const u = s < 0 ? w.a - sw / 2 - 0.07 : w.b + sw / 2 + 0.07;
        out.push(onFace(`${id}-shutter-${s < 0 ? 'l' : 'r'}`, face, u, cy, sw, h + 0.08, 0.075, 'trim', { solid: false, finish: w.shutter, tone: 0.66 }, 0.05));
        out.push(onFace(`${id}-shutter-edge-${s < 0 ? 'l' : 'r'}`, face, u, w.top - 0.06, sw + 0.05, 0.06, 0.09, 'trim', { solid: false, finish: o.frame, tone: frameTone }, 0.045));
      }
    }
    if (w.box) {
      const bw = Math.min(len - 0.2, 1.8);
      out.push(onFace(`${id}-box`, face, (w.a + w.b) / 2, w.bottom - 0.14, bw, 0.24, 0.32, 'trim', { solid: false, finish: w.box, tone: 0.6 }, 0.1));
      const clumps = Math.max(3, Math.round(bw / 0.36));
      for (let k = 0; k < clumps; k++) {
        const u = (w.a + w.b) / 2 - bw / 2 + 0.16 + (k * (bw - 0.32)) / Math.max(1, clumps - 1);
        out.push(onFace(`${id}-leaf-${k}`, face, u, w.bottom + 0.06 + (k % 2) * 0.05, 0.36, 0.26 + (k % 3) * 0.05, 0.3, 'trim', { solid: false, finish: 'foliage', tone: (o.leaf ?? 0.62) + (k % 2) * 0.06 }, 0.1));
        if (k % 2 === 0) {
          out.push(onFace(`${id}-bloom-${k}`, face, u + 0.06, w.bottom + 0.2, 0.13, 0.13, 0.14, 'trim', { solid: false, finish: k % 4 === 0 ? 'ochre' : 'awningRed', tone: 0.82 }, 0.22));
        }
      }
    }
  }
  return out;
}

const G = true;
const N = null;

export const windowDressing: MapBox[] = [
  // --- Kajhotellet: varma putsfasader, teal luckor, blomlådor och 2 balkonger
  ...dress('win-hotel-s', hotelS, [
    { a: -32.6, b: -29.6, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: -23.6, b: -21.0, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: -36.0, b: -33.2, bottom: 4.0, top: 5.2, cols: 1, rows: 1, shutter: 'teal', hood: true },
    { a: -30.0, b: -27.0, bottom: 4.0, top: 5.2, cols: 1, rows: 1, box: 'wood' },
    { a: -24.5, b: -21.5, bottom: 4.0, top: 5.2, cols: 2, rows: 1, box: 'wood' },
  ], { frame: 'white', frameTone: 0.86, sillTone: 0.9 }),
  ...dress('win-hotel-e', hotelE, [
    { a: -36.3, b: -33.4, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: -27.8, b: -24.8, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: -36.0, b: -33.2, bottom: 4.0, top: 5.2, cols: 1, rows: 1, shutter: 'teal', hood: true },
    { a: -31.5, b: -28.5, bottom: 4.0, top: 5.2, cols: 1, rows: 1, box: 'wood' },
    { a: -27.0, b: -24.2, bottom: 4.0, top: 5.2, cols: 1, rows: 1, shutter: 'teal', hood: true },
  ], { frame: 'white', frameTone: 0.86, sillTone: 0.9 }),
  ...dress('win-hotel-w', hotelW, [
    { a: -35.5, b: -32.5, bottom: 1.0, top: 2.35, cols: 1, rows: 1 },
    { a: -29.5, b: -26.5, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: -35.5, b: -32.5, bottom: 4.0, top: 5.2, cols: 1, rows: 1, shutter: 'teal', hood: true },
    { a: -29.5, b: -26.5, bottom: 4.0, top: 5.2, cols: 1, rows: 1, shutter: 'teal', box: 'wood' },
  ], { frame: 'white', frameTone: 0.86, sillTone: 0.9 }),
  ...dress('win-hotel-n', hotelN, [
    { a: -36.0, b: -33.0, bottom: 1.0, top: 2.35, cols: 1, rows: 1 },
    { a: -29.7, b: -26.7, bottom: 1.0, top: 2.35, cols: 1, rows: 1 },
    { a: -23.5, b: -21.0, bottom: 1.0, top: 2.35, cols: 1, rows: 1 },
    { a: -36.0, b: -33.0, bottom: 4.0, top: 5.2, cols: 1, rows: 1, shutter: 'teal' },
    { a: -29.7, b: -26.7, bottom: 4.0, top: 5.2, cols: 1, rows: 1, shutter: 'teal' },
    { a: -23.5, b: -21.0, bottom: 4.0, top: 5.2, cols: 1, rows: 1, shutter: 'teal' },
  ], { frame: 'white', frameTone: 0.86, sillTone: 0.9 }),

  // --- Strandpaviljongen: kustteal, vita karmar och blomlådor ---------------
  ...dress('win-pav-n', pavN, [
    { a: -37.2, b: -35.2, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: -31.7, b: -29.7, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: -25.8, b: -23.4, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: -36.5, b: -34.2, bottom: 3.95, top: 5.05, cols: 1, rows: 1, shutter: 'teal', hood: true },
    { a: -31.5, b: -29.0, bottom: 3.95, top: 5.05, cols: 1, rows: 1, box: 'wood' },
    { a: -27.5, b: -25.0, bottom: 3.95, top: 5.05, cols: 1, rows: 1, shutter: 'teal', hood: true },
  ], { frame: 'white', frameTone: 0.88, sillTone: 0.92 }),
  ...dress('win-pav-e', pavE, [
    { a: 24.2, b: 26.6, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: 32.6, b: 35.6, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: 24.5, b: 27.0, bottom: 3.95, top: 5.05, cols: 1, rows: 1, shutter: 'teal', hood: true },
    { a: 32.8, b: 35.4, bottom: 3.95, top: 5.05, cols: 1, rows: 1, shutter: 'teal', hood: true },
  ], { frame: 'white', frameTone: 0.88, sillTone: 0.92 }),
  ...dress('win-pav-s', pavS, [
    { a: -35.5, b: -32.5, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: -30.0, b: -27.0, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: -25.0, b: -23.2, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: -35.0, b: -32.0, bottom: 3.95, top: 5.05, cols: 1, rows: 1, shutter: 'teal', hood: true },
    { a: -28.5, b: -25.5, bottom: 3.95, top: 5.05, cols: 1, rows: 1, box: 'wood' },
    { a: -24.5, b: -22.9, bottom: 3.95, top: 5.05, cols: 1, rows: 1, shutter: 'teal' },
  ], { frame: 'white', frameTone: 0.88, sillTone: 0.92 }),
  ...dress('win-pav-w', pavW, [
    { a: 34.2, b: 36.2, bottom: 1.0, top: 2.35, cols: 1, rows: 1, box: 'wood' },
    { a: 24.0, b: 26.2, bottom: 3.95, top: 5.05, cols: 1, rows: 1, shutter: 'teal' },
    { a: 34.2, b: 36.2, bottom: 3.95, top: 5.05, cols: 1, rows: 1, shutter: 'teal' },
  ], { frame: 'white', frameTone: 0.88, sillTone: 0.92 }),

  // --- Varvsverkstaden: mörka stålkarmar och spröjsade industrifönster -------
  ...dress('win-shop-s', shopS, [
    { a: 28.2, b: 31.8, bottom: 1.05, top: 2.4, cols: 2, rows: 1 },
    { a: 37.2, b: 39.6, bottom: 1.05, top: 2.4, cols: 1, rows: 1 },
    { a: 24.5, b: 26.5, bottom: 4.2, top: 5.5, cols: 1, rows: 1 },
    { a: 28.8, b: 31.2, bottom: 4.2, top: 5.5, cols: 2, rows: 1 },
    { a: 34.0, b: 36.0, bottom: 4.2, top: 5.5, cols: 1, rows: 1 },
    { a: 37.8, b: 39.4, bottom: 4.2, top: 5.5, cols: 1, rows: 1 },
  ], { frame: 'iron', frameTone: 0.9, sillTone: 0.78 }),
  ...dress('win-shop-n', shopN, [
    { a: 22.2, b: 25.2, bottom: 1.1, top: 2.4, cols: 2, rows: 1 },
    { a: 28.4, b: 31.4, bottom: 1.1, top: 2.4, cols: 2, rows: 1 },
    { a: 34.4, b: 37.4, bottom: 1.1, top: 2.4, cols: 2, rows: 1 },
    { a: 22.2, b: 25.2, bottom: 4.2, top: 5.5, cols: 2, rows: 1 },
    { a: 28.4, b: 31.4, bottom: 4.2, top: 5.5, cols: 2, rows: 1 },
    { a: 34.4, b: 37.4, bottom: 4.2, top: 5.5, cols: 2, rows: 1 },
  ], { frame: 'iron', frameTone: 0.9, sillTone: 0.78 }),
  ...dress('win-shop-e', shopE, [
    { a: -37.0, b: -34.0, bottom: 1.1, top: 2.4, cols: 2, rows: 1 },
    { a: -25.8, b: -23.2, bottom: 1.1, top: 2.4, cols: 1, rows: 1 },
    { a: -36.5, b: -33.5, bottom: 4.2, top: 5.5, cols: 2, rows: 1 },
    { a: -31.5, b: -29.0, bottom: 4.2, top: 5.5, cols: 1, rows: 1 },
    { a: -26.5, b: -23.6, bottom: 4.2, top: 5.5, cols: 2, rows: 1 },
  ], { frame: 'iron', frameTone: 0.9, sillTone: 0.78 }),
  ...dress('win-shop-w', shopW, [
    { a: -37.2, b: -34.6, bottom: 1.1, top: 2.4, cols: 1, rows: 1 },
    { a: -27.0, b: -24.2, bottom: 1.1, top: 2.4, cols: 1, rows: 1 },
    { a: -36.8, b: -33.8, bottom: 4.2, top: 5.5, cols: 1, rows: 1 },
    { a: -28.2, b: -24.8, bottom: 4.2, top: 5.5, cols: 2, rows: 1 },
  ], { frame: 'iron', frameTone: 0.9, sillTone: 0.78 }),

  // --- Lotsutkiken: ljus stenkarm, bruna luckor och spröjs --------------------
  ...dress('win-tow-n', towN, [
    { a: 30.8, b: 32.6, bottom: 1.1, top: 2.4, cols: 1, rows: 1 },
    { a: 25.4, b: 27.4, bottom: 4.0, top: 5.4, cols: 1, rows: 1, shutter: 'wood', hood: true },
    { a: 30.8, b: 32.8, bottom: 4.0, top: 5.4, cols: 1, rows: 1, box: 'wood' },
    { a: 35.0, b: 37.0, bottom: 4.0, top: 5.4, cols: 1, rows: 1, shutter: 'wood', hood: true },
  ], { frame: 'trimStone', frameTone: 0.9, sillTone: 0.86 }),
  ...dress('win-tow-w', towW, [
    { a: 25.2, b: 27.2, bottom: 1.1, top: 2.4, cols: 1, rows: 1 },
    { a: 33.4, b: 35.8, bottom: 1.1, top: 2.4, cols: 1, rows: 1 },
    { a: 26.2, b: 28.2, bottom: 4.0, top: 5.4, cols: 1, rows: 1, shutter: 'wood', hood: true },
    { a: 32.4, b: 34.8, bottom: 4.0, top: 5.4, cols: 1, rows: 1, shutter: 'wood', hood: true },
  ], { frame: 'trimStone', frameTone: 0.9, sillTone: 0.86 }),
  ...dress('win-tow-e', towE, [
    { a: 26.2, b: 28.8, bottom: 1.1, top: 2.4, cols: 1, rows: 1 },
    { a: 32.0, b: 35.0, bottom: 1.1, top: 2.4, cols: 1, rows: 1 },
    { a: 26.2, b: 28.8, bottom: 4.0, top: 5.4, cols: 1, rows: 1, shutter: 'wood', hood: true },
    { a: 32.0, b: 35.0, bottom: 4.0, top: 5.4, cols: 1, rows: 1, shutter: 'wood', hood: true },
  ], { frame: 'trimStone', frameTone: 0.9, sillTone: 0.86 }),
  ...dress('win-tow-s', towS, [
    { a: 27.2, b: 30.4, bottom: 1.1, top: 2.4, cols: 1, rows: 1 },
    { a: 32.2, b: 35.2, bottom: 1.1, top: 2.4, cols: 1, rows: 1 },
    { a: 26.6, b: 29.6, bottom: 4.0, top: 5.4, cols: 1, rows: 1, shutter: 'wood', hood: true },
    { a: 31.8, b: 35.2, bottom: 4.0, top: 5.4, cols: 1, rows: 1, shutter: 'wood', hood: true },
  ], { frame: 'trimStone', frameTone: 0.9, sillTone: 0.86 }),
];

export { G as GLASS_ON, N as NO_SHUTTER };
