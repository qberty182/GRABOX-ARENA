import { paintCompassGroundWear } from './compass-ground-wear';
import { paintHarborDressing } from './harbor-floor-dressing';
import { paintHarborMarkings } from './harbor-floor-markings';
import { createMarkTools } from './harbor-floor-tools';
import type { Ctx } from './paint-kit';

/**
 * Extra gatudetaljer för Hamnfront 01 ovanpå den målade marken. Ordnar
 * ritlagren: först trafik- och platsmarkeringar (zebra, mittlinjer, båsar,
 * lastzon, kompassros), sedan patina och liv (brunnar, galler, uteserveringar,
 * oljefläckar, löv och skräp). Allt ritas på märkningscanvasen så att slitaget
 * i harbor-floor biter även här.
 * Sist läggs markvariationen kring kompassrosen och de nya hamnpropsen på
 * (nötta gångstråk, blek gammal målning, sprickor, oljespill och patina) med
 * egen deterministisk seed, så att den släta rosen och torget bryts upp.
 */
export function paintHarborExtras(
  mc: Ctx,
  px: (x: number) => number,
  pz: (z: number) => number,
  ppm: number,
  rnd: () => number,
): void {
  const tools = createMarkTools(mc, px, pz, ppm);
  paintHarborMarkings(tools);
  paintHarborDressing(tools, rnd);
  paintCompassGroundWear(mc, px, pz, ppm);
}
