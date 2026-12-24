import type { ArenaTheme } from '../data/types';
import { blotches, ctx2d, makeCanvas, makeGrainTile, mulberry, speckle } from './paint-kit';
import { paintPuddles } from './floor-puddles';

/**
 * Painted concrete floor: slab joints, worn lane markings, hazard bands, crate
 * bays and puddles. The colour canvas covers the whole floor footprint (the
 * walls hide its outer margin); the roughness canvas makes puddles reflect the
 * dusk sky. Canvas north = -Z (top), so markings read naturally when looking
 * north from spawn.
 */

const COL = 2048;
const ROUGH = 1024;
const DISPLAY = '"Bahnschrift","Arial Narrow","Franklin Gothic Medium","Segoe UI",sans-serif';

export interface FloorArt {
  color: HTMLCanvasElement;
  roughness: HTMLCanvasElement;
}

export function paintFloor(theme: ArenaTheme, centerX: number, centerZ: number, width: number, depth: number): FloorArt {
  const c = makeCanvas(COL, COL);
  const ctx = ctx2d(c);
  const px = (x: number): number => ((x - centerX + width / 2) / width) * COL;
  const pz = (z: number): number => ((z - centerZ + depth / 2) / depth) * COL;
  const ppm = COL / width;
  const rnd = mulberry(1234);

  // --- 1. Concrete base -----------------------------------------------------
  ctx.fillStyle = '#b6b0a3';
  ctx.fillRect(0, 0, COL, COL);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * COL;
    const y = rnd() * COL;
    const r = 60 + rnd() * 300;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tint = rnd();
    g.addColorStop(0, tint < 0.34 ? 'rgba(62,54,45,0.16)' : tint < 0.68 ? 'rgba(250,242,224,0.12)' : 'rgba(108,104,94,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(makeGrainTile(256, 41), 'repeat') ?? '#ccc';
  ctx.fillRect(0, 0, COL, COL);
  ctx.globalCompositeOperation = 'source-over';

  // --- 2. Slab joints every 2.4 m ------------------------------------------
  ctx.lineCap = 'butt';
  for (let v = -16.8; v <= 16.81; v += 2.4) {
    for (const horizontal of [true, false]) {
      const a = px(horizontal ? -18.6 : v);
      const b = px(horizontal ? 18.6 : v);
      const fixed = pz(v);
      ctx.strokeStyle = 'rgba(28,26,23,0.46)';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(horizontal ? a : fixed, horizontal ? fixed : a);
      ctx.lineTo(horizontal ? b : fixed, horizontal ? fixed : b);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(248,240,222,0.14)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(horizontal ? a : fixed + 2.4, horizontal ? fixed + 2.4 : a);
      ctx.lineTo(horizontal ? b : fixed + 2.4, horizontal ? fixed + 2.4 : b);
      ctx.stroke();
    }
  }
  // A few jagged cracks from slab joints.
  for (let i = 0; i < 9; i++) {
    const sx = (Math.round(rnd() * 15) - 7) * 2.4 + 1.2;
    const sz = (Math.round(rnd() * 15) - 7) * 2.4 + 1.2 + (rnd() < 0.5 ? 1.2 : 0);
    ctx.strokeStyle = 'rgba(24,22,20,0.34)';
    ctx.lineWidth = 1.4 + rnd();
    ctx.beginPath();
    ctx.moveTo(px(sx), pz(sz));
    let cx = sx;
    let cz = sz;
    for (let k = 0; k < 5; k++) {
      cx += (rnd() - 0.5) * 0.9;
      cz += 0.25 + rnd() * 0.55;
      ctx.lineTo(px(cx), pz(cz));
    }
    ctx.stroke();
  }

  // --- 3. Markings on their own canvas (so they can be worn) ----------------
  const mark = makeCanvas(COL, COL);
  const mc = ctx2d(mark);
  const line = (pts: readonly (readonly [number, number])[], wM: number, color: string, alpha: number, dash?: number[]): void => {
    mc.save();
    mc.strokeStyle = color;
    mc.globalAlpha = alpha;
    mc.lineWidth = wM * ppm;
    mc.lineCap = 'round';
    mc.lineJoin = 'round';
    if (dash) mc.setLineDash(dash.map((d) => d * ppm));
    mc.beginPath();
    pts.forEach(([x, z], i) => (i === 0 ? mc.moveTo(px(x), pz(z)) : mc.lineTo(px(x), pz(z))));
    mc.stroke();
    mc.restore();
  };
  const text = (
    str: string,
    x: number,
    z: number,
    capM: number,
    color: string,
    alpha: number,
    trackingEm: number,
    weight = 800,
    family = DISPLAY,
  ): void => {
    const size = capM * ppm * 1.4;
    mc.save();
    mc.font = `${weight} ${size}px ${family}`;
    mc.fillStyle = color;
    mc.globalAlpha = alpha;
    mc.textBaseline = 'middle';
    const chars = [...str];
    const gap = size * trackingEm;
    const widths = chars.map((ch) => mc.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
    let cx = px(x) - total / 2;
    chars.forEach((ch, i) => {
      mc.fillText(ch, cx, pz(z));
      cx += widths[i] + gap;
    });
    mc.restore();
  };
  const hazard = (x1: number, z1: number, x2: number, z2: number, stripeM: number, alpha = 0.86): void => {
    const ax = px(x1);
    const az = pz(z1);
    const bw = px(x2) - ax;
    const bh = pz(z2) - az;
    mc.save();
    mc.beginPath();
    mc.rect(ax, az, bw, bh);
    mc.clip();
    mc.globalAlpha = alpha;
    mc.fillStyle = '#dd7c30';
    mc.fillRect(ax, az, bw, bh);
    mc.fillStyle = '#25231f';
    const w = stripeM * ppm;
    for (let sx = ax - bh - w; sx < ax + bw + w; sx += w * 2) {
      mc.beginPath();
      mc.moveTo(sx, az + bh);
      mc.lineTo(sx + w, az + bh);
      mc.lineTo(sx + w + bh, az);
      mc.lineTo(sx + bh, az);
      mc.closePath();
      mc.fill();
    }
    mc.restore();
  };
  const warm = `rgb(${(theme.accent >> 16) & 255},${(theme.accent >> 8) & 255},${theme.accent & 255})`;
  const bay = (x1: number, z1: number, x2: number, z2: number, alpha = 0.42): void => {
    const pts: readonly (readonly [number, number])[] = [[x1, z1], [x2, z1], [x2, z2], [x1, z2], [x1, z1]];
    line(pts, 0.1, warm, alpha);
  };
  // Startmarkering kring spawn (0, 13.5).
  const arm = 0.8;
  const bw = 1.95;
  const bz1 = 11.65;
  const bz2 = 15.35;
  for (const [sx, sz, dx, dz] of [[-bw, bz1, 1, 1], [bw, bz1, -1, 1], [-bw, bz2, 1, -1], [bw, bz2, -1, -1]] as const) {
    line([[sx, sz], [sx + dx * arm, sz]], 0.13, '#e9e2cf', 0.8);
    line([[sx, sz], [sx, sz + dz * arm]], 0.13, '#e9e2cf', 0.8);
  }
  text('START · 01', 0, 10.55, 0.56, warm, 0.92, 0.14);
  // Körfält in mot arenan.
  line([[-1.85, 9.8], [-1.85, 2.95]], 0.14, '#e9e2cf', 0.58);
  line([[1.85, 9.8], [1.85, 2.95]], 0.14, '#e9e2cf', 0.58);
  for (const az of [8.55, 6.3]) {
    line([[0, az + 0.55], [0, az - 0.2]], 0.17, warm, 0.78);
    line([[-0.42, az + 0.16], [0, az - 0.2], [0.42, az + 0.16]], 0.17, warm, 0.78);
  }
  // Varningsband och text framför KRAFTCELL 01.
  hazard(-5.8, 2.25, 5.8, 2.9, 0.42, 0.84);
  text('KEEP CLEAR', 0, 3.62, 0.44, warm, 0.9, 0.16);
  // Varningsring runt landmärkets plint (plinten x -7.5..-2.9, z -4.1..0.5).
  hazard(-8.0, -4.6, -2.4, -4.26, 0.32);
  hazard(-8.0, 0.66, -2.4, 1.0, 0.32);
  hazard(-8.0, -4.26, -7.66, 0.66, 0.32);
  hazard(-2.74, -4.26, -2.4, 0.66, 0.32);
  // Kontrollhyttens och förrådens schabloner.
  bay(3.5, -6.3, 8.3, -0.9, 0.5);
  bay(-17.3, -12.7, -13.5, -8.5, 0.42);
  bay(13.5, -12.7, 17.3, -8.5, 0.42);
  // Lådbayar (håller sig runt klustren i kartdatan).
  bay(-13.55, 9.15, -9.7, 13.15);
  bay(9.7, 9.15, 13.55, 13.15);
  bay(-11.6, -8.95, -8.3, -4.9);
  bay(8.95, -8.55, 12.95, -5.25);
  bay(-9.25, -14.15, -6.05, -11.45);
  bay(6.05, -14.15, 9.25, -11.45);
  // Streckade sidofiler.
  line([[-13.7, 8.4], [-13.7, -8.0]], 0.11, warm, 0.4, [0.85, 0.65]);
  line([[13.7, 8.4], [13.7, -8.0]], 0.11, warm, 0.4, [0.85, 0.65]);
  // Norr: MÅL, chevroner, mållinje och varningsband vid grinden.
  text('FINISH', 0, -12.15, 0.72, warm, 0.9, 0.26);
  for (const az of [-13.25, -14.05]) {
    line([[-0.58, az + 0.26], [0, az - 0.22], [0.58, az + 0.26]], 0.18, warm, 0.72);
  }
  line([[-6.3, -14.7], [6.3, -14.7]], 0.16, warm, 0.68);
  line([[-6.3, -14.96], [6.3, -14.96]], 0.07, warm, 0.5);
  hazard(-4.3, -17.36, 4.3, -16.45, 0.44, 0.86);
  // Stor, nött "01" bakom spawn (syns när man vänder sig om).
  text('01', 0, 15.95, 2.5, '#e9e2cf', 0.2, 0.06, 900);

  // --- 4. Wear: chip the paint, then composite ------------------------------
  mc.save();
  mc.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 34; i++) {
    const x = rnd() * COL;
    const y = rnd() * COL;
    const r = 40 + rnd() * 170;
    const g = mc.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${(0.22 + rnd() * 0.34).toFixed(3)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mc.fillStyle = g;
    mc.fillRect(x - r, y - r, r * 2, r * 2);
  }
  mc.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const x = rnd() * COL;
    const y = rnd() * COL;
    const len = 10 + rnd() * 120;
    const ang = (rnd() - 0.5) * 0.8;
    mc.strokeStyle = `rgba(0,0,0,${(0.25 + rnd() * 0.4).toFixed(3)})`;
    mc.lineWidth = 1 + rnd() * 4;
    mc.beginPath();
    mc.moveTo(x, y);
    mc.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    mc.stroke();
  }
  for (let i = 0; i < 2400; i++) {
    mc.fillStyle = `rgba(0,0,0,${(0.2 + rnd() * 0.55).toFixed(3)})`;
    mc.beginPath();
    mc.arc(rnd() * COL, rnd() * COL, 1 + rnd() * 5, 0, Math.PI * 2);
    mc.fill();
  }
  mc.restore();

  ctx.globalAlpha = 0.94;
  ctx.drawImage(mark, 0, 0);
  ctx.globalAlpha = 1;

  // --- 5. Grime, skid marks, puddles on the colour canvas -------------------
  blotches(ctx, rnd, 26, COL, COL, 'rgba(38,34,30,A)', 0.2, 230);
  blotches(ctx, rnd, 14, COL, COL, 'rgba(22,25,30,A)', 0.22, 190);
  // Fuktiga, kyliga partier även på reservgolvet (regn efter skymningen).
  blotches(ctx, rnd, 12, COL, COL, 'rgba(24,34,42,A)', 0.2, 210);
  for (let i = 0; i < 4; i++) {
    const sx = 3 + rnd() * 7;
    const sz = 4 + rnd() * 5;
    ctx.strokeStyle = 'rgba(20,19,18,0.13)';
    ctx.lineWidth = (0.24 + rnd() * 0.16) * ppm;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px(sx), pz(sz));
    ctx.quadraticCurveTo(px(sx + 2.2), pz(sz + 1.2), px(sx + 4.4 + rnd()), pz(sz + 0.5));
    ctx.stroke();
  }
  paintPuddles(ctx, px, pz, ppm, theme, rnd, false);
  speckle(ctx, rnd, 1900, COL, COL, 'rgba(255,244,224,0.2)', 'rgba(24,20,16,0.28)');

  // --- 6. Roughness map (glossy puddles, matte concrete) --------------------
  const rc = makeCanvas(ROUGH, ROUGH);
  const rx = (x: number): number => ((x - centerX + width / 2) / width) * ROUGH;
  const rz = (z: number): number => ((z - centerZ + depth / 2) / depth) * ROUGH;
  const rctx = ctx2d(rc);
  // Fuktigare mark: torra partier är matta men inte kritvita, pölar mycket blanka.
  rctx.fillStyle = 'rgb(178,178,178)';
  rctx.fillRect(0, 0, ROUGH, ROUGH);
  for (let v = -16.8; v <= 16.81; v += 2.4) {
    rctx.strokeStyle = 'rgba(226,226,226,0.9)';
    rctx.lineWidth = 3;
    rctx.beginPath();
    rctx.moveTo(rx(-18.6), rz(v));
    rctx.lineTo(rx(18.6), rz(v));
    rctx.moveTo(rx(v), rz(-18.6));
    rctx.lineTo(rx(v), rz(18.6));
    rctx.stroke();
  }
  paintPuddles(rctx, rx, rz, ROUGH / width, theme, mulberry(77), true, 172);
  rctx.globalCompositeOperation = 'multiply';
  rctx.globalAlpha = 0.55;
  rctx.fillStyle = rctx.createPattern(makeGrainTile(128, 53), 'repeat') ?? '#ccc';
  rctx.fillRect(0, 0, ROUGH, ROUGH);
  rctx.globalAlpha = 1;
  rctx.globalCompositeOperation = 'source-over';

  return { color: c, roughness: rc };
}
