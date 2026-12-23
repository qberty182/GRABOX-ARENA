import type { SurfaceKind } from '../data/types';

/**
 * Procedurell 2×2-atlas för kulhål/skadade ytor (256×256 canvas, ingen bildfil
 * eller base64). Rutorna: betong (kluven ljus kant), metall/galler (utslagen
 * blank kant), varningsfärg (flagnad färg) och mörk yta (sot/svedda).
 * combat-decals.ts samplar atlasen via UV-hörnen nedan och äger poolen.
 */

const CELL = 128;

export type DecalCell = 0 | 1 | 2 | 3;

/** UV-hörn för varje 128 px-ruta (flipY=true → rad 0 ligger överst i canvasen). */
export const DECAL_CELL_UV: Record<DecalCell, readonly [number, number]> = {
  0: [0, 0.5], // betong
  1: [0.5, 0.5], // metall
  2: [0, 0], // varningsfärg
  3: [0.5, 0], // mörk/sotad
};

/** Storleksintervall i meter per yttyp. */
export const DECAL_CELL_SIZE: Record<DecalCell, readonly [number, number]> = {
  0: [0.22, 0.3],
  1: [0.16, 0.21],
  2: [0.2, 0.26],
  3: [0.22, 0.3],
};

/** Välj atlas-ruta utifrån träffytans SurfaceKind. */
export function decalCellFor(surface: SurfaceKind | null): DecalCell {
  switch (surface) {
    case 'metal':
    case 'grate':
      return 1;
    case 'hazard':
      return 2;
    case 'dark':
      return 3;
    default:
      return 0;
  }
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Oregelbunden stjärnformad blob (spetsig kant för flisor och utslagen metall). */
function irregularBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  points: number,
  base: number,
  spike: number,
  rnd: () => number,
): void {
  ctx.beginPath();
  for (let i = 0; i < points; i += 1) {
    const a = (i / points) * Math.PI * 2;
    const r = base + (i % 2 === 0 ? 0 : spike * (0.45 + rnd() * 0.8)) + (rnd() - 0.5) * 2.6;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function radialFill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  stops: ReadonlyArray<readonly [number, string]>,
): void {
  const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r1, 0, Math.PI * 2);
  ctx.fill();
}

function cracks(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  count: number,
  from: number,
  reach: number,
  color: string,
  rnd: () => number,
): void {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + (rnd() - 0.5) * 0.7;
    let x = cx + Math.cos(a) * from;
    let y = cy + Math.sin(a) * from;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 1.6 + rnd() * 1.4;
    const steps = 2 + Math.floor(rnd() * 2);
    for (let s = 0; s < steps; s += 1) {
      const len = ((reach - from) / steps) * (0.65 + rnd() * 0.5);
      const wob = (rnd() - 0.5) * 0.6;
      x += Math.cos(a + wob) * len;
      y += Math.sin(a + wob) * len;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function flecks(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  count: number,
  minR: number,
  maxR: number,
  color: string,
  rnd: () => number,
): void {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i += 1) {
    const a = rnd() * Math.PI * 2;
    const r = minR + rnd() * (maxR - minR);
    const s = 0.6 + rnd() * 1.9;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, s, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Betong/sten: ljus kluven kant, mörk grop och sprickor. */
function paintConcrete(ctx: CanvasRenderingContext2D, ox: number, oy: number, rnd: () => number): void {
  const cx = ox + 64;
  const cy = oy + 64;
  radialFill(ctx, cx, cy, 6, 62, [[0, 'rgba(26,23,19,0.62)'], [0.5, 'rgba(44,39,32,0.34)'], [1, 'rgba(44,39,32,0)']]);
  ctx.fillStyle = 'rgba(224,214,195,0.95)';
  irregularBlob(ctx, cx, cy, 30, 31, 11, rnd);
  ctx.fill();
  ctx.fillStyle = 'rgba(129,116,98,0.96)';
  irregularBlob(ctx, cx + 1, cy + 1, 24, 24, 7, rnd);
  ctx.fill();
  radialFill(ctx, cx + 1.5, cy + 1.5, 2, 18, [[0, 'rgba(4,4,4,1)'], [0.62, 'rgba(11,10,8,1)'], [1, 'rgba(38,32,25,0.94)']]);
  cracks(ctx, cx, cy, 8, 15, 53, 'rgba(46,39,30,0.78)', rnd);
  flecks(ctx, cx, cy, 22, 30, 55, 'rgba(233,224,206,0.55)', rnd);
  flecks(ctx, cx, cy, 10, 18, 40, 'rgba(28,24,20,0.6)', rnd);
}

/** Metall/galler: blank utslagen kant, sotring och svart hål. */
function paintMetal(ctx: CanvasRenderingContext2D, ox: number, oy: number, rnd: () => number): void {
  const cx = ox + 64;
  const cy = oy + 64;
  radialFill(ctx, cx, cy, 4, 60, [[0, 'rgba(8,8,10,0.7)'], [0.55, 'rgba(16,16,18,0.36)'], [1, 'rgba(16,16,18,0)']]);
  ctx.fillStyle = 'rgba(222,227,232,0.96)';
  irregularBlob(ctx, cx, cy, 26, 24, 15, rnd);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,42,46,0.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(31,32,36,0.97)';
  irregularBlob(ctx, cx, cy, 22, 17, 5, rnd);
  ctx.fill();
  radialFill(ctx, cx, cy, 1, 11.5, [[0, 'rgba(0,0,0,1)'], [0.7, 'rgba(7,7,8,1)'], [1, 'rgba(27,27,30,0.96)']]);
  // Ljus glimt på den utslagna metallkanten.
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, 26, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
  cracks(ctx, cx, cy, 9, 22, 48, 'rgba(12,12,14,0.62)', rnd);
  flecks(ctx, cx, cy, 16, 26, 52, 'rgba(236,240,244,0.62)', rnd);
  flecks(ctx, cx, cy, 8, 20, 42, 'rgba(10,10,12,0.7)', rnd);
}

/** Varningsfärg (gul/svart): flagnad färg med mörk botten. */
function paintHazard(ctx: CanvasRenderingContext2D, ox: number, oy: number, rnd: () => number): void {
  const cx = ox + 64;
  const cy = oy + 64;
  radialFill(ctx, cx, cy, 6, 60, [[0, 'rgba(24,20,13,0.6)'], [0.55, 'rgba(40,33,20,0.32)'], [1, 'rgba(40,33,20,0)']]);
  ctx.fillStyle = 'rgba(228,178,58,0.97)';
  irregularBlob(ctx, cx, cy, 30, 31, 13, rnd);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,42,12,0.8)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(52,43,30,0.97)';
  irregularBlob(ctx, cx, cy, 24, 23, 6, rnd);
  ctx.fill();
  radialFill(ctx, cx, cy, 2, 16, [[0, 'rgba(3,3,3,1)'], [0.65, 'rgba(12,10,8,1)'], [1, 'rgba(34,28,21,0.95)']]);
  cracks(ctx, cx, cy, 7, 16, 50, 'rgba(40,32,18,0.8)', rnd);
  flecks(ctx, cx, cy, 26, 28, 56, 'rgba(238,190,72,0.62)', rnd);
  flecks(ctx, cx, cy, 12, 20, 48, 'rgba(22,18,12,0.66)', rnd);
}

/** Mörk/sotad yta: mjuk svedda med kol och aska. */
function paintScorch(ctx: CanvasRenderingContext2D, ox: number, oy: number, rnd: () => number): void {
  const cx = ox + 64;
  const cy = oy + 64;
  radialFill(ctx, cx, cy, 5, 62, [[0, 'rgba(4,4,5,0.82)'], [0.42, 'rgba(12,11,10,0.6)'], [0.75, 'rgba(22,20,17,0.3)'], [1, 'rgba(22,20,17,0)']]);
  // Sotstrålar utåt.
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 + (rnd() - 0.5) * 0.3;
    const len = 28 + rnd() * 24;
    const g = ctx.createLinearGradient(
      cx + Math.cos(a) * 14, cy + Math.sin(a) * 14,
      cx + Math.cos(a) * len, cy + Math.sin(a) * len,
    );
    g.addColorStop(0, 'rgba(8,8,8,0.55)');
    g.addColorStop(1, 'rgba(8,8,8,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 3 + rnd() * 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20,18,16,0.96)';
  irregularBlob(ctx, cx, cy, 26, 22, 8, rnd);
  ctx.fill();
  radialFill(ctx, cx, cy, 2, 14, [[0, 'rgba(0,0,0,1)'], [0.7, 'rgba(6,5,5,1)'], [1, 'rgba(24,21,18,0.96)']]);
  flecks(ctx, cx, cy, 22, 24, 54, 'rgba(96,90,82,0.42)', rnd);
  flecks(ctx, cx, cy, 8, 18, 40, 'rgba(5,5,5,0.72)', rnd);
}

/** Målar hela 2×2-atlasen på en ny canvas (256×256). */
export function createDecalAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * 2;
  canvas.height = CELL * 2;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paintConcrete(ctx, 0, 0, makeRng(0x51c0a1));
    paintMetal(ctx, CELL, 0, makeRng(0x51c0a2));
    paintHazard(ctx, 0, CELL, makeRng(0x51c0a3));
    paintScorch(ctx, CELL, CELL, makeRng(0x51c0a4));
  }
  return canvas;
}
