import type { FinishKind } from '../data/types';
import { blotches, ctx2d, makeCanvas, makeGrainTile, mulberry, speckle } from './paint-kit';

/** Texturutval för de rikare fasad-/prop-finishes som hamnkartan använder. */
export type FinishPattern =
  | 'brick'
  | 'plaster'
  | 'stone'
  | 'wood'
  | 'shingle'
  | 'corrugated'
  | 'copper'
  | 'foliage'
  | 'bark'
  | 'awning';

export const FINISH_TILE: Partial<Record<FinishKind, number>> = {
  plaster: 3.4,
  brick: 2.2,
  stone: 3.0,
  trimStone: 2.4,
  wood: 2.0,
  slate: 2.2,
  roofMetal: 2.4,
  copper: 2.2,
  tile: 1.8,
  iron: 2.0,
  bronze: 2.0,
  glass: 0,
  bark: 1.0,
  foliage: 1.6,
  awningRed: 1.0,
  awningTeal: 1.0,
  awningOchre: 1.0,
  containerRed: 2.4,
  containerTeal: 2.4,
  containerOchre: 2.4,
  containerBlue: 2.4,
  crate: 0,
  water: 0,
  white: 2.4,
  teal: 2.4,
  red: 2.4,
  ochre: 2.4,
  flag: 0,
};

export function finishPattern(finish: FinishKind): FinishPattern | null {
  switch (finish) {
    case 'brick':
      return 'brick';
    case 'plaster':
    case 'white':
    case 'teal':
    case 'red':
    case 'ochre':
      return 'plaster';
    case 'stone':
    case 'trimStone':
      return 'stone';
    case 'wood':
      return 'wood';
    case 'slate':
    case 'tile':
      return 'shingle';
    case 'roofMetal':
    case 'containerRed':
    case 'containerTeal':
    case 'containerOchre':
    case 'containerBlue':
      return 'corrugated';
    case 'copper':
      return 'copper';
    case 'foliage':
      return 'foliage';
    case 'bark':
      return 'bark';
    case 'awningRed':
    case 'awningTeal':
    case 'awningOchre':
      return 'awning';
    case 'iron':
    case 'bronze':
      return 'plaster';
    default:
      return null;
  }
}

const S = 512;

/** Ljusa, tintbara mönster: materialets färg kommer från temats finishColors. */
export function paintFinishPattern(kind: FinishPattern): HTMLCanvasElement {
  const c = makeCanvas(S, S);
  const ctx = ctx2d(c);
  const rnd = mulberry(kind.length * 97 + kind.charCodeAt(0) * 13 + 7);
  // Övercast: mönstren är neutralt kalla (färgen kommer ändå från temats finishColors).
  ctx.fillStyle = '#e1e4e1';
  ctx.fillRect(0, 0, S, S);

  if (kind === 'brick') {
    ctx.fillStyle = '#d5d9d5';
    ctx.fillRect(0, 0, S, S);
    const bh = 40;
    const bw = 92;
    for (let row = 0; row < S / bh; row++) {
      const offset = (row % 2) * (bw / 2);
      for (let col = -1; col < S / bw + 1; col++) {
        const x = col * bw + offset + 4;
        const y = row * bh + 4;
        const tone = 180 + Math.floor(rnd() * 48);
        ctx.fillStyle = `rgb(${tone - 4},${tone - 2},${tone - 6})`;
        ctx.fillRect(x, y, bw - 7, bh - 7);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x, y, bw - 7, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(x, y + bh - 10, bw - 7, 3);
      }
    }
    blotches(ctx, rnd, 10, S, S, 'rgba(38,46,48,A)', 0.24, 110);
    speckle(ctx, rnd, 380, S, S, 'rgba(236,240,236,0.3)', 'rgba(32,36,38,0.28)');
  } else if (kind === 'stone') {
    ctx.fillStyle = '#d7dad7';
    ctx.fillRect(0, 0, S, S);
    const rows = [0, 104, 212, 332, 432, 512];
    for (let r = 0; r < rows.length - 1; r++) {
      const y0 = rows[r]!;
      const y1 = rows[r + 1]!;
      const cols = r % 2 === 0 ? [0, 150, 322, 512] : [-40, 108, 270, 430, 552];
      for (let k = 0; k < cols.length - 1; k++) {
        const x0 = Math.max(0, cols[k]!);
        const x1 = Math.min(S, cols[k + 1]!);
        if (x1 <= x0) continue;
        const tone = 198 + Math.floor(rnd() * 38);
        ctx.fillStyle = `rgb(${tone - 3},${tone - 2},${tone - 5})`;
        ctx.fillRect(x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x0 + 2, y0 + 2, x1 - x0 - 4, 3);
        ctx.fillStyle = 'rgba(34,42,46,0.24)';
        ctx.fillRect(x0 + 2, y1 - 6, x1 - x0 - 4, 4);
      }
    }
    blotches(ctx, rnd, 16, S, S, 'rgba(44,54,58,A)', 0.22, 120);
    speckle(ctx, rnd, 520, S, S, 'rgba(238,242,240,0.26)', 'rgba(28,34,38,0.28)');
  } else if (kind === 'plaster') {
    ctx.fillStyle = '#e7e9e6';
    ctx.fillRect(0, 0, S, S);
    blotches(ctx, rnd, 20, S, S, 'rgba(52,62,66,A)', 0.18, 150);
    blotches(ctx, rnd, 10, S, S, 'rgba(255,255,255,A)', 0.18, 120);
    for (let i = 0; i < 15; i++) {
      const x = rnd() * S;
      const len = 90 + rnd() * 240;
      const g = ctx.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, i % 4 === 0 ? 'rgba(118,76,44,0.16)' : 'rgba(40,50,54,0.18)');
      g.addColorStop(1, 'rgba(40,50,54,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, rnd() * 200, 6 + rnd() * 16, len);
    }
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = ctx.createPattern(makeGrainTile(256, 17), 'repeat') ?? '#ddd';
    ctx.fillRect(0, 0, S, S);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    speckle(ctx, rnd, 260, S, S, 'rgba(240,244,242,0.24)', 'rgba(28,34,38,0.2)');
  } else if (kind === 'wood') {
    ctx.fillStyle = '#d6d3c9';
    ctx.fillRect(0, 0, S, S);
    const planks = 6;
    const pw = S / planks;
    for (let p = 0; p < planks; p++) {
      const tone = 200 + Math.floor(rnd() * 34);
      ctx.fillStyle = `rgb(${tone - 5},${tone - 3},${tone - 8})`;
      ctx.fillRect(p * pw + 1, 0, pw - 2, S);
      ctx.strokeStyle = 'rgba(30,28,24,0.62)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p * pw + 1, 0);
      ctx.lineTo(p * pw + 1, S);
      ctx.stroke();
      for (let g = 0; g < 16; g++) {
        const gx = p * pw + 8 + rnd() * (pw - 16);
        ctx.strokeStyle = `rgba(40,36,30,${0.1 + rnd() * 0.2})`;
        ctx.lineWidth = 1 + rnd() * 1.5;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.bezierCurveTo(gx + 8, S * 0.3, gx - 8, S * 0.7, gx + 4, S);
        ctx.stroke();
      }
      for (const ny of [42, S - 42]) {
        ctx.fillStyle = 'rgba(40,28,18,0.55)';
        ctx.beginPath();
        ctx.arc(p * pw + 20, ny, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p * pw + pw - 20, ny, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    blotches(ctx, rnd, 10, S, S, 'rgba(28,36,38,A)', 0.24, 110);
    speckle(ctx, rnd, 240, S, S, 'rgba(236,238,234,0.24)', 'rgba(24,26,24,0.28)');
  } else if (kind === 'shingle' || kind === 'copper') {
    ctx.fillStyle = '#d2d6d4';
    ctx.fillRect(0, 0, S, S);
    const rows = kind === 'shingle' ? 8 : 6;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const cols = kind === 'shingle' ? 8 : 1;
      for (let c = 0; c < cols; c++) {
        const cw = S / cols;
        const x = c * cw + (kind === 'shingle' ? (r % 2) * (cw / 2) : 0);
        const tone = 204 + Math.floor(rnd() * 38);
        ctx.fillStyle = `rgb(${tone - 4},${tone - 2},${tone - 3})`;
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(x + 1, y + rh - 7, cw - 2, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(x + 1, y + 1, cw - 2, 3);
        if (kind === 'copper') {
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + cw - 2, y);
          ctx.lineTo(x + cw - 2, y + rh);
          ctx.stroke();
        }
      }
    }
    speckle(ctx, rnd, 300, S, S, 'rgba(240,244,244,0.2)', 'rgba(20,24,28,0.26)');
  } else if (kind === 'corrugated') {
    const bands = 18;
    const bw = S / bands;
    for (let i = 0; i < bands; i++) {
      const g = ctx.createLinearGradient(i * bw, 0, (i + 1) * bw, 0);
      g.addColorStop(0, '#a7b0b5');
      g.addColorStop(0.42, '#e4eaec');
      g.addColorStop(0.62, '#eef2f3');
      g.addColorStop(1, '#98a2a8');
      ctx.fillStyle = g;
      ctx.fillRect(i * bw, 0, bw + 1, S);
    }
    for (let i = 0; i < 3; i++) {
      const y = 70 + i * 170;
      ctx.fillStyle = 'rgba(20,22,24,0.42)';
      ctx.fillRect(0, y, S, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, y + 6, S, 3);
    }
    blotches(ctx, rnd, 10, S, S, 'rgba(24,32,36,A)', 0.3, 100);
    blotches(ctx, rnd, 7, S, S, 'rgba(134,80,44,A)', 0.2, 80);
    // Rost- och regnränder som rinner ned från skarvarna.
    for (let i = 0; i < 10; i++) {
      const x = rnd() * S;
      const y = rnd() < 0.5 ? 76 : 246;
      const len = 50 + rnd() * 130;
      const g = ctx.createLinearGradient(0, y, 0, y + len);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(128,74,40,0.34)' : 'rgba(18,26,30,0.32)');
      g.addColorStop(1, 'rgba(18,26,30,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 3 + rnd() * 7, len);
    }
  } else if (kind === 'foliage') {
    ctx.fillStyle = '#5f8740';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
      const x = rnd() * S;
      const y = rnd() * S;
      const r = 7 + rnd() * 20;
      const light = 62 + rnd() * 74;
      ctx.fillStyle = `rgba(${light * 0.62 + 20},${light + 38},${light * 0.5 + 12},0.62)`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.45 + rnd() * 0.4), rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = `rgba(${210 + rnd() * 40},${210 + rnd() * 36},120,${0.12 + rnd() * 0.2})`;
      ctx.beginPath();
      ctx.arc(rnd() * S, rnd() * S, 2 + rnd() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    blotches(ctx, rnd, 10, S, S, 'rgba(14,34,12,A)', 0.36, 80);
  } else if (kind === 'bark') {
    ctx.fillStyle = '#a88763';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 150; i++) {
      const x = rnd() * S;
      ctx.strokeStyle = rnd() < 0.5 ? 'rgba(52,36,22,0.42)' : 'rgba(240,220,190,0.26)';
      ctx.lineWidth = 2 + rnd() * 5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 16, S * 0.35, x - 16, S * 0.65, x + 4, S);
      ctx.stroke();
    }
    speckle(ctx, rnd, 320, S, S, 'rgba(250,235,200,0.24)', 'rgba(32,22,12,0.3)');
  } else if (kind === 'awning') {
    const stripes = 8;
    const sw = S / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#cfcac0';
      ctx.fillRect(i * sw, 0, sw + 1, S);
    }
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = ctx.createPattern(makeGrainTile(128, 31), 'repeat') ?? '#ddd';
    ctx.fillRect(0, 0, S, S);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    blotches(ctx, rnd, 8, S, S, 'rgba(40,36,30,A)', 0.2, 80);
  }
  // Övercast: kall fukt, sot och regnränder på alla mönster. Nyanserna är
  // avsiktligt mörka och lågmälda; färgen tintas sedan av temats finishColors.
  blotches(ctx, rnd, 12, S, S, 'rgba(30,38,42,A)', 0.2, 130);
  blotches(ctx, rnd, 6, S, S, 'rgba(112,70,42,A)', 0.1, 70);
  for (let i = 0; i < 9; i++) {
    const x = rnd() * S;
    const y = rnd() * 180;
    const len = 110 + rnd() * 230;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, 'rgba(24,32,36,0.16)');
    g.addColorStop(1, 'rgba(24,32,36,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 5 + rnd() * 13, len);
  }
  speckle(ctx, rnd, 150, S, S, 'rgba(240,244,242,0.16)', 'rgba(20,24,26,0.2)');
  return c;
}
