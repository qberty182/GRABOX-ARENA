import type { MapSign } from '../data/types';
import { ctx2d, makeCanvas, makeGrainTile, mulberry } from './paint-kit';
import { AMBER, CREAM, DISPLAY, MONO, SUB, drawLine, drawTitle } from './sign-text';

/**
 * Sign plates are painted to canvas and used as unlit textures, so they stay
 * readable in dusk shade. Three templates share one industrial plate style:
 * 'title' = big banner with hazard ends, 'label' = equipment plate with accent
 * bar, 'stencil' = amber workshop stencil with warning triangle.
 */

function plate(ctx: CanvasRenderingContext2D, W: number, H: number, rnd: () => number): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#20252a');
  g.addColorStop(0.55, '#181c20');
  g.addColorStop(1, '#101317');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 80; i++) {
    const y = rnd() * H;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, W, 1 + rnd() * 2);
  }
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(makeGrainTile(128, 33), 'repeat') ?? '#ccc';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  const pad = Math.max(5, H * 0.055);
  ctx.strokeStyle = 'rgba(240,220,190,0.22)';
  ctx.lineWidth = Math.max(2, H * 0.014);
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = Math.max(1, H * 0.01);
  ctx.strokeRect(pad * 0.45, pad * 0.45, W - pad * 0.9, H - pad * 0.9);
}

function hazardEnds(ctx: CanvasRenderingContext2D, W: number, H: number, bandW: number): void {
  for (const x0 of [0, W - bandW]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 0, bandW, H);
    ctx.clip();
    ctx.fillStyle = '#df7b2e';
    ctx.fillRect(x0, 0, bandW, H);
    ctx.fillStyle = '#1a1c1e';
    const step = Math.max(18, H * 0.2);
    for (let x = x0 - H - step; x < x0 + bandW + step; x += step * 2) {
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.lineTo(x + step, H);
      ctx.lineTo(x + step + H, 0);
      ctx.lineTo(x + H, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function rivets(ctx: CanvasRenderingContext2D, W: number, H: number): void {
  const r = Math.max(2.5, H * 0.028);
  const inset = Math.max(9, H * 0.115);
  for (const [x, y] of [[inset, inset], [W - inset, inset], [inset, H - inset], [W - inset, H - inset]] as const) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath();
    ctx.arc(x + 1.5, y + 2, r + 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b9093';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,248,228,0.55)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
}

function weather(ctx: CanvasRenderingContext2D, W: number, H: number, rnd: () => number, heavy: boolean): void {
  const count = heavy ? 46 : 26;
  for (let i = 0; i < count; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const len = (H * 0.08) * (0.4 + rnd() * 1.6);
    const ang = (rnd() - 0.5) * 0.7;
    ctx.strokeStyle = rnd() < 0.5 ? 'rgba(255,235,205,0.1)' : 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1 + rnd() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  for (let i = 0; i < (heavy ? 220 : 120); i++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,236,208,0.08)' : 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.arc(rnd() * W, rnd() * H, 0.7 + rnd() * Math.max(1.4, H * 0.012), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Paint one sign plate to a canvas. Width is clamped to 512–2048 px. */
export function paintSign(sign: MapSign): HTMLCanvasElement {
  const W = Math.min(2048, Math.max(512, Math.round(sign.width * 200)));
  const H = Math.max(96, Math.round(W * (sign.height / sign.width)));
  const c = makeCanvas(W, H);
  const ctx = ctx2d(c);
  let seed = 7;
  for (let i = 0; i < sign.id.length; i++) seed = (seed * 31 + sign.id.charCodeAt(i)) >>> 0;
  const rnd = mulberry(seed);
  const tone = sign.tone ?? 'label';

  if (tone === 'title') {
    const bandW = Math.round(H * 0.3);
    plate(ctx, W, H, rnd);
    hazardEnds(ctx, W, H, bandW);
    const contentX = bandW + H * 0.14;
    const contentW = W - contentX * 2;
    ctx.fillStyle = 'rgba(255,160,90,0.75)';
    ctx.fillRect(contentX, H * 0.12, contentW, Math.max(2, H * 0.016));
    ctx.fillRect(contentX, H * 0.88, contentW, Math.max(2, H * 0.016));
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(contentX, H * 0.12 + Math.max(2, H * 0.016), contentW, Math.max(1, H * 0.008));
    drawTitle(ctx, sign.text, W / 2, H * 0.58, H * 0.5, contentW * 0.94);
    if (sign.subtext) {
      drawLine(ctx, sign.subtext, W / 2, H * 0.8, {
        size: Math.max(13, H * 0.125),
        weight: 700,
        family: MONO,
        trackingEm: 0.17,
        color: SUB,
        align: 'center',
        maxWidth: contentW * 0.9,
      });
    }
    rivets(ctx, W, H);
    weather(ctx, W, H, rnd, false);
    return c;
  }

  if (tone === 'stencil') {
    const bandW = Math.round(H * 0.62);
    plate(ctx, W, H, rnd);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, H * 0.13, H);
    ctx.clip();
    ctx.fillStyle = '#df7b2e';
    ctx.fillRect(0, 0, H * 0.13, H);
    ctx.fillStyle = '#1a1c1e';
    const step = Math.max(18, H * 0.2);
    for (let x = -H - step; x < H + step; x += step * 2) {
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.lineTo(x + step, H);
      ctx.lineTo(x + step + H, 0);
      ctx.lineTo(x + H, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Warning triangle.
    const tx = bandW * 0.58;
    const ty = H * 0.51;
    const tr = H * 0.22;
    ctx.fillStyle = '#f4b25e';
    ctx.beginPath();
    ctx.moveTo(tx, ty - tr * 1.1);
    ctx.lineTo(tx + tr * 1.05, ty + tr * 0.78);
    ctx.lineTo(tx - tr * 1.05, ty + tr * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1a1c1e';
    ctx.fillRect(tx - tr * 0.12, ty - tr * 0.42, tr * 0.24, tr * 0.7);
    ctx.beginPath();
    ctx.arc(tx, ty + tr * 0.52, tr * 0.15, 0, Math.PI * 2);
    ctx.fill();
    const contentX = bandW + H * 0.03;
    const contentW = W - contentX - H * 0.2;
    drawLine(ctx, sign.text, contentX, H * 0.57, {
      size: H * 0.44,
      weight: 800,
      family: DISPLAY,
      trackingEm: 0.06,
      color: AMBER,
      align: 'left',
      maxWidth: contentW,
    });
    if (sign.subtext) {
      drawLine(ctx, sign.subtext, contentX, H * 0.83, {
        size: Math.max(12, H * 0.125),
        weight: 700,
        family: MONO,
        trackingEm: 0.16,
        color: '#ded5c4',
        align: 'left',
        maxWidth: contentW,
      });
    }
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(H * 0.13 + bandW * 0.04, H * 0.84, contentX, Math.max(3, H * 0.04));
    rivets(ctx, W, H);
    weather(ctx, W, H, rnd, true);
    return c;
  }

  // 'label' — equipment plate: accent bar, left-aligned text, hazard tail.
  const bandW = Math.round(H * 0.28);
  plate(ctx, W, H, rnd);
  hazardEnds(ctx, W, H, bandW);
  const barX = bandW + H * 0.14;
  const contentX = barX + H * 0.07 + H * 0.13;
  ctx.fillStyle = '#f08a3c';
  ctx.fillRect(barX, H * 0.2, H * 0.07, H * 0.6);
  const contentW = W - bandW - contentX - H * 0.16;
  drawLine(ctx, sign.text, contentX, H * 0.57, {
    size: H * 0.42,
    weight: 800,
    family: DISPLAY,
    trackingEm: 0.05,
    color: CREAM,
    align: 'left',
    maxWidth: contentW,
  });
  if (sign.subtext) {
    drawLine(ctx, sign.subtext, contentX, H * 0.83, {
      size: Math.max(12, H * 0.13),
      weight: 700,
      family: MONO,
      trackingEm: 0.14,
      color: SUB,
      align: 'left',
      maxWidth: contentW,
    });
  }
  rivets(ctx, W, H);
  weather(ctx, W, H, rnd, false);
  return c;
}
