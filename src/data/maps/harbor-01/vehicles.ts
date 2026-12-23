import type { FinishKind, MapBox } from '../../types';
import { at } from './helpers';

/**
 * Parkering och övergivna fordon längs Hamnfronts gator. Alla fordon är
 * uppbyggda av axelriktade boxar (yaw 0/π = längs Z, ±π/2 = längs X) med
 * solida karossdelar som täckning och dekorativa hjul, glas och ljus.
 * Placeringarna är kontrollerade mot waypoint-nätet (se karttesterna).
 */

type Extra = { solid?: boolean; tone?: number; finish?: FinishKind };

/** Lokal fordonram: u = längs fordonet, v = tvärs (vänster positiv). */
function part(
  id: string,
  x: number,
  z: number,
  yaw: number,
  u: number,
  y: number,
  v: number,
  len: number,
  h: number,
  wid: number,
  role: MapBox['role'],
  surface: MapBox['surface'],
  extra: Extra,
): MapBox {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const wx = x + u * s + v * c;
  const wz = z + u * c - v * s;
  const alongZ = Math.abs(c) >= Math.abs(s);
  return at(id, wx, y, wz, alongZ ? wid : len, h, alongZ ? len : wid, role, surface, extra);
}

const glass = (id: string, x: number, z: number, yaw: number, u: number, y: number, v: number, len: number, h: number, wid: number): MapBox =>
  part(id, x, z, yaw, u, y, v, len, h, wid, 'glass', 'metal', { solid: false, finish: 'glass', tone: 0.72 });

const wheel = (id: string, x: number, z: number, yaw: number, u: number, v: number, r = 0.32, width = 0.25): MapBox =>
  part(id, x, z, yaw, u, r, v, r * 2, r * 2, width, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.2 });

/** Personbil, 4,3 × 1,84 m. `paint` ger karossfärg (finish). */
function car(id: string, x: number, z: number, yaw: number, paint: FinishKind, tone = 0.62): MapBox[] {
  return [
    // Solida karossdelar (täckning).
    part(`${id}-sill`, x, z, yaw, 0, 0.42, 0, 3.8, 0.34, 1.78, 'cover', 'metal', { finish: 'iron', tone: 0.24 }),
    part(`${id}-body`, x, z, yaw, 0, 0.7, 0, 4.3, 0.48, 1.84, 'cover', 'metal', { finish: paint, tone }),
    part(`${id}-cabin`, x, z, yaw, -0.18, 1.2, 0, 2.12, 0.58, 1.66, 'cover', 'metal', { finish: paint, tone: tone - 0.06 }),
    // Huv, bagage och tak.
    part(`${id}-hood`, x, z, yaw, 1.52, 0.95, 0, 1.18, 0.12, 1.7, 'structure', 'metal', { solid: false, finish: paint, tone: tone + 0.08 }),
    part(`${id}-trunk`, x, z, yaw, -1.66, 0.95, 0, 0.86, 0.14, 1.7, 'structure', 'metal', { solid: false, finish: paint, tone: tone - 0.1 }),
    part(`${id}-roof`, x, z, yaw, -0.2, 1.53, 0, 1.82, 0.08, 1.56, 'structure', 'metal', { solid: false, finish: paint, tone: tone + 0.1 }),
    // Glas.
    glass(`${id}-windshield`, x, z, yaw, 0.9, 1.22, 0, 0.06, 0.42, 1.48),
    glass(`${id}-rearglass`, x, z, yaw, -1.25, 1.22, 0, 0.06, 0.4, 1.46),
    glass(`${id}-side-l`, x, z, yaw, -0.18, 1.22, 0.835, 1.72, 0.36, 0.05),
    glass(`${id}-side-r`, x, z, yaw, -0.18, 1.22, -0.835, 1.72, 0.36, 0.05),
    // Stolpar, speglar och dörrskarv.
    part(`${id}-pillar-fl`, x, z, yaw, 0.98, 1.22, 0.8, 0.1, 0.56, 0.09, 'trim', 'metal', { solid: false, finish: paint, tone: tone - 0.16 }),
    part(`${id}-pillar-fr`, x, z, yaw, 0.98, 1.22, -0.8, 0.1, 0.56, 0.09, 'trim', 'metal', { solid: false, finish: paint, tone: tone - 0.16 }),
    part(`${id}-pillar-rl`, x, z, yaw, -1.3, 1.22, 0.8, 0.12, 0.56, 0.09, 'trim', 'metal', { solid: false, finish: paint, tone: tone - 0.16 }),
    part(`${id}-pillar-rr`, x, z, yaw, -1.3, 1.22, -0.8, 0.12, 0.56, 0.09, 'trim', 'metal', { solid: false, finish: paint, tone: tone - 0.16 }),
    part(`${id}-mirror-l`, x, z, yaw, 0.74, 1.1, 1.02, 0.16, 0.1, 0.16, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
    part(`${id}-mirror-r`, x, z, yaw, 0.74, 1.1, -1.02, 0.16, 0.1, 0.16, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
    part(`${id}-doorline-l`, x, z, yaw, 0.55, 0.72, 0.93, 0.035, 0.42, 0.02, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.26 }),
    part(`${id}-doorline-r`, x, z, yaw, 0.55, 0.72, -0.93, 0.035, 0.42, 0.02, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.26 }),
    // Stötfångare, ljus och skyltar.
    part(`${id}-bumper-f`, x, z, yaw, 2.14, 0.5, 0, 0.16, 0.24, 1.86, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.4 }),
    part(`${id}-bumper-r`, x, z, yaw, -2.14, 0.5, 0, 0.16, 0.24, 1.86, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.4 }),
    part(`${id}-head-l`, x, z, yaw, 2.155, 0.82, 0.58, 0.06, 0.15, 0.34, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.86 }),
    part(`${id}-head-r`, x, z, yaw, 2.155, 0.82, -0.58, 0.06, 0.15, 0.34, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.86 }),
    part(`${id}-tail-l`, x, z, yaw, -2.155, 0.84, 0.58, 0.06, 0.14, 0.32, 'trim', 'metal', { solid: false, finish: 'red', tone: 0.62 }),
    part(`${id}-tail-r`, x, z, yaw, -2.155, 0.84, -0.58, 0.06, 0.14, 0.32, 'trim', 'metal', { solid: false, finish: 'red', tone: 0.62 }),
    part(`${id}-plate-f`, x, z, yaw, 2.23, 0.56, 0, 0.03, 0.13, 0.52, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.72 }),
    part(`${id}-plate-r`, x, z, yaw, -2.23, 0.72, 0, 0.03, 0.13, 0.52, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.72 }),
    // Hjul.
    wheel(`${id}-wheel-fl`, x, z, yaw, 1.36, 0.86),
    wheel(`${id}-wheel-fr`, x, z, yaw, 1.36, -0.86),
    wheel(`${id}-wheel-rl`, x, z, yaw, -1.36, 0.86),
    wheel(`${id}-wheel-rr`, x, z, yaw, -1.36, -0.86),
  ];
}

/** Skåpbil / leveransbil, 5,0 × 2,0 m och 2,35 m hög. */
function van(id: string, x: number, z: number, yaw: number, paint: FinishKind, accent: FinishKind): MapBox[] {
  return [
    part(`${id}-sill`, x, z, yaw, 0, 0.44, 0, 4.6, 0.38, 1.92, 'cover', 'metal', { finish: 'iron', tone: 0.24 }),
    part(`${id}-body`, x, z, yaw, 0, 0.96, 0, 5.0, 1.1, 2.0, 'cover', 'metal', { finish: paint, tone: 0.68 }),
    part(`${id}-cargo`, x, z, yaw, -0.82, 1.92, 0, 3.3, 0.82, 1.94, 'cover', 'metal', { finish: paint, tone: 0.74 }),
    part(`${id}-cab`, x, z, yaw, 1.42, 1.9, 0, 1.32, 0.68, 1.9, 'cover', 'metal', { finish: paint, tone: 0.66 }),
    part(`${id}-hood`, x, z, yaw, 2.27, 1.16, 0, 0.46, 0.28, 1.84, 'structure', 'metal', { solid: false, finish: paint, tone: 0.72 }),
    part(`${id}-roof`, x, z, yaw, -0.82, 2.36, 0, 3.26, 0.08, 1.9, 'structure', 'metal', { solid: false, finish: paint, tone: 0.52 }),
    glass(`${id}-windshield`, x, z, yaw, 2.08, 1.88, 0, 0.06, 0.48, 1.7),
    glass(`${id}-side-l`, x, z, yaw, 1.44, 1.88, 0.955, 0.9, 0.44, 0.05),
    glass(`${id}-side-r`, x, z, yaw, 1.44, 1.88, -0.955, 0.9, 0.44, 0.05),
    glass(`${id}-cargo-win-l`, x, z, yaw, -0.35, 2.02, 0.975, 0.75, 0.42, 0.04),
    glass(`${id}-cargo-win-r`, x, z, yaw, -0.35, 2.02, -0.975, 0.75, 0.42, 0.04),
    // Färgad sidostripe och bakdörrar.
    part(`${id}-stripe-l`, x, z, yaw, 0.2, 1.02, 1.01, 4.5, 0.2, 0.03, 'trim', 'metal', { solid: false, finish: accent, tone: 0.72 }),
    part(`${id}-stripe-r`, x, z, yaw, 0.2, 1.02, -1.01, 4.5, 0.2, 0.03, 'trim', 'metal', { solid: false, finish: accent, tone: 0.72 }),
    part(`${id}-reardoor-l`, x, z, yaw, -2.51, 1.52, 0.48, 0.04, 1.45, 0.92, 'trim', 'metal', { solid: false, finish: paint, tone: 0.58 }),
    part(`${id}-reardoor-r`, x, z, yaw, -2.51, 1.52, -0.48, 0.04, 1.45, 0.92, 'trim', 'metal', { solid: false, finish: paint, tone: 0.58 }),
    part(`${id}-rearhandle`, x, z, yaw, -2.54, 1.4, 0, 0.04, 0.16, 0.16, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.36 }),
    part(`${id}-bumper-f`, x, z, yaw, 2.52, 0.54, 0, 0.16, 0.26, 2.02, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
    part(`${id}-bumper-r`, x, z, yaw, -2.52, 0.54, 0, 0.16, 0.26, 2.02, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
    part(`${id}-head-l`, x, z, yaw, 2.5, 0.92, 0.64, 0.06, 0.18, 0.34, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.86 }),
    part(`${id}-head-r`, x, z, yaw, 2.5, 0.92, -0.64, 0.06, 0.18, 0.34, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.86 }),
    part(`${id}-tail-l`, x, z, yaw, -2.53, 0.96, 0.7, 0.05, 0.2, 0.26, 'trim', 'metal', { solid: false, finish: 'red', tone: 0.62 }),
    part(`${id}-tail-r`, x, z, yaw, -2.53, 0.96, -0.7, 0.05, 0.2, 0.26, 'trim', 'metal', { solid: false, finish: 'red', tone: 0.62 }),
    part(`${id}-mirror-l`, x, z, yaw, 2.0, 1.56, 1.08, 0.18, 0.22, 0.14, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
    part(`${id}-mirror-r`, x, z, yaw, 2.0, 1.56, -1.08, 0.18, 0.22, 0.14, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
    part(`${id}-vent`, x, z, yaw, -1.3, 2.45, 0, 0.7, 0.1, 0.7, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.46 }),
    wheel(`${id}-wheel-fl`, x, z, yaw, 1.62, 0.93, 0.36, 0.27),
    wheel(`${id}-wheel-fr`, x, z, yaw, 1.62, -0.93, 0.36, 0.27),
    wheel(`${id}-wheel-rl`, x, z, yaw, -1.62, 0.93, 0.36, 0.27),
    wheel(`${id}-wheel-rr`, x, z, yaw, -1.62, -0.93, 0.36, 0.27),
  ];
}

/** Utbränd bil: kolad kaross, öppet motorrum med glöd, saknade framhjul. */
function wreck(id: string, x: number, z: number, yaw: number): MapBox[] {
  return [
    part(`${id}-sill`, x, z, yaw, 0, 0.42, 0, 3.8, 0.34, 1.76, 'cover', 'metal', { finish: 'iron', tone: 0.2 }),
    part(`${id}-body`, x, z, yaw, 0, 0.68, 0, 4.25, 0.46, 1.82, 'cover', 'metal', { finish: 'iron', tone: 0.24 }),
    part(`${id}-cabin`, x, z, yaw, -0.3, 1.08, 0, 1.96, 0.4, 1.6, 'cover', 'metal', { finish: 'iron', tone: 0.2 }),
    part(`${id}-roof`, x, z, yaw, -0.34, 1.3, 0.06, 1.74, 0.07, 1.5, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.16 }),
    // Rost och sotfläckar.
    part(`${id}-rust-hood`, x, z, yaw, 1.5, 0.92, 0.3, 0.95, 0.05, 0.8, 'trim', 'metal', { solid: false, finish: 'brick', tone: 0.34 }),
    part(`${id}-rust-door`, x, z, yaw, -0.2, 0.78, 0.93, 1.25, 0.3, 0.03, 'trim', 'metal', { solid: false, finish: 'ochre', tone: 0.4 }),
    part(`${id}-rust-rear`, x, z, yaw, -2.11, 0.76, -0.4, 0.04, 0.34, 0.7, 'trim', 'metal', { solid: false, finish: 'brick', tone: 0.36 }),
    // Öppet motorrum.
    part(`${id}-hood-open`, x, z, yaw, 1.72, 1.12, 0, 0.92, 0.07, 1.56, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.18 }),
    part(`${id}-engine`, x, z, yaw, 1.68, 0.9, 0, 0.62, 0.26, 1.02, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.36 }),
    part(`${id}-engine-cover`, x, z, yaw, 1.64, 1.04, 0, 0.34, 0.06, 0.62, 'trim', 'metal', { solid: false, finish: 'copper', tone: 0.34 }),
    // Tomma hjulhus och kvarvarande bakdäck.
    part(`${id}-hub-fl`, x, z, yaw, 1.38, 0.48, 0.88, 0.54, 0.5, 0.2, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.16 }),
    part(`${id}-hub-fr`, x, z, yaw, 1.38, 0.48, -0.88, 0.54, 0.5, 0.2, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.16 }),
    part(`${id}-bumper-f`, x, z, yaw, 2.12, 0.54, 0.08, 0.14, 0.2, 1.72, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.3 }),
    wheel(`${id}-wheel-rl`, x, z, yaw, -1.36, 0.86, 0.3, 0.24),
    wheel(`${id}-wheel-rr`, x, z, yaw, -1.36, -0.86, 0.3, 0.24),
    // Glöd i motorrummet (beacon → varm glömsprite i atmosfären).
    part(`${id}-ember`, x, z, yaw, 1.62, 0.98, 0, 0.46, 0.1, 0.66, 'beacon', 'hazard', { solid: false, finish: undefined }),
    part(`${id}-plate`, x, z, yaw, -2.22, 0.66, 0, 0.03, 0.12, 0.48, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.42 }),
    // Aska och sot runt bilen (dekor).
    part(`${id}-soot-1`, x, z, yaw, 0.4, 0.03, 1.3, 2.6, 0.04, 1.2, 'trim', 'concrete', { solid: false, finish: 'iron', tone: 0.12 }),
    part(`${id}-soot-2`, x, z, yaw, -1.2, 0.03, -1.1, 1.7, 0.04, 0.8, 'trim', 'concrete', { solid: false, finish: 'iron', tone: 0.14 }),
  ];
}

const R = Math.PI / 2;

/** Alla fordon på kartan (södergatan, östgatan, västgatan, torgets flanker). */
export const vehicles: MapBox[] = [
  // Södra ringvägen: två parkerade bilar och en utbränd bil vid lastzonen.
  ...car('car-south-west', -15.6, 44.75, R, 'teal', 0.62),
  ...car('car-south-east', 8.6, 44.75, R, 'ochre', 0.66),
  ...wreck('burnt-south', 21.4, 44.75, R),
  // Östra gatan: parkerade längs kajmuren + en övergiven bil vid Lotsutkiken.
  ...car('car-east-wall', 45.8, -6.4, 0, 'containerRed', 0.64),
  ...car('car-east-inner', 40.35, 1.2, 0, 'containerBlue', 0.66),
  ...wreck('burnt-tower', 39.55, 31.0, 0),
  // Västra gatan: en bil mot muren.
  ...car('car-west-wall', -45.85, 5.4, 0, 'ochre', 0.64),
  // Hotellets baksida mot kajen: en övergiven bil i den lilla innergården.
  ...car('car-courtyard', -26.4, -42.6, 0, 'red', 0.56),
  // Skåpbil vid västra torget och en leveransbil parkerad längs södra vägen
  // (utanför den raka gånglinjen spawn → Lotsutkikens västra dörr).
  ...van('van-south', 14.2, 44.7, R, 'white', 'teal'),
  ...van('van-west', -18.0, 1.8, 0, 'teal', 'white'),
];
