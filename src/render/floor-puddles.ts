import type { ArenaTheme } from '../data/types';

/** [x, z, radiusX, radiusZ] puddles on the arena floor, in metres. */
const PUDDLES: readonly (readonly [number, number, number, number])[] = [
  [2.7, 11.3, 1.35, 0.55],
  [-2.3, 6.4, 1.0, 0.45],
  [7.7, 2.1, 1.5, 0.7],
  [-9.1, 2.8, 1.0, 0.5],
  [1.5, -7.5, 1.6, 0.65],
  [-5.7, -11.9, 0.9, 0.5],
  [13.4, -2.4, 1.0, 0.55],
  [-2.9, 14.3, 1.15, 0.4],
];

/**
 * Paints organic puddle lobes made of overlapping ellipses. With `roughness`
 * true it writes glossy greys into the roughness map (dark = mirror-like);
 * otherwise it darkens and cools the colour map under the water.
 */
export function paintPuddles(
  ctx: CanvasRenderingContext2D,
  fx: (x: number) => number,
  fz: (z: number) => number,
  ppm: number,
  theme: ArenaTheme,
  rnd: () => number,
  roughness: boolean,
): void {
  for (const [cx, cz, rxM, rzM] of PUDDLES) {
    for (let i = 0; i < 4; i++) {
      const ox = (rnd() - 0.5) * rxM * 0.7;
      const oz = (rnd() - 0.5) * rzM * 0.7;
      const rw = rxM * (0.55 + rnd() * 0.45) * ppm;
      const rh = rzM * (0.55 + rnd() * 0.45) * ppm;
      ctx.save();
      ctx.translate(fx(cx + ox), fz(cz + oz));
      ctx.scale(1, rh / rw);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rw);
      if (roughness) {
        g.addColorStop(0, 'rgb(30,30,30)');
        g.addColorStop(0.6, 'rgb(42,42,42)');
        g.addColorStop(0.86, 'rgb(120,120,120)');
        g.addColorStop(1, 'rgb(196,196,196)');
      } else {
        const rgb = theme.skyTop;
        g.addColorStop(0, `rgba(${(rgb >> 16) & 255},${(rgb >> 8) & 255},${rgb & 255},0.38)`);
        g.addColorStop(0.7, 'rgba(26,28,32,0.3)');
        g.addColorStop(1, 'rgba(26,28,32,0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
