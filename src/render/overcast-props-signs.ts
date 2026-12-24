import type { DressingSignAnchor, DressingSignTone } from '../data/maps/harbor-01/overcast-dressing-anchors';
import { blotches, bolt, ctx2d, makeCanvas, makeGrainTile, mulberry, scratches, speckle } from './paint-kit';

/**
 * Canvas-texturer för den mulna hamndekoren: varningsplåtar (en atlas),
 * elskåpsluckor, tjärad tågvirke, blöt trä och slitna livbojar. Inga externa
 * assets och ingen base64 – allt målas deterministiskt med mulberry.
 */

const DISPLAY = '"Bahnschrift","Arial Narrow","Franklin Gothic Medium","Segoe UI",sans-serif';
const MONO = '"Consolas","Courier New",monospace';

export const SIGN_ATLAS_COLS = 2;
export const SIGN_ATLAS_ROWS = 3;
export const SIGN_CELL_W = 512;
export const SIGN_CELL_H = 256;

/** UV-rektangel (v0 = nederkant, v1 = överkant) för skylt `index` i atlasen. */
export function signAtlasCell(index: number): { u0: number; u1: number; v0: number; v1: number } {
  const col = index % SIGN_ATLAS_COLS;
  const row = Math.floor(index / SIGN_ATLAS_COLS) % SIGN_ATLAS_ROWS;
  return {
    u0: col / SIGN_ATLAS_COLS,
    u1: (col + 1) / SIGN_ATLAS_COLS,
    v0: 1 - (row + 1) / SIGN_ATLAS_ROWS,
    v1: 1 - row / SIGN_ATLAS_ROWS,
  };
}

interface SignPalette {
  bg: string;
  bgLow: string;
  ink: string;
  sub: string;
  border: string;
  accent: string;
}

const SIGN_PALETTES: Record<DressingSignTone, SignPalette> = {
  danger: { bg: '#8f3027', bgLow: '#6d241e', ink: '#f2e7cf', sub: '#efc9a2', border: '#d9b25a', accent: '#e2b04a' },
  caution: { bg: '#bf9440', bgLow: '#957232', ink: '#1d2123', sub: '#2c2e2c', border: '#24282a', accent: '#1d2123' },
  quay: { bg: '#23343f', bgLow: '#18262f', ink: '#ece5d0', sub: '#b7c2c1', border: '#9c5a44', accent: '#c95b3d' },
  notice: { bg: '#a7b0ac', bgLow: '#868f8c', ink: '#1f2e37', sub: '#3b484e', border: '#27363f', accent: '#8a3d30' },
  hardhat: { bg: '#bb9547', bgLow: '#937333', ink: '#1d2122', sub: '#2b2c29', border: '#25292a', accent: '#1d2122' },
};

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, weight: number, startSize: number, family: string): number {
  let size = startSize;
  for (let i = 0; i < 8; i++) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size = Math.max(12, Math.floor(size * 0.92));
  }
  return size;
}

/** Enkel varningssymbol: triangel med blixt / utropstecken, eller hjälm. */
function paintIcon(ctx: CanvasRenderingContext2D, tone: DressingSignTone, cx: number, cy: number, size: number): void {
  if (tone === 'hardhat') {
    ctx.fillStyle = '#1d2122';
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.16, size * 0.52, size * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.04, size * 0.36, size * 0.34, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - size * 0.05, cy - size * 0.34, size * 0.1, size * 0.22);
    return;
  }
  if (tone === 'quay') {
    ctx.strokeStyle = '#ece5d0';
    ctx.lineWidth = size * 0.09;
    ctx.beginPath();
    ctx.arc(cx, cy - size * 0.2, size * 0.12, 0, Math.PI * 2);
    ctx.moveTo(cx, cy - size * 0.08);
    ctx.lineTo(cx, cy + size * 0.32);
    ctx.moveTo(cx - size * 0.22, cy + size * 0.04);
    ctx.lineTo(cx + size * 0.22, cy + size * 0.04);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + size * 0.02, size * 0.26, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    return;
  }
  if (tone === 'notice') return;
  const tri = size * 0.62;
  ctx.fillStyle = tone === 'danger' ? '#e7b544' : '#1d2123';
  ctx.beginPath();
  ctx.moveTo(cx, cy - tri);
  ctx.lineTo(cx + tri * 1.04, cy + tri * 0.82);
  ctx.lineTo(cx - tri * 1.04, cy + tri * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = tone === 'danger' ? '#1c1e1f' : '#e7d8ad';
  ctx.lineWidth = size * 0.05;
  ctx.stroke();
  const mark = tone === 'danger' ? '#1c1e1f' : '#c1963f';
  ctx.fillStyle = mark;
  ctx.beginPath();
  ctx.moveTo(cx + size * 0.05, cy - tri * 0.5);
  ctx.lineTo(cx - size * 0.12, cy + tri * 0.16);
  ctx.lineTo(cx + size * 0.01, cy + tri * 0.16);
  ctx.lineTo(cx - size * 0.08, cy + tri * 0.66);
  ctx.lineTo(cx + size * 0.16, cy + tri * 0.02);
  ctx.lineTo(cx + size * 0.02, cy + tri * 0.02);
  ctx.closePath();
  ctx.fill();
}

function paintSignCell(ctx: CanvasRenderingContext2D, ox: number, oy: number, sign: DressingSignAnchor, seed: number): void {
  const W = SIGN_CELL_W;
  const H = SIGN_CELL_H;
  const pal = SIGN_PALETTES[sign.tone];
  const rnd = mulberry(seed);

  // Plåtbotten med svag vertikal ton och fukt/mörker nedtill.
  const grad = ctx.createLinearGradient(0, oy, 0, oy + H);
  grad.addColorStop(0, pal.bg);
  grad.addColorStop(0.62, pal.bg);
  grad.addColorStop(1, pal.bgLow);
  ctx.fillStyle = grad;
  ctx.fillRect(ox, oy, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, W, H);
  ctx.clip();

  // Slitage och regnränder i plåten.
  blotches(ctx, rnd, 12, W, H, 'rgba(20,18,16,A)', 0.16, 70);
  blotches(ctx, rnd, 7, W, H, 'rgba(110,62,32,A)', 0.28, 60);
  ctx.fillStyle = 'rgba(18,16,14,0.18)';
  ctx.fillRect(ox, oy + H - 26, W, 26);

  // Kantram + farliga ränder.
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 10;
  ctx.strokeRect(ox + 9, oy + 9, W - 18, H - 18);
  ctx.strokeStyle = 'rgba(10,11,12,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(ox + 17, oy + 17, W - 34, H - 34);
  if (sign.tone === 'danger' || sign.tone === 'caution') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox + 20, oy + 20, W - 40, 22);
    ctx.clip();
    ctx.fillStyle = sign.tone === 'danger' ? '#d9b25a' : '#22262a';
    ctx.fillRect(ox + 20, oy + 20, W - 40, 22);
    ctx.fillStyle = sign.tone === 'danger' ? '#1b1d1f' : '#c7a044';
    for (let x = -30; x < W + 30; x += 36) {
      ctx.beginPath();
      ctx.moveTo(ox + x, oy + 42);
      ctx.lineTo(ox + x + 14, oy + 42);
      ctx.lineTo(ox + x + 34, oy + 20);
      ctx.lineTo(ox + x + 20, oy + 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Symbol till vänster (utom notice) och text till höger.
  const icon = sign.tone !== 'notice';
  if (icon) paintIcon(ctx, sign.tone, ox + 70, oy + 130, 46);
  const textX = ox + (icon ? 126 : 34);
  const maxW = ox + W - 30 - textX;
  const parts = sign.text.split(' · ').map((part) => part.trim());
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.ink;
  if (parts.length >= 2) {
    const first = fitText(ctx, parts[0]!, maxW, 900, 56, DISPLAY);
    ctx.font = `900 ${first}px ${DISPLAY}`;
    ctx.fillText(parts[0]!, textX + maxW / 2, oy + 86);
    const second = fitText(ctx, parts.slice(1).join(' · '), maxW, 800, 38, DISPLAY);
    ctx.font = `800 ${second}px ${DISPLAY}`;
    ctx.fillText(parts.slice(1).join(' · '), textX + maxW / 2, oy + 140);
  } else {
    const size = fitText(ctx, parts[0]!, maxW, 900, 60, DISPLAY);
    ctx.font = `900 ${size}px ${DISPLAY}`;
    ctx.fillText(parts[0]!, textX + maxW / 2, oy + 112);
  }
  const subSize = fitText(ctx, sign.subtext, maxW, 700, 21, MONO);
  ctx.font = `700 ${subSize}px ${MONO}`;
  ctx.fillStyle = pal.sub;
  ctx.fillText(sign.subtext, textX + maxW / 2, oy + 198);

  // Bultar i hörnen, repor, rost och fuktsläpp.
  for (const [bx, by] of [[ox + 30, oy + 30], [ox + W - 30, oy + 30], [ox + 30, oy + H - 30], [ox + W - 30, oy + H - 30]] as const) {
    bolt(ctx, bx, by, 6.5);
  }
  scratches(ctx, rnd, 26, W, H, 'rgba(255,244,220,0.16)', 'rgba(8,9,10,0.26)');
  ctx.save();
  ctx.translate(ox, oy);
  blotches(ctx, rnd, 7, W, H, 'rgba(102,52,25,A)', 0.34, 46);
  ctx.restore();
  speckle(ctx, rnd, 140, W, H, 'rgba(240,228,204,0.2)', 'rgba(14,12,10,0.28)');
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = ctx.createPattern(makeGrainTile(128, 31 + seed), 'repeat') ?? '#ccc';
  ctx.fillRect(ox, oy, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

/** Atlas med alla varningsskyltar (2 kolumner × 3 rader). */
export function paintSignAtlas(signs: readonly DressingSignAnchor[]): HTMLCanvasElement {
  const canvas = makeCanvas(SIGN_ATLAS_COLS * SIGN_CELL_W, SIGN_ATLAS_ROWS * SIGN_CELL_H);
  const ctx = ctx2d(canvas);
  ctx.fillStyle = '#2a2f32';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  signs.forEach((sign, i) => {
    paintSignCell(ctx, (i % SIGN_ATLAS_COLS) * SIGN_CELL_W, Math.floor(i / SIGN_ATLAS_COLS) * SIGN_CELL_H, sign, 410 + i * 17);
  });
  return canvas;
}
