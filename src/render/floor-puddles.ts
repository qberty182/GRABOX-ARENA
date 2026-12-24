import type { ArenaTheme } from '../data/types';

/**
 * [x, z, radiusX, radiusZ] vattenpölar på hamnmarken, i meter.
 * Övercast-passet: fler och större pölar än förut, placerade i gångstråk,
 * rännstenar och längs yttermurarna. De håller sig undan zebraövergångarnas
 * mitt och kompassrosens text så att målningarna fortfarande läses.
 */
const PUDDLES: readonly (readonly [number, number, number, number])[] = [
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
  for (const [cx, cz, rxM, rzM] of PUDDLES) {
    // Fuktig, mörk kant runt pölen (våt asfalt som omger vattnet).
    ctx.save();
    ctx.translate(fx(cx), fz(cz));
    ctx.scale(rxM * 1.45 * ppm, rzM * 1.45 * ppm);
    const halo = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
    if (roughness) {
      halo.addColorStop(0, 'rgba(84,84,84,0.72)');
      halo.addColorStop(0.6, 'rgba(96,96,96,0.46)');
      halo.addColorStop(1, 'rgba(96,96,96,0)');
    } else {
      halo.addColorStop(0, 'rgba(16,23,30,0.42)');
      halo.addColorStop(0.6, 'rgba(18,25,32,0.24)');
      halo.addColorStop(1, 'rgba(18,25,32,0)');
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
        g.addColorStop(0, 'rgb(20,20,20)');
        g.addColorStop(0.58, 'rgb(30,30,30)');
        g.addColorStop(0.84, 'rgb(78,78,78)');
        g.addColorStop(0.94, `rgb(${Math.round(edgeRough * 0.72)},${Math.round(edgeRough * 0.72)},${Math.round(edgeRough * 0.72)})`);
        g.addColorStop(1, `rgb(${edgeRough},${edgeRough},${edgeRough})`);
      } else {
        // Mörkt, kallt vatten med en svag ljus himmelshinna i mitten.
        g.addColorStop(0, `rgba(${skyR + 28},${skyG + 30},${skyB + 30},0.5)`);
        g.addColorStop(0.45, `rgba(${skyR},${skyG},${skyB},0.55)`);
        g.addColorStop(0.8, 'rgba(22,29,36,0.42)');
        g.addColorStop(1, 'rgba(20,26,32,0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
