import type { ArenaTheme } from '../data/types';
import type { FloorArt } from './floor-art';
import { paintHarborExtras } from './harbor-floor-extras';
import { blotches, ctx2d, makeCanvas, makeGrainTile, mulberry, speckle } from './paint-kit';

/**
 * Målad mark för HAMNFRONT 01: varm stenplaza, asfalterad ringväg, kajbräda
 * längst norrut, planteringsytor, målade gångstråk och en tydlig fontänring.
 * Texturen täcker hela 100 × 100 m-golvet; norr = -Z ligger högst upp.
 */
const COL = 2048;
const ROUGH = 1024;
const DISPLAY = '"Bahnschrift","Arial Narrow","Franklin Gothic Medium","Segoe UI",sans-serif';

export function paintHarborFloor(theme: ArenaTheme, centerX: number, centerZ: number, width: number, depth: number): FloorArt {
  const c = makeCanvas(COL, COL);
  const ctx = ctx2d(c);
  const px = (x: number): number => ((x - centerX + width / 2) / width) * COL;
  const pz = (z: number): number => ((z - centerZ + depth / 2) / depth) * COL;
  const ppm = COL / width;
  const rnd = mulberry(771);

  // --- Varm asfalt/stenbas ---------------------------------------------------
  ctx.fillStyle = '#a99d8a';
  ctx.fillRect(0, 0, COL, COL);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * COL;
    const y = rnd() * COL;
    const r = 50 + rnd() * 260;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const t = rnd();
    g.addColorStop(0, t < 0.34 ? 'rgba(70,60,48,0.16)' : t < 0.68 ? 'rgba(250,238,214,0.14)' : 'rgba(118,112,100,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(makeGrainTile(256, 43), 'repeat') ?? '#ccc';
  ctx.fillRect(0, 0, COL, COL);
  ctx.globalCompositeOperation = 'source-over';

  // --- Ringväg och kajbräda ---------------------------------------------------
  const road = (x0: number, z0: number, x1: number, z1: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.fillRect(px(x0), pz(z0), px(x1) - px(x0), pz(z1) - pz(z0));
  };
  // Asfalterade gator runt kvarteren (mellan byggnaderna och yttermurarna).
  // Mörkare, svalare asfalt ger tydlig kontrast mot den varma stenplazan.
  road(-48, 39.4, 48, 47.2, '#63625f');
  road(-48, -47.6, 48, -39.6, '#5e5f5c');
  road(-47.4, -39.6, -39.4, 39.4, '#67655f');
  road(39.4, -39.6, 47.4, 39.4, '#65635e');
  // Kajbräda längst norrut.
  road(-48, -48, 48, -44.0, '#977a58');
  for (let x = -48; x <= 48; x += 1.8) {
    ctx.strokeStyle = 'rgba(48,34,22,0.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(px(x), pz(-48));
    ctx.lineTo(px(x), pz(-44.0));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,214,0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px(x) + 2, pz(-48));
    ctx.lineTo(px(x) + 2, pz(-44.0));
    ctx.stroke();
  }

  // --- Central plaza ----------------------------------------------------------
  const plazaR = 20.5;
  const pg = ctx.createRadialGradient(px(0), pz(0), ppm * 2, px(0), pz(0), plazaR * ppm);
  pg.addColorStop(0, 'rgba(238,220,188,0.86)');
  pg.addColorStop(0.62, 'rgba(222,205,176,0.62)');
  pg.addColorStop(1, 'rgba(196,178,150,0)');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(px(0), pz(0), plazaR * ppm, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(px(0), pz(0), plazaR * ppm, 0, Math.PI * 2);
  ctx.clip();
  // Radiella stenradier från torget.
  for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2;
    ctx.strokeStyle = a % 2 === 0 ? 'rgba(74,62,46,0.2)' : 'rgba(250,240,220,0.16)';
    ctx.lineWidth = a % 2 === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(px(0), pz(0));
    ctx.lineTo(px(Math.cos(ang) * plazaR), pz(Math.sin(ang) * plazaR));
    ctx.stroke();
  }
  for (const r of [6.2, 10.8, 15.4, 20.5]) {
    ctx.strokeStyle = r === 20.5 ? 'rgba(74,60,42,0.5)' : 'rgba(74,60,42,0.28)';
    ctx.lineWidth = r === 20.5 ? 7 : 3;
    ctx.beginPath();
    ctx.arc(px(0), pz(0), r * ppm, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Fontänens vattenring.
  const fg = ctx.createRadialGradient(px(0), pz(0), ppm * 2.5, px(0), pz(0), ppm * 7.5);
  fg.addColorStop(0, 'rgba(74,114,134,0.34)');
  fg.addColorStop(0.72, 'rgba(114,152,164,0.27)');
  fg.addColorStop(1, 'rgba(130,160,166,0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(px(0), pz(0), ppm * 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- Planterings- och gräsytor (målade under planteringarna) ---------------
  const beds: ReadonlyArray<readonly [number, number, number, number]> = [
    [-8.2, 15.1, -5.4, 16.1], [5.4, 15.1, 8.2, 16.1],
    [-16.4, 5.5, -13.6, 6.5], [13.6, 5.5, 16.4, 6.5],
    [-15.2, -17.1, -12.4, -16.1], [12.4, -17.1, 15.2, -16.1],
  ];
  for (const [x0, z0, x1, z1] of beds) {
    ctx.fillStyle = 'rgba(94,116,72,0.55)';
    ctx.fillRect(px(x0 - 0.2), pz(z0 - 0.2), (x1 - x0 + 0.4) * ppm, (z1 - z0 + 0.4) * ppm);
  }

  // --- Målade markeringar (egen canvas, slitna) -------------------------------
  const mark = makeCanvas(COL, COL);
  const mc = ctx2d(mark);
  const text = (str: string, x: number, z: number, capM: number, color: string, alpha: number, tracking = 0.16): void => {
    const size = capM * ppm * 1.4;
    mc.save();
    mc.font = `900 ${size}px ${DISPLAY}`;
    mc.fillStyle = color;
    mc.globalAlpha = alpha;
    mc.textBaseline = 'middle';
    const chars = [...str];
    const gap = size * tracking;
    const widths = chars.map((ch) => mc.measureText(ch).width);
    let cx = px(x) - (widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2;
    chars.forEach((ch, i) => {
      mc.fillText(ch, cx, pz(z));
      cx += widths[i]! + gap;
    });
    mc.restore();
  };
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
  const warm = `#${theme.accent.toString(16).padStart(6, '0')}`;
  const cream = '#f2ead7';
  // Gångstråk: södra torget → porten → norra kajen.
  line([[-1.7, 36], [-1.7, 19.4]], 0.12, cream, 0.58, [1.4, 1.0]);
  line([[1.7, 36], [1.7, 19.4]], 0.12, cream, 0.58, [1.4, 1.0]);
  for (const z of [32, 28, 24]) {
    line([[0, z + 0.6], [0, z - 0.2]], 0.16, warm, 0.78);
    line([[-0.42, z + 0.2], [0, z - 0.2], [0.42, z + 0.2]], 0.16, warm, 0.78);
  }
  text('HARBORFRONT 01', 0, 21.6, 1.0, cream, 0.72, 0.18);
  text('SOUTH PLAZA', 14.8, 40.35, 0.58, warm, 0.84, 0.24);
  // Övergångsställe framför södra porten.
  for (let i = -4; i <= 4; i++) {
    mc.fillStyle = 'rgba(242,234,215,0.72)';
    mc.fillRect(px(i * 0.72 - 0.22), pz(36.1), 0.44 * ppm, 2.0 * ppm);
  }
  // Gula kantlinjer på ringvägen.
  line([[-46, 40.2], [46, 40.2]], 0.12, '#e9c15c', 0.6, [1.6, 1.3]);
  line([[-46, 46.4], [46, 46.4]], 0.12, '#e9c15c', 0.6, [1.6, 1.3]);
  line([[-46.4, -46.8], [46.4, -46.8]], 0.14, '#e9c15c', 0.62, [1.6, 1.3]);
  line([[-40.4, -39.4], [-40.4, 39.2]], 0.12, '#e9c15c', 0.5, [1.6, 1.3]);
  line([[40.4, -39.4], [40.4, 39.2]], 0.12, '#e9c15c', 0.5, [1.6, 1.3]);
  // Kompassros i mitten, ovanpå stenringen.
  for (let a = 0; a < 4; a++) {
    const ang = (a / 4) * Math.PI * 2;
    line([[Math.cos(ang) * 9.5, Math.sin(ang) * 9.5], [Math.cos(ang) * 13.6, Math.sin(ang) * 13.6]], 0.2, warm, 0.62);
  }
  // Kajtext och pilar mot vattnet.
  text('NORTH QUAY', 0, -42.2, 0.9, cream, 0.68, 0.26);
  for (const x of [-12, 12]) {
    for (const z of [-44.5, -46.1]) {
      line([[x - 0.6, z + 0.3], [x, z - 0.25], [x + 0.6, z + 0.3]], 0.18, warm, 0.7);
    }
  }
  text('WEST STREET', -43.4, 4, 0.58, cream, 0.52, 0.1);
  text('EAST STREET', 43.4, 4, 0.58, cream, 0.52, 0.1);

  // --- Ny gatudetalj: zebra, parkering, brunnar, uteservering, löv, skräp ---
  paintHarborExtras(mc, px, pz, ppm, rnd);

  // Slitage: skrapa målningen.
  mc.save();
  mc.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 38; i++) {
    const x = rnd() * COL;
    const y = rnd() * COL;
    const r = 40 + rnd() * 160;
    const g = mc.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${(0.16 + rnd() * 0.32).toFixed(3)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mc.fillStyle = g;
    mc.fillRect(x - r, y - r, r * 2, r * 2);
  }
  mc.restore();
  ctx.globalAlpha = 0.9;
  ctx.drawImage(mark, 0, 0);
  ctx.globalAlpha = 1;

  // --- Beläggning: fogar, skarvar, blad och grus -----------------------------
  ctx.strokeStyle = 'rgba(56,48,38,0.22)';
  ctx.lineWidth = 2.4;
  for (let x = -48; x <= 48; x += 4) {
    ctx.beginPath();
    ctx.moveTo(px(x), pz(-48));
    ctx.lineTo(px(x), pz(48));
    ctx.stroke();
  }
  for (let z = -48; z <= 48; z += 4) {
    ctx.beginPath();
    ctx.moveTo(px(-48), pz(z));
    ctx.lineTo(px(48), pz(z));
    ctx.stroke();
  }
  blotches(ctx, rnd, 22, COL, COL, 'rgba(52,44,34,A)', 0.16, 200);
  blotches(ctx, rnd, 10, COL, COL, 'rgba(32,58,24,A)', 0.18, 90);
  speckle(ctx, rnd, 2200, COL, COL, 'rgba(255,244,222,0.2)', 'rgba(32,26,20,0.26)');

  // --- Roughness: torr sten, våtare partier runt fontänen ---------------------
  const rc = makeCanvas(ROUGH, ROUGH);
  const rctx = ctx2d(rc);
  rctx.fillStyle = 'rgb(206,206,206)';
  rctx.fillRect(0, 0, ROUGH, ROUGH);
  const rx = (x: number): number => ((x - centerX + width / 2) / width) * ROUGH;
  const rz = (z: number): number => ((z - centerZ + depth / 2) / depth) * ROUGH;
  for (let i = 0; i < 22; i++) {
    const x = rx((rnd() * 2 - 1) * 26);
    const z = rz((rnd() * 2 - 1) * 26);
    const r = (0.6 + rnd() * 2.6) * (ROUGH / width);
    const g = rctx.createRadialGradient(x, z, 0, x, z, r);
    g.addColorStop(0, 'rgba(64,64,64,0.8)');
    g.addColorStop(1, 'rgba(64,64,64,0)');
    rctx.fillStyle = g;
    rctx.fillRect(x - r, z - r, r * 2, r * 2);
  }
  // Våt ring kring fontänen.
  const wet = rctx.createRadialGradient(rx(0), rz(0), rctx.canvas.width * 0.008, rx(0), rz(0), rx(8.5) - rx(0));
  wet.addColorStop(0, 'rgba(46,46,46,0.8)');
  wet.addColorStop(1, 'rgba(46,46,46,0)');
  rctx.fillStyle = wet;
  rctx.beginPath();
  rctx.arc(rx(0), rz(0), rx(8.5) - rx(0), 0, Math.PI * 2);
  rctx.fill();
  rctx.globalCompositeOperation = 'multiply';
  rctx.globalAlpha = 0.5;
  rctx.fillStyle = rctx.createPattern(makeGrainTile(128, 59), 'repeat') ?? '#ccc';
  rctx.fillRect(0, 0, ROUGH, ROUGH);
  rctx.globalAlpha = 1;
  rctx.globalCompositeOperation = 'source-over';
  return { color: c, roughness: rc };
}
