import {
  blotches,
  ctx2d,
  makeCanvas,
  makeGrainTile,
  mulberry,
  noiseBase,
  rivet,
  scratches,
  seam,
  speckle,
} from './paint-kit';

/**
 * Tileable surface textures (albedo). The map builder scales each box's UVs to
 * world metres, so one shared material covers every wall / crate / beam.
 */

/** Concrete with formwork seams, tie holes, damp stains and fine grain. Tile ≈ 3.2 m. */
export function paintConcrete(): HTMLCanvasElement {
  const S = 512;
  const c = noiseBase(S, 11, [184, 180, 171], 0.42, 3);
  const ctx = ctx2d(c);
  const rnd = mulberry(101);
  blotches(ctx, rnd, 16, S, S, 'rgba(52,45,38,A)', 0.2, 150);
  blotches(ctx, rnd, 10, S, S, 'rgba(250,242,224,A)', 0.12, 130);
  blotches(ctx, rnd, 7, S, S, 'rgba(104,88,64,A)', 0.13, 90);
  for (let i = 0; i < 9; i++) {
    const x = rnd() * S;
    const len = 80 + rnd() * 180;
    const g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, 'rgba(40,35,30,0.16)');
    g.addColorStop(1, 'rgba(40,35,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, rnd() * 180, 5 + rnd() * 14, len);
  }
  for (const p of [0, 256]) {
    seam(ctx, 0, p, S, p);
    seam(ctx, p, 0, p, S);
  }
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const x = 64 + gx * 128 + (gy % 2) * 8;
      const y = 128 + gy * 96;
      ctx.fillStyle = 'rgba(28,25,22,0.42)';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(200,194,182,0.22)';
      ctx.beginPath();
      ctx.arc(x - 1, y - 1, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  scratches(ctx, rnd, 26, S, S, 'rgba(240,235,220,0.1)', 'rgba(20,18,16,0.14)');
  speckle(ctx, rnd, 420, S, S, 'rgba(255,250,238,0.22)', 'rgba(30,26,22,0.24)');
  return c;
}

/** Painted steel cladding with ribs, panel seams, rivets and grime. Tile ≈ 2.4 m. */
export function paintDarkPanels(): HTMLCanvasElement {
  const S = 512;
  const c = noiseBase(S, 23, [158, 164, 170], 0.3, 2);
  const ctx = ctx2d(c);
  const rnd = mulberry(202);
  blotches(ctx, rnd, 12, S, S, 'rgba(20,22,25,A)', 0.24, 130);
  blotches(ctx, rnd, 6, S, S, 'rgba(184,120,72,A)', 0.16, 80);
  for (const p of [0, 256]) {
    seam(ctx, 0, p, S, p);
    seam(ctx, p, 0, p, S);
  }
  for (const x of [64, 128, 192, 320, 384, 448]) {
    ctx.fillStyle = 'rgba(10,12,14,0.16)';
    ctx.fillRect(x, 0, 3, S);
    ctx.fillStyle = 'rgba(240,244,246,0.09)';
    ctx.fillRect(x + 3, 0, 2, S);
  }
  for (let i = 0; i < 8; i++) {
    const p = 32 + i * 64;
    rivet(ctx, p, 20, 3.2);
    rivet(ctx, p, 236, 3.2);
    rivet(ctx, p, 276, 3.2);
    rivet(ctx, p, 492, 3.2);
    rivet(ctx, 20, p, 3.2);
    rivet(ctx, 236, p, 3.2);
    rivet(ctx, 276, p, 3.2);
    rivet(ctx, 492, p, 3.2);
  }
  scratches(ctx, rnd, 34, S, S, 'rgba(240,240,235,0.13)', 'rgba(10,10,12,0.2)');
  speckle(ctx, rnd, 260, S, S, 'rgba(255,255,250,0.16)', 'rgba(15,15,18,0.22)');
  return c;
}

/** Brushed galvanised steel with seams, rivets and scratches. Tile ≈ 2.0 m. */
export function paintMetal(): HTMLCanvasElement {
  const S = 512;
  const c = noiseBase(S, 37, [190, 195, 198], 0.22, 2);
  const ctx = ctx2d(c);
  const rnd = mulberry(303);
  for (let i = 0; i < 220; i++) {
    const y = rnd() * S;
    const a = (0.03 + rnd() * 0.08).toFixed(3);
    ctx.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(20,25,30,${a})`;
    ctx.fillRect(0, y, S, 1 + rnd() * 1.5);
  }
  blotches(ctx, rnd, 8, S, S, 'rgba(40,44,50,A)', 0.16, 120);
  for (const p of [0, 256]) {
    seam(ctx, 0, p, S, p);
    seam(ctx, p, 0, p, S);
  }
  for (let i = 0; i < 8; i++) {
    const p = 32 + i * 64;
    rivet(ctx, p, 22, 3);
    rivet(ctx, p, 234, 3);
    rivet(ctx, p, 278, 3);
    rivet(ctx, p, 490, 3);
    rivet(ctx, 22, p, 3);
    rivet(ctx, 234, p, 3);
    rivet(ctx, 278, p, 3);
    rivet(ctx, 490, p, 3);
  }
  scratches(ctx, rnd, 28, S, S, 'rgba(255,255,255,0.22)', 'rgba(20,24,28,0.2)');
  return c;
}

/** Dark bar grating. Tile ≈ 1.2 m. */
export function paintGrate(): HTMLCanvasElement {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = ctx2d(c);
  ctx.fillStyle = '#23282c';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 32) {
    const g = ctx.createLinearGradient(0, y + 8, 0, y + 23);
    g.addColorStop(0, '#a7aeb2');
    g.addColorStop(0.45, '#747c82');
    g.addColorStop(1, '#3f464b');
    ctx.fillStyle = g;
    ctx.fillRect(0, y + 8, S, 15);
  }
  for (let x = 0; x < S; x += 64) {
    const g = ctx.createLinearGradient(x + 20, 0, x + 36, 0);
    g.addColorStop(0, '#8b949a');
    g.addColorStop(0.5, '#5a6268');
    g.addColorStop(1, '#2c3236');
    ctx.fillStyle = g;
    ctx.fillRect(x + 20, 0, 16, S);
  }
  const rnd = mulberry(404);
  blotches(ctx, rnd, 8, S, S, 'rgba(15,15,16,A)', 0.3, 90);
  scratches(ctx, rnd, 24, S, S, 'rgba(240,240,240,0.16)', 'rgba(0,0,0,0.3)');
  return c;
}

/** Worn orange/charcoal hazard stripes. Tile ≈ 1.0 m. */
export function paintHazard(): HTMLCanvasElement {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = ctx2d(c);
  ctx.fillStyle = '#e17c2c';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#222528';
  for (let i = -2; i < 9; i++) {
    const x = i * 128;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 66, 0);
    ctx.lineTo(x + 66 + S, S);
    ctx.lineTo(x + S, S);
    ctx.closePath();
    ctx.fill();
  }
  const rnd = mulberry(505);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(makeGrainTile(256, 12), 'repeat') ?? '#ccc';
  ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = 'source-over';
  blotches(ctx, rnd, 12, S, S, 'rgba(28,25,22,A)', 0.3, 90);
  scratches(ctx, rnd, 40, S, S, 'rgba(255,235,205,0.2)', 'rgba(12,12,12,0.34)');
  speckle(ctx, rnd, 380, S, S, 'rgba(240,226,200,0.28)', 'rgba(20,18,16,0.34)');
  return c;
}
