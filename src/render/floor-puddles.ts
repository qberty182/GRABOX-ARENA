import type { ArenaTheme } from '../data/types';

/**
 * [x, z, radiusX, radiusZ] vattenpölar på hamnmarken, i meter.
 * Övercast-passet: fler och större pölar än förut, placerade i gångstråk,
 * rännstenar och längs yttermurarna. De håller sig undan zebraövergångarnas
 * mitt och kompassrosens text så att målningarna fortfarande läses.
 * v2: tio nya, större pölar på norra kajens tillfart, längs kajkanten (utanför
 * NORTH QUAY-texten) och i start-/torghåll (z 20–26) för tydlig himmelsglans.
 */
export type PuddleSpec = readonly [cx: number, cz: number, radiusX: number, radiusZ: number];

const BASE_PUDDLES: readonly PuddleSpec[] = [
  // Centrala torget och gångstråken mot fontänen.
  [2.7, 11.3, 2.3, 0.85],
  [-2.3, 6.4, 1.7, 0.7],
  [7.7, 2.1, 2.4, 1.0],
  [-9.1, 2.8, 1.8, 0.8],
  [1.5, -7.5, 2.5, 0.95],
  [-5.7, -11.9, 1.7, 0.75],
  [13.4, -2.4, 1.8, 0.85],
  [-2.9, 14.3, 2.0, 0.65],
  [-11.8, 8.6, 1.7, 0.7],
  [11.8, -9.4, 2.1, 0.8],
  [-15.2, -4.8, 1.6, 0.65],
  [16.4, 8.6, 1.9, 0.8],
  [-15.6, 13.6, 1.9, 0.7],
  [15.9, 15.2, 1.6, 0.6],
  // Södra torget / starten.
  [-6.4, 35.4, 1.6, 0.55],
  [6.8, 34.8, 1.5, 0.55],
  [-10.4, 28.2, 1.5, 0.6],
  [10.6, 29.2, 1.4, 0.55],
  // Norra torget och porten.
  [0.4, -32.8, 1.9, 0.75],
  [-12.6, -26.4, 1.4, 0.6],
  [12.2, -27.4, 1.5, 0.6],
  // Rännstenar längs ringvägarna (mellan zebraövergångarna).
  [13.5, 42.6, 2.6, 0.8],
  [-14.0, 42.8, 2.4, 0.75],
  [-44.0, 32.0, 2.1, 0.8],
  [44.0, 8.0, 2.2, 0.85],
  [44.2, -37.6, 2.2, 0.7],
  [-44.2, -32.0, 2.0, 0.7],
  [-22.0, -42.0, 2.2, 0.7],
  [24.0, -42.2, 2.0, 0.65],
  // Norra kajens pölar ligger vid sidan av "NORTH QUAY"-texten så den läses.
  [-7.4, -42.0, 2.2, 0.8],
  [7.6, -42.2, 2.0, 0.8],
];

/**
 * v2: större, tydligare pölar. Norra kajens tillfart (z −43…−34) får sju pölar
 * i och kring gångstråket mot vattnet, och start-/plazahållet (z 20–26) får tre.
 * Inga centrum ligger på NORTH QUAY-texten (z ≈ −42.2, x ≈ 0), kompassrosen
 * (0, 32.4) eller hazardbandet längs kajkanten (z −46.62…−46.02).
 */
export const QUAY_APPROACH_PUDDLES: readonly PuddleSpec[] = [
  // Norra kajens tillfart, sidorna och mitten (alla söder om kajtexten).
  [-18.8, -38.4, 3.1, 1.35],
  [18.4, -38.0, 2.9, 1.3],
  [-12.8, -34.6, 2.7, 1.15],
  [13.2, -34.4, 2.6, 1.1],
  [-16.2, -42.9, 2.9, 0.95],
  [16.8, -42.8, 2.6, 0.9],
  [0.0, -36.0, 2.8, 1.1],
  // Starten och torget: utanför kompassrosen, i spelarens blickfång.
  [-17.2, 21.6, 2.7, 1.05],
  [17.4, 20.8, 2.6, 1.0],
  [0.5, 25.4, 2.8, 1.05],
];

export const PUDDLES: readonly PuddleSpec[] = [...BASE_PUDDLES, ...QUAY_APPROACH_PUDDLES];

/** Pölarnas roughness i den målade kartan (0–255, lägre = blankare). */
export const PUDDLE_ROUGHNESS = {
  /** Pölens mitt: nästan spegelblank (≈0.035 före korn/asfalt, ≈0.033 slutligt). */
  center: 9,
  mid: 16,
  inner: 42,
  edgeInnerScale: 0.72,
  haloCore: 70,
  haloMid: 82,
} as const;

/** Kallt, mörkt vatten med diskret himmelshinna och mjuk, mörk kant. */
export const PUDDLE_WATER = {
  bodyRgb: [13, 21, 29],
  rimRgb: [6, 10, 15],
  /** Läggs på temats skyTop för den kalla himmelshinnan. */
  sheenBoost: 86,
  bodyAlpha: 0.78,
  rimAlpha: 0.34,
  sheenAlpha: 0.22,
} as const;

const css = (r: number, g: number, b: number, a: number): string =>
  `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a.toFixed(3)})`;

/**
 * Paints organic puddle lobes made of overlapping ellipses. With `roughness`
 * true it writes glossy greys into the roughness map (dark = mirror-like);
 * otherwise it darkens and cools the colour map under the water. `edgeRough`
 * is the roughness value the haloes fade to; it should match the surrounding
 * asphalt so the puddles blend into the wet ground without a dry ring.
 */
export function paintPuddles(
  ctx: CanvasRenderingContext2D,
  fx: (x: number) => number,
  fz: (z: number) => number,
  ppm: number,
  theme: ArenaTheme,
  rnd: () => number,
  roughness: boolean,
  edgeRough = 152,
): void {
  const skyR = (theme.skyTop >> 16) & 255;
  const skyG = (theme.skyTop >> 8) & 255;
  const skyB = theme.skyTop & 255;
  const sheenR = Math.min(232, skyR + PUDDLE_WATER.sheenBoost);
  const sheenG = Math.min(236, skyG + PUDDLE_WATER.sheenBoost);
  const sheenB = Math.min(240, skyB + PUDDLE_WATER.sheenBoost);
  const [bodyR, bodyG, bodyB] = PUDDLE_WATER.bodyRgb;
  const [rimR, rimG, rimB] = PUDDLE_WATER.rimRgb;
  const R = PUDDLE_ROUGHNESS;
  for (const [cx, cz, rxM, rzM] of PUDDLES) {
    // Fuktig, mörk kant runt pölen (våt asfalt som omger vattnet).
    ctx.save();
    ctx.translate(fx(cx), fz(cz));
    ctx.scale(rxM * 1.45 * ppm, rzM * 1.45 * ppm);
    const halo = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
    if (roughness) {
      halo.addColorStop(0, `rgba(${R.haloCore},${R.haloCore},${R.haloCore},0.78)`);
      halo.addColorStop(0.6, `rgba(${R.haloMid},${R.haloMid},${R.haloMid},0.5)`);
      halo.addColorStop(1, `rgba(${R.haloMid},${R.haloMid},${R.haloMid},0)`);
    } else {
      halo.addColorStop(0, 'rgba(10,16,22,0.5)');
      halo.addColorStop(0.6, 'rgba(12,18,24,0.28)');
      halo.addColorStop(1, 'rgba(12,18,24,0)');
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Fem oregelbundna lober per pöl ger ett organiskt, utflutet vatten.
    for (let i = 0; i < 5; i++) {
      const ox = (rnd() - 0.5) * rxM * 0.9;
      const oz = (rnd() - 0.5) * rzM * 0.9;
      const rw = rxM * (0.5 + rnd() * 0.55) * ppm;
      const rh = rzM * (0.5 + rnd() * 0.55) * ppm;
      ctx.save();
      ctx.translate(fx(cx + ox), fz(cz + oz));
      ctx.scale(1, rh / rw);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rw);
      if (roughness) {
        g.addColorStop(0, `rgb(${R.center},${R.center},${R.center})`);
        g.addColorStop(0.58, `rgb(${R.mid},${R.mid},${R.mid})`);
        g.addColorStop(0.84, `rgb(${R.inner},${R.inner},${R.inner})`);
        const edge = Math.round(edgeRough * R.edgeInnerScale);
        g.addColorStop(0.94, `rgb(${edge},${edge},${edge})`);
        g.addColorStop(1, `rgb(${edgeRough},${edgeRough},${edgeRough})`);
      } else {
        // Mörk, kall vattenkropp med en svag ljus himmelshinna i mitten och
        // mörkare kant; den läses som vatten även innan env-kartan slår till.
        g.addColorStop(0, css(sheenR, sheenG, sheenB, 0.3));
        g.addColorStop(0.28, css(bodyR, bodyG, bodyB, PUDDLE_WATER.bodyAlpha));
        g.addColorStop(0.72, 'rgba(8,13,19,0.82)');
        g.addColorStop(0.9, 'rgba(7,11,16,0.7)');
        g.addColorStop(1, 'rgba(7,11,16,0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (!roughness) {
      // Mjuk, mörk kant + diskret kall himmelshinna över pölens främre halva.
      ctx.save();
      ctx.translate(fx(cx), fz(cz));
      ctx.scale(rxM * 1.3 * ppm, rzM * 1.3 * ppm);
      const rim = ctx.createRadialGradient(0, 0, 0.66, 0, 0, 1.06);
      rim.addColorStop(0, css(rimR, rimG, rimB, 0));
      rim.addColorStop(0.72, css(rimR, rimG, rimB, PUDDLE_WATER.rimAlpha));
      rim.addColorStop(1, css(rimR, rimG, rimB, 0));
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(0, 0, 1.06, 0, Math.PI * 2);
      ctx.fill();
      const sheen = ctx.createLinearGradient(0, -0.95, 0, 0.3);
      sheen.addColorStop(0, css(sheenR, sheenG, sheenB, PUDDLE_WATER.sheenAlpha));
      sheen.addColorStop(0.55, css(sheenR, sheenG, sheenB, PUDDLE_WATER.sheenAlpha * 0.35));
      sheen.addColorStop(1, css(sheenR, sheenG, sheenB, 0));
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.ellipse(0, -0.16, 0.72, 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
