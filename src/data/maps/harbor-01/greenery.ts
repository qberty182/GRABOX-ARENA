import type { FinishKind, MapBox } from '../../types';
import { at, decor, onFloor, type Extra } from './helpers';

/**
 * Grönska i stadsrummet: trädplanteringar, buskage, klätterväxter på fasader
 * och blomkrukor. Planteringarnas lådor är solida (låg täckning) och ligger
 * utanför waypoint-nätet; bladverk och klätterväxter är ren dekor.
 */

/** Rektangulär planteringslåda med häck och träd (2,8 × 1,05 m). */
function planterTree(id: string, x: number, z: number, tone = 0.6): MapBox[] {
  return [
    onFloor(`${id}-box`, x, z, 2.8, 0.62, 1.05, 'planter', 'concrete', { finish: 'trimStone', tone }),
    at(`${id}-hedge`, x, 1.0, z, 2.62, 0.78, 0.86, 'planter', 'grate', { finish: 'foliage', tone: 0.62 }),
    at(`${id}-trunk`, x, 1.85, z, 0.32, 2.1, 0.32, 'tree', 'dark', { finish: 'bark', tone: 0.44 }),
    at(`${id}-canopy-a`, x, 3.5, z, 2.45, 1.42, 2.15, 'tree', 'grate', { solid: false, finish: 'foliage', tone: 0.54 }),
    at(`${id}-canopy-b`, x + 0.32, 4.2, z - 0.18, 1.6, 0.82, 1.45, 'tree', 'grate', { solid: false, finish: 'foliage', tone: 0.64 }),
    at(`${id}-canopy-c`, x - 0.42, 4.0, z + 0.24, 1.25, 0.68, 1.2, 'tree', 'grate', { solid: false, finish: 'foliage', tone: 0.5 }),
    // Blommor i häcken.
    at(`${id}-bloom-a`, x - 0.72, 1.42, z + 0.46, 0.2, 0.16, 0.16, 'trim', 'concrete', { solid: false, finish: 'ochre', tone: 0.82 }),
    at(`${id}-bloom-b`, x + 0.64, 1.4, z + 0.46, 0.2, 0.16, 0.16, 'trim', 'concrete', { solid: false, finish: 'awningRed', tone: 0.78 }),
    at(`${id}-bloom-c`, x + 0.1, 1.44, z - 0.42, 0.18, 0.16, 0.16, 'trim', 'concrete', { solid: false, finish: 'white', tone: 0.84 }),
  ];
}

/** Kvadratisk planteringslåda med prydnadsträd (1,25 × 1,25 m). */
function planterSq(id: string, x: number, z: number, tone = 0.62): MapBox[] {
  return [
    onFloor(`${id}-box`, x, z, 1.25, 0.6, 1.25, 'planter', 'concrete', { finish: 'trimStone', tone }),
    at(`${id}-hedge`, x, 0.94, z, 1.05, 0.68, 1.05, 'planter', 'grate', { finish: 'foliage', tone: 0.62 }),
    at(`${id}-trunk`, x, 1.75, z, 0.24, 1.85, 0.24, 'tree', 'dark', { finish: 'bark', tone: 0.42 }),
    at(`${id}-canopy-a`, x, 3.14, z, 1.75, 1.18, 1.62, 'tree', 'grate', { solid: false, finish: 'foliage', tone: 0.54 }),
    at(`${id}-canopy-b`, x + 0.22, 3.72, z - 0.14, 1.15, 0.62, 1.02, 'tree', 'grate', { solid: false, finish: 'foliage', tone: 0.66 }),
    at(`${id}-bloom-a`, x - 0.32, 1.34, z + 0.38, 0.16, 0.14, 0.14, 'trim', 'concrete', { solid: false, finish: 'ochre', tone: 0.82 }),
  ];
}

/** Blomkruka med buske (0,6 m hög, solid). */
function pot(id: string, x: number, z: number, finish: 'ochre' | 'teal' | 'red' = 'ochre'): MapBox[] {
  return [
    onFloor(`${id}-pot`, x, z, 0.46, 0.5, 0.46, 'planter', 'concrete', { finish, tone: 0.64 }),
    at(`${id}-bush`, x, 0.78, z, 0.66, 0.62, 0.66, 'planter', 'grate', { solid: false, finish: 'foliage', tone: 0.64 }),
    at(`${id}-bloom`, x + 0.12, 1.02, z - 0.1, 0.16, 0.16, 0.16, 'trim', 'concrete', { solid: false, finish: 'awningRed', tone: 0.82 }),
  ];
}

/** Murlampa på ringmuren: konsol, glaskupa och hatt. */
function perimeterLamp(id: string, wall: 'e' | 'w' | 's' | 'n', u: number, y: number): MapBox[] {
  const piece = (n: string, yy: number, along: number, h: number, out: number, role: MapBox['role'], extra: Extra): MapBox => {
    const x = wall === 'e' ? 47.9 - out / 2 : wall === 'w' ? -47.9 + out / 2 : u;
    const z = wall === 's' ? 47.9 - out / 2 : wall === 'n' ? -47.9 + out / 2 : u;
    return at(`${id}-${n}`, x, yy, z, wall === 'e' || wall === 'w' ? out : along, h, wall === 'e' || wall === 'w' ? along : out, role, 'metal', extra);
  };
  return [
    piece('bracket', y + 0.18, 0.08, 0.08, 0.42, 'trim', { solid: false, finish: 'iron', tone: 0.36 }),
    piece('lamp', y, 0.28, 0.34, 0.3, 'beacon', { solid: false }),
    piece('cap', y + 0.2, 0.38, 0.08, 0.38, 'trim', { solid: false, finish: 'iron', tone: 0.32 }),
  ];
}

/** Blomsterlåda hängande på ringmuren. */
function wallTrough(id: string, wall: 'e' | 'w' | 's' | 'n', u: number, y: number, finish: FinishKind = 'wood'): MapBox[] {
  const piece = (n: string, yy: number, along: number, h: number, out: number, role: MapBox['role'], extra: Extra): MapBox => {
    const x = wall === 'e' ? 47.88 - out / 2 : wall === 'w' ? -47.88 + out / 2 : u;
    const z = wall === 's' ? 47.88 - out / 2 : wall === 'n' ? -47.88 + out / 2 : u;
    return at(`${id}-${n}`, x, yy, z, wall === 'e' || wall === 'w' ? out : along, h, wall === 'e' || wall === 'w' ? along : out, role, 'concrete', extra);
  };
  return [
    piece('box', y, 1.6, 0.26, 0.34, 'trim', { solid: false, finish, tone: 0.6 }),
    piece('leaf-a', y + 0.2, 0.52, 0.3, 0.4, 'trim', { solid: false, finish: 'foliage', tone: 0.62 }),
    piece('leaf-b', y + 0.18, 0.5, 0.26, 0.38, 'trim', { solid: false, finish: 'foliage', tone: 0.7 }),
    piece('leaf-c', y + 0.2, 0.44, 0.28, 0.38, 'trim', { solid: false, finish: 'foliage', tone: 0.54 }),
    piece('bloom-a', y + 0.36, 0.16, 0.14, 0.2, 'trim', { solid: false, finish: 'awningRed', tone: 0.82 }),
    piece('bloom-b', y + 0.34, 0.16, 0.14, 0.2, 'trim', { solid: false, finish: 'ochre', tone: 0.84 }),
  ];
}

export const greenery: MapBox[] = [
  // --- Trädplanteringar på torgets flanker och längs kajen -------------------
  ...planterTree('plant-south-w', -11.5, 42.2, 0.6),
  ...planterTree('plant-south-e', 11.6, 42.2, 0.62),
  ...planterTree('plant-plaza-e', 18.8, 36.5, 0.62),
  ...planterTree('plant-pav-s', -35.8, 37.95, 0.6),
  ...planterTree('plant-quay-w', -19.5, -41.2, 0.58),
  ...planterTree('plant-quay-e', 19.5, -41.2, 0.62),
  ...planterSq('plant-east-1', 47.0, 18.5, 0.62),
  ...planterSq('plant-east-2', 47.0, -14.6, 0.6),
  ...planterSq('plant-west-1', -47.0, 12.0, 0.6),
  ...planterSq('plant-west-2', -47.0, 28.9, 0.64),
  ...planterSq('plant-court', -31.5, -41.6, 0.58),

  // --- Blomkrukor vid kiosker och dörrar -------------------------------------
  ...pot('pot-kiosk-w-1', -15.9, 32.4, 'ochre'),
  ...pot('pot-kiosk-w-2', -15.9, 34.3, 'teal'),
  ...pot('pot-pav-n-1', -36.6, 22.35, 'ochre'),
  ...pot('pot-pav-n-2', -23.9, 22.35, 'teal'),
  ...pot('pot-tower-n-1', 25.3, 23.4, 'ochre'),
  ...pot('pot-tower-n-2', 37.1, 23.4, 'teal'),
  ...pot('pot-workshop-s-1', 21.6, -21.0, 'ochre'),
  ...pot('pot-workshop-s-2', 40.7, -21.0, 'red'),

  // --- Klätterväxter och buskage längs fasader (ren dekor) -------------------
  decor('ivy-hotel-w', -39.24, 2.5, -37.1, 0.09, 4.4, 1.7, 'foliage', { tone: 0.5 }),
  decor('ivy-hotel-w-2', -39.24, 1.4, -36.0, 0.13, 2.2, 0.9, 'foliage', { tone: 0.6 }),
  decor('ivy-hotel-e', -19.77, 2.3, -23.7, 0.09, 3.8, 1.1, 'foliage', { tone: 0.52 }),
  decor('ivy-shop-n', 39.7, 2.7, -39.25, 2.4, 4.9, 0.09, 'foliage', { tone: 0.48 }),
  decor('ivy-shop-n-2', 21.0, 1.7, -39.25, 1.4, 2.8, 0.11, 'foliage', { tone: 0.58 }),
  decor('ivy-tower-s', 37.0, 2.4, 38.28, 1.7, 4.0, 0.09, 'foliage', { tone: 0.5 }),
  decor('ivy-tower-w', 23.78, 2.1, 36.9, 0.09, 3.1, 1.2, 'foliage', { tone: 0.56 }),
  decor('ivy-pav-n', -22.9, 2.4, 22.78, 1.2, 3.4, 0.09, 'foliage', { tone: 0.52 }),
  decor('ivy-pav-s', -36.9, 2.0, 37.26, 1.3, 3.0, 0.09, 'foliage', { tone: 0.56 }),
  // --- Klätterväxter på ringmurarna (skala, grönska och färgfläckar) ---------
  decor('ivy-wall-e1', 47.93, 2.8, 8.5, 0.09, 4.6, 2.6, 'foliage', { tone: 0.5 }),
  decor('ivy-wall-e2', 47.93, 2.4, 21.8, 0.09, 3.8, 2.0, 'foliage', { tone: 0.58 }),
  decor('ivy-wall-e3', 47.93, 2.9, 37.6, 0.09, 4.8, 2.8, 'foliage', { tone: 0.46 }),
  decor('ivy-wall-w1', -47.93, 2.6, 2.2, 0.09, 4.0, 2.2, 'foliage', { tone: 0.54 }),
  decor('ivy-wall-w2', -47.93, 2.8, 17.6, 0.09, 4.4, 2.6, 'foliage', { tone: 0.48 }),
  decor('ivy-wall-w3', -47.93, 2.5, 33.0, 0.09, 3.8, 2.2, 'foliage', { tone: 0.56 }),
  decor('ivy-wall-s1', -13.6, 2.8, 47.93, 2.6, 4.4, 0.09, 'foliage', { tone: 0.52 }),
  decor('ivy-wall-s2', 20.8, 2.9, 47.93, 2.4, 4.6, 0.09, 'foliage', { tone: 0.48 }),
  decor('ivy-wall-s3', -36.6, 2.6, 47.93, 2.2, 4.0, 0.09, 'foliage', { tone: 0.56 }),
  decor('ivy-wall-s4', 39.4, 2.6, 47.93, 2.0, 3.8, 0.09, 'foliage', { tone: 0.52 }),
  // Norra murgrönan är flyttad till de kvarvarande pirerna (x -50..-32 och
  // 32..50) och väntar på rätt sida om skyltar, elskåp och konduktörer.
  decor('ivy-wall-n1', -39.7, 2.8, -47.93, 2.4, 4.2, 0.09, 'foliage', { tone: 0.5 }),
  decor('ivy-wall-n2', 35.25, 2.8, -47.93, 1.7, 4.0, 0.09, 'foliage', { tone: 0.54 }),
  decor('ivy-wall-n3', -35.7, 2.5, -47.93, 1.8, 3.2, 0.09, 'foliage', { tone: 0.58 }),
  decor('ivy-wall-n4', -43.4, 2.6, -47.93, 2.0, 3.6, 0.09, 'foliage', { tone: 0.52 }),
  decor('ivy-wall-n5', -47.0, 4.25, -47.93, 2.0, 1.8, 0.09, 'foliage', { tone: 0.54 }),
  decor('ivy-wall-n6', 46.0, 4.1, -47.93, 1.6, 2.0, 0.09, 'foliage', { tone: 0.58 }),

  // --- Murlampor och blomsterlådor längs ringmurarna -------------------------
  ...perimeterLamp('wl-wall-e1', 'e', 12.5, 3.6),
  ...perimeterLamp('wl-wall-e2', 'e', 30.5, 3.6),
  ...perimeterLamp('wl-wall-w1', 'w', 8.5, 3.6),
  ...perimeterLamp('wl-wall-w2', 'w', -16.5, 3.6),
  ...perimeterLamp('wl-wall-s1', 's', -17.0, 3.8),
  ...perimeterLamp('wl-wall-s2', 's', 17.4, 3.8),
  ...perimeterLamp('wl-wall-n1', 'n', -43.3, 3.9),
  ...perimeterLamp('wl-wall-n2', 'n', 43.3, 3.9),
  ...wallTrough('trough-s-w', 's', -18.6, 2.9, 'wood'),
  ...wallTrough('trough-s-e', 's', 18.6, 2.9, 'wood'),
  ...wallTrough('trough-s-w2', 's', -31.0, 2.9, 'teal'),
  ...wallTrough('trough-e-1', 'e', 17.2, 2.8, 'wood'),
  ...wallTrough('trough-e-2', 'e', 26.4, 2.8, 'ochre'),
  ...wallTrough('trough-w-1', 'w', 10.8, 2.8, 'teal'),
  ...wallTrough('trough-w-2', 'w', 22.4, 2.8, 'wood'),
  ...wallTrough('trough-n-1', 'n', -35.8, 2.82, 'teal'),
  ...wallTrough('trough-n-2', 'n', 35.8, 2.82, 'wood'),

  // Låga buskar vid socklarna (dekor, utan kollision).
  ...[[-28.6, 37.3], [-23.2, 37.3], [16.6, 42.2], [-17.4, 42.4]].flatMap(([x, z], i): MapBox[] => [
    at(`shrub-${i}-a`, x, 0.38, z, 0.95, 0.72, 0.8, 'trim', 'grate', { solid: false, finish: 'foliage', tone: 0.54 }),
    at(`shrub-${i}-b`, x + 0.5, 0.3, z + 0.24, 0.7, 0.56, 0.62, 'trim', 'grate', { solid: false, finish: 'foliage', tone: 0.64 }),
    at(`shrub-${i}-c`, x - 0.46, 0.28, z - 0.2, 0.62, 0.5, 0.56, 'trim', 'grate', { solid: false, finish: 'foliage', tone: 0.48 }),
  ]),
];
