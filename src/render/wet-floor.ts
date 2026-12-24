import type { ArenaTheme } from '../data/types';
import { paintPuddles } from './floor-puddles';
import { makeGrainTile, mulberry, type Ctx } from './paint-kit';
import { paintWetRoughness } from './wet-materials';

/**
 * GRÅBOX — regnvåt mark för HAMNFRONT 01 (övercast).
 *
 * Den här modulen ritar de våta lagren ovanpå den målade asfalten/stenen:
 *  - mörka, fuktiga zoner längs yttermurarna och runt byggnadsfötterna,
 *  - våta stråk där regnvattnet rinner (söderporten → kompassrosen → fontänen
 *    → norra kajen samt längs rännstenarna),
 *  - en kall, fuktig slöja och stora regnfläckar i färgkartan,
 *  - en roughnesskarta där torr asfalt ligger matt (slutligt ≈0,90), våta
 *    zoner/stråk är blanka (≈0,22–0,38) och pölar spegelblanka (≈0,03–0,08).
 *
 * Byggnadsfötternas rektanglar matchar kajhotellet, varvsverkstaden,
 * strandpaviljongen och lotsutkiken i kartdatan (ungefärliga ytterkanter).
 * Allt är deterministiskt via mulberry.
 */

/**
 * Kalibrerad roughness-kontrast för hamngolvet (0–1, lägre = blankare).
 * Målet efter korn- och asfaltmultiplikatorn: torr asfalt 0.86–0.95, våta
 * zoner/stråk 0.22–0.38 och pölarnas mitt 0.03–0.08. Den gamla basen (torr
 * 0.78, korn 0.5, asfalt 0.82) gjorde hela golvet halvblankt och plattade ut
 * skillnaden mellan mattorr asfalt och spegelblanka pölar.
 */
export const FLOOR_ROUGHNESS_TUNING = {
  /** Målad torr asfalt före korn- och asfaltmultiplikatorn. */
  dryPainted: 0.95,
  /** Målad våt bas i den tilebara kartan. */
  wetPainted: 0.36,
  coverage: 0.46,
  streak: 0.08,
  /** Kornmultiplikatorns alfa och medelvärde (makeGrainTile ≈ 0.84). */
  grainAlpha: 0.22,
  grainMean: 0.84,
  /** Asfaltstexturens multiplikations-alfa i material-texture-upgrade.ts. */
  asphaltAlpha: 0.3,
  asphaltMean: 0.95,
  /** Förväntade slutvärden i den sammansatta roughness-kartan. */
  dryRange: [0.86, 0.95],
  wetRange: [0.22, 0.38],
  puddleRange: [0.03, 0.08],
} as const;

/** Uppskattad slutlig golv-roughness efter korn- och asfaltmultiplikatorerna. */
export function finalFloorRoughness(painted: number): number {
  const t = FLOOR_ROUGHNESS_TUNING;
  return painted * (1 - t.grainAlpha + t.grainAlpha * t.grainMean) * (1 - t.asphaltAlpha + t.asphaltAlpha * t.asphaltMean);
}

/**
 * Mörka fuktzoner längs murar och byggnadsfötter i färgkartan. v2: kallare,
 * starkare och med en extra tät kontaktzon (≈0.85–1.0 m) närmast väggen.
 */
export const FLOOR_SPLASH_TUNING = {
  dampRgb: [12, 19, 26] as const,
  wetRgb: [17, 25, 32] as const,
  wall: [
    { alpha: 0.52, reach: 5.6 },
    { alpha: 0.34, reach: 2.8 },
    { alpha: 0.5, reach: 1.0 },
  ],
  building: [
    { alpha: 0.48, spread: 3.9 },
    { alpha: 0.36, spread: 1.7 },
    { alpha: 0.5, spread: 0.85 },
  ],
} as const;

type Pt = readonly [number, number];
type RGB = readonly [number, number, number];

const BUILDINGS: readonly (readonly [number, number, number, number])[] = [
  [-39.4, -38.4, -19.6, -22.6], // Kajhotellet
  [19.6, -39.4, 41.4, -21.6], // Varvsverkstaden
  [-38.4, 22.6, -21.6, 37.4], // Strandpaviljongen
  [23.6, 23.6, 38.4, 38.4], // Lotsutkiken
];

const rgba = (rgb: RGB, a: number): string => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a.toFixed(3)})`;

interface Trail {
  pts: readonly Pt[];
  /** Halv bredd i meter. */
  w: number;
  alpha: number;
}

/** Våta stråk i meter (x, z). Följer gångstråk, rännstenar och byggnadsfronter. */
const TRAILS: readonly Trail[] = [
  { pts: [[0.2, 38.8], [0.6, 36.8], [0.2, 34.9], [-0.3, 33.6]], w: 1.25, alpha: 0.2 },
  { pts: [[0.3, 29.6], [0.2, 27.4], [-0.4, 25.0], [0.3, 22.6], [0.2, 20.4], [0.4, 18.0], [0.2, 15.4], [0.1, 13.2]], w: 1.05, alpha: 0.17 },
  { pts: [[5.6, 3.0], [3.6, 5.4], [0.6, 6.8], [-2.6, 6.2], [-5.0, 4.2], [-6.2, 1.4], [-5.6, -1.8], [-3.4, -4.6], [-0.4, -6.2], [3.0, -5.8], [5.6, -3.8], [6.4, -0.6], [5.8, 2.0]], w: 0.95, alpha: 0.16 },
  { pts: [[0.4, -3.4], [0.2, -6.4], [-0.3, -9.2], [0.3, -12.2], [0.1, -15.4], [-0.4, -18.2], [-0.2, -21.0], [-0.3, -24.0], [0.2, -27.6], [0.3, -31.0], [0.0, -34.0], [0.2, -37.2], [0.1, -40.4]], w: 1.15, alpha: 0.18 },
  { pts: [[-40.0, 45.8], [-32.0, 45.4], [-24.0, 45.9], [-16.0, 45.5], [-8.0, 45.9], [0.0, 45.6], [8.0, 46.0], [16.0, 45.6], [24.0, 45.9], [32.0, 45.5], [40.0, 45.7]], w: 1.15, alpha: 0.2 },
  { pts: [[41.7, -38.0], [41.3, -30.0], [41.8, -22.0], [41.4, -14.0], [41.9, -6.0], [41.5, 2.0], [41.8, 10.0], [41.4, 18.0], [41.9, 26.0], [41.5, 34.0], [41.6, 39.0]], w: 1.05, alpha: 0.18 },
  { pts: [[-41.7, -38.0], [-41.3, -30.0], [-41.8, -22.0], [-41.4, -14.0], [-41.9, -6.0], [-41.5, 2.0], [-41.8, 10.0], [-41.4, 18.0], [-41.9, 26.0], [-41.5, 34.0], [-41.6, 39.0]], w: 1.05, alpha: 0.18 },
  { pts: [[-38.4, -22.1], [-33.0, -21.8], [-28.0, -22.2], [-23.0, -21.8], [-20.6, -22.3]], w: 1.05, alpha: 0.22 },
  { pts: [[20.6, -21.1], [25.0, -20.8], [30.0, -21.2], [35.0, -20.8], [40.8, -21.1]], w: 1.05, alpha: 0.22 },
  { pts: [[-20.9, 24.0], [-20.7, 28.0], [-21.1, 32.0], [-20.8, 36.4]], w: 1.0, alpha: 0.2 },
  { pts: [[22.9, 25.0], [23.2, 29.0], [22.8, 33.0], [23.1, 37.6]], w: 0.95, alpha: 0.18 },
  { pts: [[-39.0, -41.4], [-31.0, -41.8], [-23.0, -41.5], [-15.2, -41.9], [-7.0, -41.5], [1.0, -41.8], [9.0, -41.5], [15.4, -41.9], [23.0, -41.5], [31.0, -41.8], [39.0, -41.5]], w: 1.05, alpha: 0.19 },
];

function fadeRect(
  ctx: Ctx,
  fx: (x: number) => number,
  fz: (z: number) => number,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  side: 'left' | 'right' | 'top' | 'bottom',
  rgb: RGB,
  alpha: number,
): void {
  const ax = fx(x0);
  const az = fz(z0);
  const bx = fx(x1);
  const bz = fz(z1);
  let g: CanvasGradient;
  if (side === 'left') g = ctx.createLinearGradient(ax, 0, bx, 0);
  else if (side === 'right') g = ctx.createLinearGradient(bx, 0, ax, 0);
  else if (side === 'top') g = ctx.createLinearGradient(0, az, 0, bz);
  else g = ctx.createLinearGradient(0, bz, 0, az);
  g.addColorStop(0, rgba(rgb, alpha));
  g.addColorStop(0.55, rgba(rgb, alpha * 0.45));
  g.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = g;
  ctx.fillRect(ax, az, bx - ax, bz - az);
}

/** Mörk fuktzon runt byggnadsfötter: fyra gradientband ut från väggarna. */
function buildingDamp(
  ctx: Ctx,
  fx: (x: number) => number,
  fz: (z: number) => number,
  rgb: RGB,
  alpha: number,
  spread: number,
): void {
  for (const [x0, z0, x1, z1] of BUILDINGS) {
    fadeRect(ctx, fx, fz, x0 - spread, z0 - spread, x0, z1 + spread, 'right', rgb, alpha);
    fadeRect(ctx, fx, fz, x1, z0 - spread, x1 + spread, z1 + spread, 'left', rgb, alpha);
    fadeRect(ctx, fx, fz, x0 - spread, z0 - spread, x1 + spread, z0, 'bottom', rgb, alpha);
    fadeRect(ctx, fx, fz, x0 - spread, z1, x1 + spread, z1 + spread, 'top', rgb, alpha);
  }
}

/** Fuktzon längs yttermurarna (innergräs/innervägg runt hela planen). */
function wallDamp(
  ctx: Ctx,
  fx: (x: number) => number,
  fz: (z: number) => number,
  rgb: RGB,
  alpha: number,
  reach: number,
): void {
  fadeRect(ctx, fx, fz, -48, -48, -48 + reach, 48, 'left', rgb, alpha);
  fadeRect(ctx, fx, fz, 48 - reach, -48, 48, 48, 'right', rgb, alpha);
  fadeRect(ctx, fx, fz, -48, -48, 48, -48 + reach, 'top', rgb, alpha);
  fadeRect(ctx, fx, fz, -48, 48 - reach, 48, 48, 'bottom', rgb, alpha);
}

function soft(
  ctx: Ctx,
  fx: (x: number) => number,
  fz: (z: number) => number,
  ppm: number,
  x: number,
  z: number,
  rxM: number,
  rzM: number,
  rgb: RGB,
  alpha: number,
  rot = 0,
): void {
  ctx.save();
  ctx.translate(fx(x), fz(z));
  ctx.rotate(rot);
  ctx.scale(rxM * ppm, rzM * ppm);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(rgb, alpha));
  g.addColorStop(0.55, rgba(rgb, alpha * 0.6));
  g.addColorStop(0.84, rgba(rgb, alpha * 0.18));
  g.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

/** Mjuka, överlappande ovaler längs en polyline – läser som ett vått stråk. */
function trail(
  ctx: Ctx,
  fx: (x: number) => number,
  fz: (z: number) => number,
  ppm: number,
  t: Trail,
  rgb: RGB,
  rnd: () => number,
  scaleAlpha = 1,
): void {
  for (let i = 0; i < t.pts.length - 1; i++) {
    const a = t.pts[i]!;
    const b = t.pts[i + 1]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(len / 0.38));
    for (let s = 0; s <= steps; s++) {
      const k = s / steps;
      const x = a[0] + (b[0] - a[0]) * k + (rnd() - 0.5) * 0.1;
      const z = a[1] + (b[1] - a[1]) * k + (rnd() - 0.5) * 0.1;
      const r = t.w * (0.62 + rnd() * 0.4);
      soft(ctx, fx, fz, ppm, x, z, r, r * (0.62 + rnd() * 0.24), rgb, t.alpha * scaleAlpha * (0.62 + rnd() * 0.5), (rnd() - 0.5) * 0.5);
    }
  }
}

/**
 * Färgkartan: mörka fuktzoner + våta stråk + stora kalla regnfläckar. Ritas
 * efter målningarna och före pölarna, så att målningen tonas ned där det är
 * blött men fortfarande läses.
 */
export function paintWetFloorColor(
  ctx: Ctx,
  px: (x: number) => number,
  pz: (z: number) => number,
  ppm: number,
  rnd: () => number,
): void {
  const damp: RGB = FLOOR_SPLASH_TUNING.dampRgb;
  const wet: RGB = FLOOR_SPLASH_TUNING.wetRgb;
  for (const band of FLOOR_SPLASH_TUNING.wall) wallDamp(ctx, px, pz, damp, band.alpha, band.reach);
  for (const band of FLOOR_SPLASH_TUNING.building) buildingDamp(ctx, px, pz, damp, band.alpha, band.spread);
  // Stora, mjuka fuktfläckar över torget och gatorna.
  for (let i = 0; i < 30; i++) {
    soft(ctx, px, pz, ppm, (rnd() * 2 - 1) * 43, (rnd() * 2 - 1) * 43, 1.6 + rnd() * 3.2, 0.9 + rnd() * 2.1, wet, 0.1 + rnd() * 0.12, rnd() * Math.PI);
  }
  // Några ljusare, kalla himmelsreflexer i de blötaste partierna.
  for (let i = 0; i < 14; i++) {
    soft(ctx, px, pz, ppm, (rnd() * 2 - 1) * 30, (rnd() * 2 - 1) * 30, 1.2 + rnd() * 2.2, 0.5 + rnd() * 1.0, [132, 146, 158], 0.045 + rnd() * 0.04, rnd() * Math.PI);
  }
  for (const t of TRAILS) trail(ctx, px, pz, ppm, t, wet, rnd, 1);
}

/**
 * Roughnesskartan: tilebar våt-bas, mörka fuktzoner (låg roughness = blankt),
 * våta stråk, pölar och sedan asfaltens korn som multipel. `roughPx` är
 * roughnesscanvasens kantlängd.
 */
export function paintWetFloorRoughness(
  rctx: Ctx,
  rx: (x: number) => number,
  rz: (z: number) => number,
  rppm: number,
  roughPx: number,
  theme: ArenaTheme,
): void {
  const rnd = mulberry(731);
  const R = FLOOR_ROUGHNESS_TUNING;
  // --- 1. Tilebar bas: torr asfalt ≈ 0,95, genomblöta partier ≈ 0,36 --------
  const baseTile = paintWetRoughness({ seed: 1201, dry: R.dryPainted, wet: R.wetPainted, coverage: R.coverage, streak: R.streak, size: 256 });
  const tiles = 4;
  const tilePx = roughPx / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      rctx.drawImage(baseTile, tx * tilePx, ty * tilePx, tilePx, tilePx);
    }
  }
  // --- 2. Fuktzoner längs murar och byggnadsfötter (blankare, v2: tätare) ----
  wallDamp(rctx, rx, rz, [56, 56, 56], 0.82, 5.6);
  wallDamp(rctx, rx, rz, [60, 60, 60], 0.64, 2.8);
  wallDamp(rctx, rx, rz, [56, 56, 56], 0.8, 1.1);
  buildingDamp(rctx, rx, rz, [66, 66, 66], 0.78, 3.9);
  buildingDamp(rctx, rx, rz, [74, 74, 74], 0.6, 1.7);
  buildingDamp(rctx, rx, rz, [58, 58, 58], 0.8, 0.9);
  // --- 3. Våta stråk ---------------------------------------------------------
  for (const t of TRAILS) trail(rctx, rx, rz, rppm, t, [76, 76, 76], mulberry(731 + Math.round(t.pts[0]![0] * 13 + t.pts[0]![1] * 7)), 3.2);
  // Stora, halvblöta fält.
  for (let i = 0; i < 24; i++) {
    soft(rctx, rx, rz, rppm, (rnd() * 2 - 1) * 43, (rnd() * 2 - 1) * 43, 1.5 + rnd() * 3.0, 0.8 + rnd() * 1.8, [90, 90, 90], 0.32 + rnd() * 0.24, rnd() * Math.PI);
  }
  // --- 4. Pölarna (mycket låg roughness) ------------------------------------
  paintPuddles(rctx, rx, rz, rppm, theme, mulberry(77), true, 150);
  // --- 5. Asfaltkorn som multipel så torr yta blir sträv och pölarna behåller glansen.
  rctx.save();
  rctx.globalCompositeOperation = 'multiply';
  rctx.globalAlpha = R.grainAlpha;
  rctx.fillStyle = rctx.createPattern(makeGrainTile(128, 53), 'repeat') ?? '#ccc';
  rctx.fillRect(0, 0, roughPx, roughPx);
  rctx.restore();
}
