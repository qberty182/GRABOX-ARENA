import type { ArenaTheme } from '../data/types';
import type { FloorArt } from './floor-art';
import { paintPuddles } from './floor-puddles';
import { paintHarborExtras } from './harbor-floor-extras';
import { blotches, ctx2d, makeCanvas, makeGrainTile, mulberry, speckle } from './paint-kit';
import { paintWetFloorColor, paintWetFloorRoughness } from './wet-floor';

/**
 * Målad mark för HAMNFRONT 01 — mulen nordisk hamn, regnvåt.
 *
 * Kall, mörk asfalt runt kvarteren, våt stenplaza, mörkt trä på kajbrädan och
 * blekta, slitna målningar (HARBORFRONT 01, NORTH QUAY, kompassros, zebra).
 * Texturen täcker hela 100 × 100 m-golvet; norr = -Z ligger högst upp.
 * De våta lagren (fuktzoner, stråk, pölar) kommer från wet-floor.ts; pölarnas
 * låga roughness gör att de speglar den mulna himlen via golvets normal- och
 * env-karta (se material-texture-upgrade.ts).
 */
const COL = 2048;
const ROUGH = 1024;
const DISPLAY = '"Bahnschrift","Arial Narrow","Franklin Gothic Medium","Segoe UI",sans-serif';

/** Blekta, nedkylda målarpigment (inte lysande originalfärger). */
const CREAM = '#d9d6ca';
const AMBER = '#d7995c';
const YELLOW = '#b3a06b';

export function paintHarborFloor(theme: ArenaTheme, centerX: number, centerZ: number, width: number, depth: number): FloorArt {
  const c = makeCanvas(COL, COL);
  const ctx = ctx2d(c);
  const px = (x: number): number => ((x - centerX + width / 2) / width) * COL;
  const pz = (z: number): number => ((z - centerZ + depth / 2) / depth) * COL;
  const ppm = COL / width;
  const rnd = mulberry(771);

  // --- 1. Kall, regnvåt asfalt/stenbas ---------------------------------------
  ctx.fillStyle = '#4b5258';
  ctx.fillRect(0, 0, COL, COL);
  for (let i = 0; i < 110; i++) {
    const x = rnd() * COL;
    const y = rnd() * COL;
    const r = 60 + rnd() * 330;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const t = rnd();
    // Blöta, mörka fläckar; slitna ljusare stenpartier; kalla blågrå skiftningar.
    const tone = t < 0.38 ? 'rgba(24,32,39,0.26)' : t < 0.66 ? 'rgba(154,162,166,0.13)' : t < 0.86 ? 'rgba(74,88,98,0.2)' : 'rgba(38,50,60,0.24)';
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(makeGrainTile(256, 43), 'repeat') ?? '#ccc';
  ctx.fillRect(0, 0, COL, COL);
  ctx.globalCompositeOperation = 'source-over';

  // --- 2. Ringväg och kajbräda -------------------------------------------------
  const road = (x0: number, z0: number, x1: number, z1: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.fillRect(px(x0), pz(z0), px(x1) - px(x0), pz(z1) - pz(z0));
  };
  // Kall, mörk asfalt runt kvarteren (mellan byggnaderna och yttermurarna).
  road(-48, 39.4, 48, 47.2, '#3c444b');
  road(-48, -47.6, 48, -39.6, '#3a424a');
  road(-47.4, -39.6, -39.4, 39.4, '#424a50');
  road(39.4, -39.6, 47.4, 39.4, '#40484f');
  // Band av slitet, ljusare asfaltslitage mitt på vägarna.
  ctx.fillStyle = 'rgba(126,138,146,0.1)';
  ctx.fillRect(px(-46), pz(42.4), px(46) - px(-46), 1.4 * ppm);
  ctx.fillRect(px(-46), pz(-42.4), px(46) - px(-46), 1.2 * ppm);
  // Kajbräda längst norrut: mörkt, regnvått trä.
  road(-48, -48, 48, -44.0, '#57544d');
  for (let x = -48; x <= 48; x += 1.8) {
    ctx.strokeStyle = 'rgba(14,17,20,0.62)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(px(x), pz(-48));
    ctx.lineTo(px(x), pz(-44.0));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(176,182,178,0.13)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px(x) + 2, pz(-48));
    ctx.lineTo(px(x) + 2, pz(-44.0));
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const x = -46 + rnd() * 92;
    const g = ctx.createLinearGradient(0, pz(-47.5), 0, pz(-44.2));
    g.addColorStop(0, 'rgba(20,28,34,0.34)');
    g.addColorStop(1, 'rgba(20,28,34,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px(x), pz(-47.5), (0.4 + rnd() * 1.2) * ppm, 3.3 * ppm);
  }

  // --- 3. Central plaza: kall, våt sten ---------------------------------------
  const plazaR = 20.5;
  const pg = ctx.createRadialGradient(px(0), pz(0), ppm * 2, px(0), pz(0), plazaR * ppm);
  pg.addColorStop(0, 'rgba(140,148,152,0.8)');
  pg.addColorStop(0.62, 'rgba(116,126,132,0.58)');
  pg.addColorStop(1, 'rgba(86,96,104,0)');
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
    ctx.strokeStyle = a % 2 === 0 ? 'rgba(28,36,42,0.26)' : 'rgba(204,210,210,0.12)';
    ctx.lineWidth = a % 2 === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(px(0), pz(0));
    ctx.lineTo(px(Math.cos(ang) * plazaR), pz(Math.sin(ang) * plazaR));
    ctx.stroke();
  }
  for (const r of [6.2, 10.8, 15.4, 20.5]) {
    ctx.strokeStyle = r === 20.5 ? 'rgba(22,30,36,0.56)' : 'rgba(26,34,40,0.32)';
    ctx.lineWidth = r === 20.5 ? 7 : 3;
    ctx.beginPath();
    ctx.arc(px(0), pz(0), r * ppm, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Fontänens vattenring: mörkt, kallt regnvatten.
  const fg = ctx.createRadialGradient(px(0), pz(0), ppm * 2.5, px(0), pz(0), ppm * 7.5);
  fg.addColorStop(0, 'rgba(42,62,72,0.52)');
  fg.addColorStop(0.72, 'rgba(54,76,88,0.36)');
  fg.addColorStop(1, 'rgba(64,86,96,0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(px(0), pz(0), ppm * 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- 4. Planterings- och gräsytor (kalla, fuktiga) --------------------------
  const beds: ReadonlyArray<readonly [number, number, number, number]> = [
    [-8.2, 15.1, -5.4, 16.1], [5.4, 15.1, 8.2, 16.1],
    [-16.4, 5.5, -13.6, 6.5], [13.6, 5.5, 16.4, 6.5],
    [-15.2, -17.1, -12.4, -16.1], [12.4, -17.1, 15.2, -16.1],
  ];
  for (const [x0, z0, x1, z1] of beds) {
    ctx.fillStyle = 'rgba(62,82,58,0.86)';
    ctx.fillRect(px(x0 - 0.2), pz(z0 - 0.2), (x1 - x0 + 0.4) * ppm, (z1 - z0 + 0.4) * ppm);
    ctx.fillStyle = 'rgba(24,36,28,0.58)';
    ctx.fillRect(px(x0 - 0.2), pz(z0 - 0.2), (x1 - x0 + 0.4) * ppm, 0.28 * ppm);
  }

  // --- 5. Bleka, slitna målningar (egen canvas, slits hårt) --------------------
  const mark = makeCanvas(COL, COL);
  const mc = ctx2d(mark);
  const text = (str: string, x: number, z: number, capM: number, color: string, alpha: number, tracking = 0.16): void => {
    const size = capM * ppm * 1.4;
    mc.save();
    mc.font = `900 ${size}px ${DISPLAY}`;
    mc.textBaseline = 'middle';
    const chars = [...str];
    const gap = size * tracking;
    const widths = chars.map((ch) => mc.measureText(ch).width);
    let cx = px(x) - (widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2;
    // Mörk, kall skugga under färgen så att blek text läses mot våt asfalt.
    mc.fillStyle = 'rgba(10,16,20,0.6)';
    mc.globalAlpha = alpha * 0.7;
    chars.forEach((ch, i) => {
      mc.fillText(ch, cx + size * 0.025, pz(z) + size * 0.035);
      cx += widths[i]! + gap;
    });
    mc.fillStyle = color;
    mc.globalAlpha = alpha;
    cx = px(x) - (widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2;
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
  // Gångstråk: södra porten → kompassrosen → fontänen → norra kajen. Blekta.
  line([[-1.7, 37.6], [-1.7, 19.4]], 0.12, CREAM, 0.42, [1.4, 1.0]);
  line([[1.7, 37.6], [1.7, 19.4]], 0.12, CREAM, 0.42, [1.4, 1.0]);
  for (const z of [32, 28, 24]) {
    line([[0, z + 0.6], [0, z - 0.2]], 0.16, AMBER, 0.58);
    line([[-0.42, z + 0.2], [0, z - 0.2], [0.42, z + 0.2]], 0.16, AMBER, 0.58);
  }
  // De stora läses fortfarande tydligt; mindre texter är mer blekta.
  text('HARBORFRONT 01', 0, 21.6, 1.0, CREAM, 0.84, 0.18);
  text('SOUTH PLAZA', 14.8, 40.35, 0.58, AMBER, 0.58, 0.24);
  // Övergångsställe framför södra porten.
  for (let i = -4; i <= 4; i++) {
    mc.fillStyle = 'rgba(216,213,201,0.68)';
    mc.fillRect(px(i * 0.72 - 0.22), pz(36.1), 0.44 * ppm, 2.0 * ppm);
  }
  // Blekta gula kantlinjer på ringvägen.
  line([[-46, 40.2], [46, 40.2]], 0.12, YELLOW, 0.5, [1.6, 1.3]);
  line([[-46, 46.4], [46, 46.4]], 0.12, YELLOW, 0.48, [1.6, 1.3]);
  // Kajkantens gula linje är nu en blekt, hel linje i harbor-floor-markings
  // (QUAY_EDGE_LINE) tillsammans med det slitna varningsbandet.
  line([[-40.4, -39.4], [-40.4, 39.2]], 0.12, YELLOW, 0.4, [1.6, 1.3]);
  line([[40.4, -39.4], [40.4, 39.2]], 0.12, YELLOW, 0.4, [1.6, 1.3]);
  // Kompassros i mitten, ovanpå stenringen.
  for (let a = 0; a < 4; a++) {
    const ang = (a / 4) * Math.PI * 2;
    line([[Math.cos(ang) * 9.5, Math.sin(ang) * 9.5], [Math.cos(ang) * 13.6, Math.sin(ang) * 13.6]], 0.2, AMBER, 0.46);
  }
  // Kajtext och pilar mot vattnet.
  text('NORTH QUAY', 0, -42.2, 0.9, CREAM, 0.86, 0.26);
  for (const x of [-12, 12]) {
    for (const z of [-44.2, -45.2]) {
      line([[x - 0.6, z + 0.3], [x, z - 0.25], [x + 0.6, z + 0.3]], 0.18, AMBER, 0.52);
    }
  }
  text('WEST STREET', -43.4, 4, 0.58, CREAM, 0.44, 0.1);
  text('EAST STREET', 43.4, 4, 0.58, CREAM, 0.44, 0.1);

  // --- 6. Gatudetaljer: zebra, parkering, brunnar, uteservering, löv, skräp ---
  paintHarborExtras(mc, px, pz, ppm, rnd);

  // --- 7. Slitage: skrapa och flisa målningen hårt ----------------------------
  mc.save();
  mc.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 64; i++) {
    const x = rnd() * COL;
    const y = rnd() * COL;
    const r = 36 + rnd() * 190;
    const g = mc.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${(0.2 + rnd() * 0.4).toFixed(3)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mc.fillStyle = g;
    mc.fillRect(x - r, y - r, r * 2, r * 2);
  }
  mc.lineCap = 'round';
  for (let i = 0; i < 230; i++) {
    const x = rnd() * COL;
    const y = rnd() * COL;
    const len = 8 + rnd() * 150;
    const ang = (rnd() - 0.5) * 0.9;
    mc.strokeStyle = `rgba(0,0,0,${(0.22 + rnd() * 0.42).toFixed(3)})`;
    mc.lineWidth = 1 + rnd() * 4;
    mc.beginPath();
    mc.moveTo(x, y);
    mc.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    mc.stroke();
  }
  for (let i = 0; i < 4200; i++) {
    mc.fillStyle = `rgba(0,0,0,${(0.2 + rnd() * 0.55).toFixed(3)})`;
    mc.beginPath();
    mc.arc(rnd() * COL, rnd() * COL, 1 + rnd() * 5.5, 0, Math.PI * 2);
    mc.fill();
  }
  mc.restore();

  ctx.globalAlpha = 0.86;
  ctx.drawImage(mark, 0, 0);
  ctx.globalAlpha = 1;

  // --- 8. Patina: fogar, sprickor, sot, mossa och en kall grå hinna -------------
  ctx.strokeStyle = 'rgba(18,26,32,0.3)';
  ctx.lineWidth = 2.2;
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
  for (let i = 0; i < 12; i++) {
    let x = (rnd() * 2 - 1) * 42;
    let z = (rnd() * 2 - 1) * 42;
    ctx.strokeStyle = 'rgba(12,18,22,0.42)';
    ctx.lineWidth = 1.3 + rnd() * 1.4;
    ctx.beginPath();
    ctx.moveTo(px(x), pz(z));
    for (let k = 0; k < 6; k++) {
      x += (rnd() - 0.5) * 1.6;
      z += (rnd() - 0.25) * 1.1;
      ctx.lineTo(px(x), pz(z));
    }
    ctx.stroke();
  }
  blotches(ctx, rnd, 28, COL, COL, 'rgba(16,24,30,A)', 0.24, 240);
  blotches(ctx, rnd, 14, COL, COL, 'rgba(62,78,86,A)', 0.16, 180);
  blotches(ctx, rnd, 10, COL, COL, 'rgba(42,60,40,A)', 0.18, 100);
  // Kall, fuktig gråhinna som binder ihop målning och asfalt.
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.36;
  ctx.fillStyle = ctx.createPattern(makeGrainTile(256, 47), 'repeat') ?? '#ccc';
  ctx.fillRect(0, 0, COL, COL);
  ctx.restore();
  speckle(ctx, rnd, 2600, COL, COL, 'rgba(204,214,220,0.16)', 'rgba(8,12,16,0.3)');

  // --- 9. Vått: fuktzoner, stråk, himmelsreflexer och pölar -------------------
  paintWetFloorColor(ctx, px, pz, ppm, rnd);
  paintPuddles(ctx, px, pz, ppm, theme, rnd, false);
  speckle(ctx, rnd, 900, COL, COL, 'rgba(180,196,208,0.18)', 'rgba(8,12,16,0.2)');

  // --- 10. Roughness: torr asfalt matt, stråk och pölar blanka -----------------
  const rc = makeCanvas(ROUGH, ROUGH);
  const rctx = ctx2d(rc);
  const rx = (x: number): number => ((x - centerX + width / 2) / width) * ROUGH;
  const rz = (z: number): number => ((z - centerZ + depth / 2) / depth) * ROUGH;
  paintWetFloorRoughness(rctx, rx, rz, ROUGH / width, ROUGH, theme);

  return { color: c, roughness: rc };
}
