import type { FinishKind, MapBox } from '../../types';
import { at, decor, lamp, onFloor, type Extra } from './helpers';

/**
 * Gatmöblering och "levande gator": lyktstolpar, bänkar, soptunnor, sandlådor,
 * uteserveringar, kiosker, dumpstrar, cykelställ och sandsäcksbarrikader.
 * Solida delar är utplacerade utanför waypoint-nät, dörrar och spawns.
 */

type Axis = 'x' | 'z';

/** Gatlykta med arm, glob och valfri banderoll. 4,6 m hög. */
export function streetLamp(
  id: string,
  x: number,
  z: number,
  armAxis: Axis,
  armDir: 1 | -1,
  opts: { height?: number; tone?: number } = {},
): MapBox[] {
  const h = opts.height ?? 4.6;
  const tone = opts.tone ?? 0.44;
  const hx = x + (armAxis === 'x' ? armDir * 0.66 : 0);
  const hz = z + (armAxis === 'z' ? armDir * 0.66 : 0);
  return [
    onFloor(`${id}-base`, x, z, 0.44, 0.66, 0.44, 'pillar', 'metal', { finish: 'iron', tone: 0.38 }),
    at(`${id}-post`, x, 0.66 + (h - 0.66) / 2, z, 0.15, h - 0.66, 0.15, 'pillar', 'metal', { finish: 'iron', tone }),
    at(`${id}-collar`, x, 0.78, z, 0.26, 0.14, 0.26, 'trim', 'metal', { solid: false, finish: 'bronze', tone: 0.62 }),
    at(`${id}-arm`, x + (armAxis === 'x' ? armDir * 0.3 : 0), h - 0.03, z + (armAxis === 'z' ? armDir * 0.3 : 0),
      armAxis === 'x' ? 0.6 : 0.09, 0.09, armAxis === 'z' ? 0.6 : 0.09, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.4 }),
    at(`${id}-brace`, x + (armAxis === 'x' ? armDir * 0.2 : 0), h - 0.2, z + (armAxis === 'z' ? armDir * 0.2 : 0),
      armAxis === 'x' ? 0.5 : 0.05, 0.05, armAxis === 'z' ? 0.5 : 0.05, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.36 }),
    at(`${id}-hood`, hx, h - 0.14, hz, 0.44, 0.16, 0.44, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.36 }),
    lamp(`${id}-globe`, hx, h - 0.3, hz, 0.34, 0.24, 0.34),
    at(`${id}-finial`, x, h + 0.1, z, 0.08, 0.22, 0.08, 'trim', 'metal', { solid: false, finish: 'bronze', tone: 0.56 }),
  ];
}

/** Bänk med träribbor och smidesben. Ryggstödet sitter på `back`-sidan. */
export function bench(id: string, x: number, z: number, axis: Axis, back: 1 | -1): MapBox[] {
  const b = (n: string, y: number, len: number, h: number, dep: number, role: MapBox['role'], extra: Extra): MapBox =>
    at(`${id}-${n}`, x, y, z, axis === 'x' ? len : dep, h, axis === 'x' ? dep : len, role, 'metal', extra);
  const off = back * 0.25;
  return [
    b('seat', 0.46, 1.9, 0.1, 0.56, 'bench', { finish: 'wood', tone: 0.62 }),
    b('back', 0.74, 1.9, 0.42, 0.09, 'bench', { solid: false, finish: 'wood', tone: 0.54 }),
    b('rail', 0.9, 1.94, 0.07, 0.12, 'trim', { solid: false, finish: 'iron', tone: 0.36 }),
    ...[-0.78, 0.78].flatMap((u, i): MapBox[] => {
      const px = axis === 'x' ? x + u : x + off;
      const pz = axis === 'x' ? z + off : z + u;
      const lx = axis === 'x' ? px : x - 0.19;
      const lz = axis === 'x' ? z - 0.19 : pz;
      const rx = axis === 'x' ? px : x + 0.19;
      const rz = axis === 'x' ? z + 0.19 : pz;
      return [
        at(`${id}-leg-${i}a`, lx, 0.2, lz, axis === 'x' ? 0.08 : 0.42, 0.4, axis === 'x' ? 0.42 : 0.08, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.32 }),
        at(`${id}-leg-${i}b`, rx, 0.2, rz, axis === 'x' ? 0.08 : 0.42, 0.4, axis === 'x' ? 0.42 : 0.08, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.32 }),
        at(`${id}-upright-${i}`, px, 0.68, pz, 0.07, 0.5, 0.07, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.34 }),
      ];
    }),
  ];
}

/** Soptunna med lock och fot. */
export function bin(id: string, x: number, z: number, finish: FinishKind = 'teal', tone = 0.5): MapBox[] {
  return [
    onFloor(`${id}-body`, x, z, 0.46, 0.86, 0.46, 'bollard', 'metal', { finish, tone }),
    at(`${id}-lid`, x, 0.9, z, 0.54, 0.1, 0.54, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.38 }),
    at(`${id}-slot`, x, 0.66, z + 0.235, 0.3, 0.12, 0.03, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.16 }),
  ];
}

/** Lekfull sandlåda med träram, sand, hink och spade. 3,4 × 2,4 m. */
export function sandbox(id: string, x: number, z: number): MapBox[] {
  const frame: MapBox[] = [
    at(`${id}-rim-n`, x, 0.24, z - 1.12, 3.4, 0.46, 0.2, 'planter', 'concrete', { finish: 'wood', tone: 0.64 }),
    at(`${id}-rim-s`, x, 0.24, z + 1.12, 3.4, 0.46, 0.2, 'planter', 'concrete', { finish: 'wood', tone: 0.62 }),
    at(`${id}-rim-w`, x - 1.62, 0.24, z, 0.2, 0.46, 2.04, 'planter', 'concrete', { finish: 'wood', tone: 0.6 }),
    at(`${id}-rim-e`, x + 1.62, 0.24, z, 0.2, 0.46, 2.04, 'planter', 'concrete', { finish: 'wood', tone: 0.66 }),
  ];
  return [
    ...frame,
    at(`${id}-sand`, x, 0.12, z, 3.04, 0.18, 2.04, 'trim', 'concrete', { solid: false, finish: 'ochre', tone: 0.86 }),
    at(`${id}-castle`, x - 0.55, 0.28, z - 0.2, 0.42, 0.3, 0.42, 'trim', 'concrete', { solid: false, finish: 'trimStone', tone: 0.9 }),
    at(`${id}-castle-top`, x - 0.55, 0.48, z - 0.2, 0.22, 0.16, 0.22, 'trim', 'concrete', { solid: false, finish: 'trimStone', tone: 0.84 }),
    at(`${id}-bucket`, x + 0.72, 0.3, z + 0.3, 0.26, 0.26, 0.26, 'trim', 'metal', { solid: false, finish: 'teal', tone: 0.72 }),
    at(`${id}-bucket-rim`, x + 0.72, 0.45, z + 0.3, 0.3, 0.05, 0.3, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.76 }),
    at(`${id}-spade`, x + 0.2, 0.3, z + 0.62, 0.06, 0.05, 0.62, 'trim', 'metal', { solid: false, finish: 'ochre', tone: 0.7 }),
    at(`${id}-spade-grip`, x + 0.2, 0.36, z + 0.9, 0.18, 0.1, 0.06, 'trim', 'metal', { solid: false, finish: 'ochre', tone: 0.62 }),
    at(`${id}-ball`, x + 0.1, 0.3, z - 0.55, 0.26, 0.26, 0.26, 'trim', 'metal', { solid: false, finish: 'awningRed', tone: 0.78 }),
  ];
}

/** Uteservering: bord, två stolar och parasoll i markisväv. */
export function cafeSet(id: string, x: number, z: number, fabric: FinishKind, poleTone = 0.5): MapBox[] {
  return [
    // Bord
    onFloor(`${id}-table-leg`, x, z, 0.12, 0.7, 0.12, 'bollard', 'metal', { finish: 'iron', tone: 0.36 }),
    at(`${id}-table-top`, x, 0.72, z, 0.92, 0.07, 0.92, 'cover', 'concrete', { finish: 'wood', tone: 0.68 }),
    at(`${id}-table-foot`, x, 0.06, z, 0.56, 0.08, 0.56, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.32 }),
    at(`${id}-cup`, x + 0.18, 0.81, z - 0.12, 0.1, 0.12, 0.1, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.84 }),
    at(`${id}-menu`, x - 0.2, 0.78, z + 0.1, 0.26, 0.06, 0.34, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.7 }),
    // Stolar
    ...[-1, 1].flatMap((side, i): MapBox[] => [
      at(`${id}-chair-${i}-seat`, x + side * 0.82, 0.45, z + 0.05, 0.46, 0.08, 0.46, 'bench', 'metal', { finish: 'wood', tone: 0.56 }),
      at(`${id}-chair-${i}-back`, x + side * 1.02, 0.72, z + 0.05, 0.07, 0.48, 0.46, 'bench', 'metal', { solid: false, finish: 'iron', tone: 0.38 }),
      at(`${id}-chair-${i}-leg`, x + side * 0.82, 0.2, z + 0.05, 0.3, 0.42, 0.3, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.34 }),
    ]),
    // Parasoll: stång, korsade dukar och frans.
    at(`${id}-pole`, x, 1.55, z, 0.06, 2.9, 0.06, 'trim', 'metal', { solid: false, finish: 'wood', tone: poleTone }),
    at(`${id}-canopy-a`, x, 2.94, z, 2.35, 0.09, 1.5, 'awning', 'concrete', { solid: false, finish: fabric, tone: 0.74 }),
    at(`${id}-canopy-b`, x, 2.95, z, 1.5, 0.1, 2.35, 'awning', 'concrete', { solid: false, finish: fabric, tone: 0.7 }),
    at(`${id}-canopy-top`, x, 3.02, z, 0.5, 0.08, 0.5, 'awning', 'concrete', { solid: false, finish: 'ochre', tone: 0.62 }),
    at(`${id}-valance`, x, 2.82, z, 2.3, 0.2, 2.3, 'awning', 'concrete', { solid: false, finish: fabric, tone: 0.58 }),
  ];
}

/** Liten kiosk/glassbod med disk, tak och skylt. Öppning mot `facing`. */
export function kiosk(id: string, x: number, z: number, facing: 'e' | 'w' | 'n' | 's', fabric: FinishKind): MapBox[] {
  const dx = facing === 'e' ? 1 : facing === 'w' ? -1 : 0;
  const dz = facing === 's' ? 1 : facing === 'n' ? -1 : 0;
  const xAxis = dx !== 0;
  const long = 2.8;
  const deep = 1.9;
  return [
    // Disk och stomme
    at(`${id}-base`, x, 0.55, z, long, 1.08, deep, 'cover', 'concrete', { finish: 'wood', tone: 0.6 }),
    at(`${id}-counter`, x, 1.12, z, long + 0.16, 0.1, deep + 0.16, 'trim', 'concrete', { solid: false, finish: 'wood', tone: 0.72 }),
    // Hörnstolpar
    ...[-1, 1].flatMap((a) => [-1, 1].map((b): MapBox =>
      onFloor(`${id}-post-${a}-${b}`, x + a * (long / 2 - 0.08), z + b * (deep / 2 - 0.08), 0.13, 2.72, 0.13, 'pillar', 'metal', { finish: 'iron', tone: 0.46 }))),
    // Tak och markis
    at(`${id}-roof`, x, 2.78, z, long + 0.6, 0.14, deep + 0.6, 'awning', 'concrete', { solid: false, finish: fabric, tone: 0.72 }),
    at(`${id}-valance`, x + dx * (long / 2 + 0.22), 2.62, z + dz * (deep / 2 + 0.22),
      xAxis ? 0.08 : long + 0.5, 0.28, xAxis ? deep + 0.5 : 0.08, 'awning', 'concrete', { solid: false, finish: fabric, tone: 0.58 }),
    at(`${id}-sign`, x + dx * (long / 2 + 0.06), 2.5, z + dz * (deep / 2 + 0.06),
      xAxis ? 0.08 : 1.8, 0.32, xAxis ? 1.8 : 0.08, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.3 }),
    // Varor och detaljer på disken
    at(`${id}-jar-a`, x - 0.6, 1.26, z - dz * 0.3, 0.26, 0.24, 0.26, 'trim', 'metal', { solid: false, finish: 'awningRed', tone: 0.7 }),
    at(`${id}-jar-b`, x - 0.2, 1.24, z - dz * 0.3, 0.22, 0.2, 0.22, 'trim', 'metal', { solid: false, finish: 'ochre', tone: 0.76 }),
    at(`${id}-tray`, x + 0.5, 1.22, z + dz * 0.2, 0.6, 0.08, 0.42, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.78 }),
    at(`${id}-shutter`, x, 1.72, z - dz * (deep / 2 + 0.03), xAxis ? 2.2 : 0.06, 0.72, xAxis ? 0.06 : 2.2, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.34 }),
    lamp(`${id}-lamp`, x + dx * (long / 2 + 0.34), 2.42, z + dz * (deep / 2 + 0.34), 0.28, 0.2, 0.28),
  ];
}

/** Sandsäcksbarrikad: staplade påsar (solida) i 1–3 rader. */
export function sandbags(id: string, x: number, z: number, axis: Axis, count: number, rows = 3): MapBox[] {
  const out: MapBox[] = [];
  for (let row = 0; row < rows; row++) {
    const n = row % 2 === 0 ? count : count - 1;
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 0.62 + (row % 2 === 0 ? 0 : 0);
      const px = axis === 'x' ? x + u : x + (row % 2 === 0 ? 0 : 0.03);
      const pz = axis === 'x' ? z + (row % 2 === 0 ? 0 : 0.03) : z + u;
      out.push(at(`${id}-${row}-${i}`, px, 0.17 + row * 0.33, pz,
        axis === 'x' ? 0.6 : 0.42, 0.35, axis === 'x' ? 0.42 : 0.6, 'cover', 'concrete',
        { finish: 'trimStone', tone: 0.58 + ((i + row) % 3) * 0.06 }));
    }
  }
  return out;
}

/** Varningsstolpe med blinkande markör (beacon-lampa) bredvid barrikader. */
export function warningPost(id: string, x: number, z: number, tone = 0.42): MapBox[] {
  return [
    onFloor(`${id}-foot`, x, z, 0.42, 0.2, 0.42, 'bollard', 'metal', { finish: 'iron', tone: 0.34 }),
    onFloor(`${id}-post`, x, z, 0.12, 1.5, 0.12, 'pillar', 'metal', { finish: 'iron', tone }),
    at(`${id}-band`, x, 0.95, z, 0.2, 0.12, 0.2, 'trim', 'metal', { solid: false, finish: 'ochre', tone: 0.78 }),
    lamp(`${id}-lamp`, x, 1.66, z, 0.26, 0.26, 0.26),
  ];
}

/** Containerlik dumpster med lock och gångjärn. 2,0 × 1,2 m. */
export function dumpster(id: string, x: number, z: number, axis: Axis, finish: FinishKind, open = false): MapBox[] {
  const w = axis === 'x' ? 2.0 : 1.14;
  const d = axis === 'x' ? 1.14 : 2.0;
  return [
    at(`${id}-body`, x, 0.7, z, w, 1.16, d, 'cover', 'metal', { finish, tone: 0.48 }),
    at(`${id}-rim`, x, 1.3, z, w + 0.08, 0.1, d + 0.08, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.34 }),
    at(`${id}-lid`, x, open ? 1.52 : 1.38, z + (open ? -0.2 : 0), w + 0.04, 0.08, d + 0.04, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.4 }),
    at(`${id}-stripe`, axis === 'x' ? x : x + w / 2 + 0.012, 0.84, axis === 'x' ? z + d / 2 + 0.012 : z,
      axis === 'x' ? 1.7 : 0.024, 0.18, axis === 'x' ? 0.024 : 1.7, 'trim', 'metal', { solid: false, finish: 'ochre', tone: 0.7 }),
    at(`${id}-mouth-l`, x - (axis === 'x' ? 0.5 : 0), 0.42, z - (axis === 'z' ? 0.5 : 0), axis === 'x' ? 0.08 : 0.05, 0.08, axis === 'x' ? 0.05 : 0.08, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.22 }),
    at(`${id}-mouth-r`, x + (axis === 'x' ? 0.5 : 0), 0.42, z + (axis === 'z' ? 0.5 : 0), axis === 'x' ? 0.08 : 0.05, 0.08, axis === 'x' ? 0.05 : 0.08, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.22 }),
  ];
}

/** Cykelställ: fyra byglar i ett led. */
export function bikeRack(id: string, x: number, z: number, axis: Axis): MapBox[] {
  const out: MapBox[] = [];
  for (let i = 0; i < 4; i++) {
    const u = -0.72 + i * 0.48;
    const px = axis === 'x' ? x + u : x;
    const pz = axis === 'x' ? z : z + u;
    out.push(onFloor(`${id}-hoop-${i}`, px, pz, 0.06, 0.86, axis === 'x' ? 0.42 : 0.06, 'rail', 'metal', { finish: 'iron', tone: 0.42 }));
    out.push(onFloor(`${id}-hoop2-${i}`, px, pz, 0.06, 0.86, axis === 'x' ? 0.06 : 0.42, 'rail', 'metal', { finish: 'iron', tone: 0.42 }));
  }
  out.push(decor(`${id}-rail-a`, x, 0.86, z, axis === 'x' ? 1.62 : 0.07, 0.07, axis === 'x' ? 0.07 : 1.62, 'iron', { tone: 0.46 }));
  return out;
}

/** Gatans alla lösören, i en lista. */
export const furniture: MapBox[] = [
  // --- Gatlyktor (varma pooler i atmosfären) --------------------------------
  ...streetLamp('slamp-plaza-w', -11.2, 26.6, 'x', 1),
  ...streetLamp('slamp-plaza-e', 11.4, 29.4, 'x', -1),
  ...streetLamp('slamp-south-w', -22.2, 40.6, 'z', 1),
  ...streetLamp('slamp-south-e', 22.2, 40.6, 'z', 1),
  ...streetLamp('slamp-east-n', 41.2, 8.0, 'x', 1),
  ...streetLamp('slamp-east-s', 40.9, 27.0, 'x', 1),
  ...streetLamp('slamp-west-n', -41.3, 21.5, 'x', -1),
  ...streetLamp('slamp-west-s', -41.3, -4.6, 'x', -1),
  ...streetLamp('slamp-north-w', -10.6, -40.2, 'z', -1),
  ...streetLamp('slamp-north-e', 10.6, -40.2, 'z', -1),
  ...streetLamp('slamp-court', -44.2, -40.6, 'z', -1, { height: 4.0 }),

  // --- Bänkar, soptunnor -----------------------------------------------------
  ...bench('bench-plaza-sw', -13.4, 35.6, 'x', 1),
  ...bench('bench-plaza-se', 13.4, 35.5, 'x', 1),
  ...bench('bench-quay-w', -15.0, -43.6, 'x', 1),
  ...bench('bench-quay-e', 15.6, -43.6, 'x', 1),
  ...bench('bench-east', 47.08, 10.2, 'z', 1),
  ...bench('bench-west', -47.08, 23.6, 'z', -1),
  ...bench('bench-sandbox', -12.9, 25.8, 'z', 1),
  ...bench('bench-court', -36.6, -40.2, 'x', -1),
  ...bin('bin-plaza-sw', -11.8, 35.9, 'teal'),
  ...bin('bin-plaza-se', 10.4, 36.9, 'iron', 0.44),
  ...bin('bin-east', 46.6, 12.9, 'teal', 0.54),
  ...bin('bin-quay', -11.9, -44.3, 'iron', 0.44),
  ...bin('bin-court', -38.4, -40.4, 'teal', 0.52),

  // --- Sandlådor på torgets båda flanker -------------------------------------
  ...sandbox('sandbox-w', -16.6, 25.8),
  ...sandbox('sandbox-e', 12.6, 25.0),

  // --- Uteserveringar ---------------------------------------------------------
  ...cafeSet('cafe-w1', -14.6, 30.3, 'awningOchre'),
  ...cafeSet('cafe-w2', -12.9, 32.4, 'awningRed'),
  ...cafeSet('cafe-e1', 17.0, 27.8, 'awningTeal'),
  ...cafeSet('cafe-e2', 18.3, 29.6, 'awningOchre'),

  // --- Kiosker ----------------------------------------------------------------
  ...kiosk('kiosk-w', -17.8, 33.3, 'e', 'awningOchre'),
  ...kiosk('kiosk-quay', 12.6, -42.0, 's', 'awningTeal'),

  // --- Barrikader och varningsljus (södra övergången, porten, kajen, öst) ----
  ...sandbags('sbag-s-w', -6.9, 41.9, 'x', 4, 3),
  ...sandbags('sbag-s-e', 6.9, 41.9, 'x', 4, 3),
  ...warningPost('warn-s-w', -8.3, 41.8),
  ...warningPost('warn-s-e', 8.3, 41.8),
  ...sandbags('sbag-gate-w', -5.9, -16.6, 'z', 3, 3),
  ...sandbags('sbag-gate-e', 5.9, -16.6, 'z', 3, 3),
  ...sandbags('sbag-quay-w', -8.3, -41.3, 'x', 4, 3),
  ...sandbags('sbag-quay-e', 8.3, -41.3, 'x', 4, 3),
  ...warningPost('warn-quay-w', -9.9, -40.4),
  ...warningPost('warn-quay-e', 9.9, -40.4),
  ...sandbags('sbag-east', 7.3, 24.6, 'z', 3, 2),

  // --- Dumpstrar, pallar och bråte --------------------------------------------
  ...dumpster('dump-hotel', -18.25, -25.6, 'z', 'containerTeal'),
  ...dumpster('dump-court', -41.7, -40.8, 'x', 'containerOchre', true),
  ...dumpster('dump-south', -24.0, 41.5, 'x', 'containerTeal'),
  at('pallet-a', -43.35, 0.07, -43.05, 1.2, 0.14, 1.0, 'cover', 'metal', { finish: 'wood', tone: 0.52 }),
  at('pallet-b', -43.35, 0.2, -43.05, 1.15, 0.12, 0.95, 'cover', 'metal', { finish: 'wood', tone: 0.58 }),
  at('pallet-c', -43.35, 0.32, -43.05, 1.1, 0.12, 0.9, 'cover', 'metal', { finish: 'wood', tone: 0.46 }),
  onFloor('pallet-court-a', -36.0, -43.1, 1.2, 0.14, 1.0, 'cover', 'metal', { finish: 'wood', tone: 0.5 }),
  onFloor('pallet-court-b', -36.05, -43.05, 1.1, 0.12, 0.9, 'cover', 'metal', { finish: 'wood', tone: 0.58 }),
  at('crate-court-a', -36.0, 0.66, -43.1, 0.8, 0.8, 0.8, 'crate', 'metal', { finish: 'crate', tone: 0.52 }),
  at('crate-court-b', -36.1, 1.34, -43.12, 0.62, 0.56, 0.62, 'crate', 'metal', { finish: 'crate', tone: 0.64 }),
  ...dumpsterLessCrates(),
  ...bikeRack('bike-rack-w', -16.2, 36.7, 'x'),
  // Svetsbord utanför verkstadens sydvästra hörn (gnistor i world-life).
  onFloor('weld-bench', 18.4, -23.0, 0.9, 0.8, 0.7, 'cover', 'metal', { finish: 'iron', tone: 0.4 }),
  at('weld-bench-top', 18.4, 0.84, -23.0, 0.95, 0.08, 0.75, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.32 }),
  at('weld-arc', 18.45, 0.98, -23.0, 0.16, 0.2, 0.16, 'beacon', 'hazard', { solid: false }),
  decor('weld-cylinder', 18.62, 0.45, -23.32, 0.26, 0.9, 0.26, 'iron', { tone: 0.44 }),
  // Eldtunna i hotellets bakgård (rök, glöd och varmt ljus).
  onFloor('fire-drum', -40.4, -43.9, 0.62, 0.92, 0.62, 'bollard', 'metal', { finish: 'iron', tone: 0.3 }),
  decor('fire-drum-rim', -40.4, 0.94, -43.9, 0.7, 0.08, 0.7, 'iron', { tone: 0.42 }),
  at('fire-drum-glow', -40.4, 0.97, -43.9, 0.5, 0.1, 0.5, 'beacon', 'hazard', { solid: false }),
  decor('fire-drum-log-a', -40.4, 1.0, -43.9, 0.5, 0.1, 0.14, 'wood', { tone: 0.3 }),

  // --- Tidningsboxar och småsaker vid bänkarna --------------------------------
  ...[-1, 1].flatMap((s, i): MapBox[] => [
    onFloor(`newsbox-${i}`, -12.6 + s * 0.52, 36.9, 0.44, 0.98, 0.42, 'bollard', 'metal', { finish: i === 0 ? 'red' : 'teal', tone: 0.62 }),
    at(`newsbox-${i}-slot`, -12.6 + s * 0.52, 0.72, 37.125, 0.3, 0.26, 0.03, 'trim', 'metal', { solid: false, finish: 'glass', tone: 0.6 }),
  ]),
];

/** Tre lastpallar med gods vid hotellets lastpocket (osolid bråte). */
function dumpsterLessCrates(): MapBox[] {
  return [
    onFloor('loose-crate-1', -45.3, -41.7, 0.8, 0.8, 0.8, 'crate', 'metal', { finish: 'crate', tone: 0.5 }),
    onFloor('loose-crate-2', -44.7, -40.9, 0.62, 0.56, 0.62, 'crate', 'metal', { finish: 'crate', tone: 0.62 }),
    onFloor('loose-tarp', -15.6, 36.8, 1.4, 0.12, 1.1, 'trim', 'concrete', { finish: 'awningTeal', tone: 0.5 }),
  ];
}
