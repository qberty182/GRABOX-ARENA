/** Shared painting helpers for the procedural canvas textures. No external assets. */

export type Ctx = CanvasRenderingContext2D;

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function ctx2d(canvas: HTMLCanvasElement): Ctx {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D-canvas kunde inte skapas för procedurella texturer.');
  return ctx;
}

export function css(hex: number, alpha = 1): string {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
}

/** Small deterministic PRNG so every boot paints the exact same arena. */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashAt(x: number, y: number, seed: number): number {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(seed + 1, 144665);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

/** Tileable value noise on an integer lattice. */
function latticeNoise(x: number, y: number, period: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const w = (ix: number, iy: number): number =>
    hashAt(((ix % period) + period) % period, ((iy % period) + period) % period, seed);
  const a = w(x0, y0);
  const b = w(x0 + 1, y0);
  const c = w(x0, y0 + 1);
  const d = w(x0 + 1, y0 + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Seamlessly tiling fBm in unit square coordinates (u, v ∈ [0, 1)). */
export function tileFbm(u: number, v: number, period: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let p = period;
  for (let o = 0; o < octaves; o++) {
    sum += amp * latticeNoise(u * p, v * p, p, seed + o * 31);
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

/** Greyscale fBm base with per-pixel grain, filling the whole canvas. */
export function noiseBase(
  size: number,
  seed: number,
  base: [number, number, number],
  contrast: number,
  period: number,
): HTMLCanvasElement {
  const canvas = makeCanvas(size, size);
  const ctx = ctx2d(canvas);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  let k = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = tileFbm(x / size, y / size, period, 4, seed);
      const fine = hashAt(x, y, seed + 99) - 0.5;
      const m = 1 + (n - 0.5) * contrast + fine * 0.1;
      d[k++] = Math.max(0, Math.min(255, base[0] * m));
      d[k++] = Math.max(0, Math.min(255, base[1] * m));
      d[k++] = Math.max(0, Math.min(255, base[2] * m));
      d[k++] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Soft tileable grain, used as a multiply overlay on painted surfaces. */
export function makeGrainTile(size: number, seed: number): HTMLCanvasElement {
  return noiseBase(size, seed, [214, 210, 202], 0.5, 4);
}

export function speckle(ctx: Ctx, rnd: () => number, count: number, w: number, h: number, light: string, dark: string): void {
  for (let i = 0; i < count; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 1 + rnd() * 3.5;
    ctx.fillStyle = rnd() < 0.5 ? light : dark;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Soft radial stains. `color` is an rgba() string with the literal "A" where alpha goes. */
export function blotches(
  ctx: Ctx,
  rnd: () => number,
  count: number,
  w: number,
  h: number,
  color: string,
  maxAlpha: number,
  maxR: number,
): void {
  for (let i = 0; i < count; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = maxR * (0.35 + rnd() * 0.65);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace('A', (maxAlpha * (0.5 + rnd() * 0.5)).toFixed(3)));
    g.addColorStop(1, color.replace('A', '0'));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

export function scratches(ctx: Ctx, rnd: () => number, count: number, w: number, h: number, light: string, dark: string): void {
  for (let i = 0; i < count; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const len = 14 + rnd() * 90;
    const ang = (rnd() - 0.5) * 1.1;
    ctx.strokeStyle = rnd() < 0.5 ? light : dark;
    ctx.lineWidth = 0.7 + rnd() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
}

/** Dark groove plus a light bevel highlight: a panel/joint seam. */
export function seam(ctx: Ctx, x1: number, y1: number, x2: number, y2: number): void {
  ctx.strokeStyle = 'rgba(16,15,14,0.42)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,228,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1 + 2, y1 + 2);
  ctx.lineTo(x2 + 2, y2 + 2);
  ctx.stroke();
}

/** Raised metal rivet. */
export function rivet(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.fillStyle = 'rgba(10,11,12,0.6)';
  ctx.beginPath();
  ctx.arc(x + 1, y + 1.5, r + 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(210,214,212,0.6)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

/** Heavy hex-like bolt used on crate frames. */
export function bolt(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.fillStyle = 'rgba(8,9,10,0.65)';
  ctx.beginPath();
  ctx.arc(x + 1, y + 1.5, r + 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8c8f8b';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,250,232,0.5)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.33, 0, Math.PI * 2);
  ctx.fill();
}
