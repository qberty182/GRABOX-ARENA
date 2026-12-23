import type { ArenaTheme } from '../data/types';
import {
  bolt,
  css,
  ctx2d,
  makeCanvas,
  makeGrainTile,
  mulberry,
  scratches,
  speckle,
} from './paint-kit';

/** Full-colour printed steel crate face: frame, hazard band, stencil, bolts and wear. */
export function paintCrate(): HTMLCanvasElement {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = ctx2d(c);
  ctx.fillStyle = '#25292b';
  ctx.fillRect(0, 0, S, S);
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, '#848a7c');
  g.addColorStop(0.55, '#6b7064');
  g.addColorStop(1, '#585d53');
  ctx.fillStyle = g;
  ctx.fillRect(22, 22, S - 44, S - 44);
  ctx.fillStyle = 'rgba(14,16,18,0.3)';
  ctx.fillRect(48, 102, S - 96, S - 150);
  ctx.strokeStyle = 'rgba(235,228,208,0.18)';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 102, S - 96, S - 150);
  // Hazard band across the top of the inner panel.
  ctx.save();
  ctx.beginPath();
  ctx.rect(48, 52, S - 96, 40);
  ctx.clip();
  ctx.fillStyle = '#e17c2c';
  ctx.fillRect(48, 52, S - 96, 40);
  ctx.fillStyle = '#222528';
  for (let x = -60; x < S + 60; x += 54) {
    ctx.beginPath();
    ctx.moveTo(x, 92);
    ctx.lineTo(x + 24, 92);
    ctx.lineTo(x + 24 + 40, 52);
    ctx.lineTo(x + 40, 52);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(6,7,8,0.5)';
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, S - 52, S - 52);
  ctx.strokeStyle = 'rgba(245,238,218,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, S - 64, S - 64);
  for (const [bx, by] of [[44, 44], [S - 44, 44], [44, S - 44], [S - 44, S - 44]] as const) bolt(ctx, bx, by, 7);
  for (let i = 0; i < 4; i++) {
    const p = 104 + i * 101;
    bolt(ctx, p, 42, 3.4);
    bolt(ctx, p, S - 42, 3.4);
    bolt(ctx, 42, p + 40, 3.4);
    bolt(ctx, S - 42, p + 40, 3.4);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 94px "Bahnschrift","Arial Narrow","Segoe UI",sans-serif';
  ctx.fillStyle = 'rgba(8,9,10,0.55)';
  ctx.fillText('GRÅBOX', S / 2 + 3, 238 + 4);
  ctx.fillStyle = '#f3ecd9';
  ctx.fillText('GRÅBOX', S / 2, 238);
  ctx.font = '700 24px "Consolas","Courier New",monospace';
  ctx.fillStyle = '#f0b56a';
  ctx.fillText('UTRUSTNING · 01', S / 2, 304);
  ctx.font = '700 23px "Consolas","Courier New",monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(238,232,214,0.72)';
  ctx.fillText('25 KG', 66, 426);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f2914a';
  ctx.fillText('GBX-A01', S - 66, 426);
  const rnd = mulberry(606);
  scratches(ctx, rnd, 48, S, S, 'rgba(255,244,220,0.2)', 'rgba(10,10,10,0.28)');
  speckle(ctx, rnd, 280, S, S, 'rgba(248,236,210,0.24)', 'rgba(18,16,14,0.3)');
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = ctx.createPattern(makeGrainTile(256, 21), 'repeat') ?? '#ccc';
  ctx.fillRect(0, 0, S, S);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** Soft radial glow for additive sprites (white → transparent; tinted by material color). */
export function paintGlow(): HTMLCanvasElement {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = ctx2d(c);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.5)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.15)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return c;
}

/** Small soft particle for drifting dust. */
export function paintDust(): HTMLCanvasElement {
  const S = 32;
  const c = makeCanvas(S, S);
  const ctx = ctx2d(c);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return c;
}

/** Warm lit industrial interior seen through gate panes and cabin windows. */
export function paintWindow(): HTMLCanvasElement {
  const W = 256;
  const H = 384;
  const c = makeCanvas(W, H);
  const ctx = ctx2d(c);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#5e3c2c');
  g.addColorStop(0.35, '#b96f3c');
  g.addColorStop(0.68, '#f0a65f');
  g.addColorStop(1, '#ffd094');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const x of [42, 128, 214]) {
    const beam = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
    beam.addColorStop(0, 'rgba(255,225,170,0)');
    beam.addColorStop(0.5, 'rgba(255,232,180,0.32)');
    beam.addColorStop(1, 'rgba(255,225,170,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(x - 16, 0, 32, H);
  }
  // Rack and crate silhouettes in the lit hall.
  ctx.fillStyle = 'rgba(48,32,24,0.72)';
  ctx.fillRect(0, 272, W, 7);
  ctx.fillRect(0, 168, W, 5);
  ctx.fillStyle = 'rgba(38,26,20,0.82)';
  ctx.fillRect(10, 316, 76, 68);
  ctx.fillRect(98, 296, 54, 88);
  ctx.fillRect(164, 326, 82, 58);
  ctx.fillRect(64, 226, 46, 46);
  ctx.fillStyle = 'rgba(30,21,17,0.7)';
  ctx.fillRect(0, 0, 14, H);
  ctx.fillRect(W - 14, 0, 14, H);
  ctx.fillRect(0, 0, W, 18);
  const v = ctx.createRadialGradient(W / 2, H * 0.62, 20, W / 2, H * 0.62, H * 0.72);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(20,12,8,0.5)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  return c;
}

/** Equirectangular dusk sky used to build the PMREM environment for reflections. */
export function paintEquirect(theme: ArenaTheme): HTMLCanvasElement {
  const W = 512;
  const H = 256;
  const c = makeCanvas(W, H);
  const ctx = ctx2d(c);
  const sky = ctx.createLinearGradient(0, 0, 0, H / 2);
  sky.addColorStop(0, css(theme.skyTop));
  sky.addColorStop(0.55, css(theme.skyTop));
  sky.addColorStop(1, css(theme.skyHorizon));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H / 2);
  const mid = ctx.createLinearGradient(0, H * 0.16, 0, H * 0.5);
  mid.addColorStop(0, css(theme.skyHorizon, 0));
  mid.addColorStop(1, css(theme.skyHorizon, 0.8));
  ctx.fillStyle = mid;
  ctx.fillRect(0, H * 0.16, W, H * 0.34);
  const ground = ctx.createLinearGradient(0, H / 2, 0, H);
  ground.addColorStop(0, css(theme.skyHorizon, 0.9));
  ground.addColorStop(0.08, '#3b312f');
  ground.addColorStop(0.5, '#241f20');
  ground.addColorStop(1, '#131214');
  ctx.fillStyle = ground;
  ctx.fillRect(0, H / 2, W, H / 2);
  // Sun hotspot mapped to equirect UV (u from atan2(z, x), v from elevation).
  const [sx, sy, sz] = theme.sunPosition;
  const len = Math.hypot(sx, sy, sz) || 1;
  const dx = sx / len;
  const dy = sy / len;
  const dz = sz / len;
  const u = Math.atan2(dz, dx) / (Math.PI * 2) + 0.5;
  const v = Math.asin(Math.max(-1, Math.min(1, dy))) / Math.PI + 0.5;
  const px = u * W;
  const py = (1 - v) * H;
  const sun = ctx.createRadialGradient(px, py, 0, px, py, 96);
  sun.addColorStop(0, css(theme.sunColor, 0.95));
  sun.addColorStop(0.2, css(theme.sunColor, 0.55));
  sun.addColorStop(0.55, css(theme.sunColor, 0.18));
  sun.addColorStop(1, css(theme.sunColor, 0));
  ctx.fillStyle = sun;
  ctx.fillRect(px - 96, py - 96, 192, 192);
  return c;
}
