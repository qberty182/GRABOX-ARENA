import type { FinishKind, MapBox } from '../../types';
import { at, decor, onFloor, railing } from './helpers';
import { awning } from './shell';

/**
 * Arkitektonisk detaljrikedom: balkonger, brandtrappa, skorstenar, takkupor,
 * takfönster, vattentank, stuprör, vägglyktor och extra markiser.
 * Allt utom balkongdäck och brandtrappa ligger utanför kollisionsytan; de
 * solida delarna ligger högre än 1,8 m och påverkar därför inte waypoints.
 */

/** Balkong på en fasad: däck, konsoler, räcke och en blomlåda. zFace = yttervägg. */
function balcony(id: string, x: number, zFace: number, out: 1 | -1, y: number, width: number, depth: number, frame: FinishKind): MapBox[] {
  const zc = zFace + out * (depth / 2);
  const zFront = zFace + out * (depth - 0.08);
  const baseY = y + 0.06;
  return [
    at(`${id}-deck`, x, y, zc, width, 0.13, depth, 'deck', 'concrete', { finish: 'wood', tone: 0.64 }),
    at(`${id}-edge`, x, y + 0.02, zFace + out * (depth - 0.04), width + 0.06, 0.2, 0.1, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.4 }),
    ...[-1, 1].flatMap((s, i): MapBox[] => [
      at(`${id}-bracket-${i}`, x + s * (width / 2 - 0.24), y - 0.32, zFace + out * 0.34, 0.11, 0.62, 0.62, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.36 }),
      at(`${id}-bracket2-${i}`, x + s * (width / 2 - 0.24), y - 0.62, zFace + out * 0.16, 0.1, 0.3, 0.26, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.32 }),
    ]),
    ...railing(`${id}-rail-front`, 'x', zFront, x - width / 2 + 0.08, x + width / 2 - 0.08, baseY, frame, 0.92),
    ...railing(`${id}-rail-l`, 'z', x - width / 2 + 0.06, zFace + out * 0.12, zFront, baseY, frame, 0.92),
    ...railing(`${id}-rail-r`, 'z', x + width / 2 - 0.06, zFace + out * 0.12, zFront, baseY, frame, 0.92),
    at(`${id}-planter`, x - width * 0.24, y + 0.06, zFront - out * 0.12, 0.9, 0.26, 0.32, 'trim', 'concrete', { solid: false, finish: 'wood', tone: 0.58 }),
    at(`${id}-foliage`, x - width * 0.24, y + 0.3, zFront - out * 0.12, 1.0, 0.28, 0.34, 'trim', 'concrete', { solid: false, finish: 'foliage', tone: 0.64 }),
    at(`${id}-bloom-a`, x - width * 0.24 - 0.24, y + 0.42, zFront - out * 0.12, 0.14, 0.14, 0.16, 'trim', 'concrete', { solid: false, finish: 'awningRed', tone: 0.8 }),
    at(`${id}-bloom-b`, x - width * 0.24 + 0.22, y + 0.42, zFront - out * 0.12, 0.14, 0.14, 0.16, 'trim', 'concrete', { solid: false, finish: 'ochre', tone: 0.82 }),
  ];
}

/** Brandtrappa på hotellets västra gavel: landning, trappsteg, räcken och stege. */
function fireEscape(): MapBox[] {
  const wx = -39.18;
  const out: MapBox[] = [];
  // Landning i höjd med övervåningen.
  out.push(at('fire-deck-1', wx - 0.5, 3.3, -33.0, 0.96, 0.1, 2.6, 'deck', 'metal', { finish: 'iron', tone: 0.38 }));
  for (let i = 0; i < 6; i++) out.push(decor(`fire-grate-${i}`, wx - 0.86, 3.36, -34.15 + i * 0.46, 0.16, 0.04, 0.08, 'iron', { tone: 0.56 }));
  out.push(...railing('fire-rail-1', 'z', wx - 0.98, -34.3, -31.7, 3.36, 'iron', 1.0));
  out.push(...railing('fire-rail-2', 'x', -34.3, wx - 0.98, wx - 0.04, 3.36, 'iron', 1.0));
  out.push(...railing('fire-rail-3', 'x', -31.7, wx - 0.98, wx - 0.04, 3.36, 'iron', 1.0));
  // Trappa upp mot taket: 10 steg längs norra kanten.
  for (let i = 0; i < 10; i++) {
    const top = 3.44 + 0.3 * (i + 1);
    out.push(at(`fire-step-${i}`, wx - 0.52, top - 0.08, -34.05 - i * 0.19, 0.82, 0.15, 0.2, 'stair', 'metal', { finish: 'iron', tone: 0.42 + (i % 2) * 0.05 }));
  }
  // Övre landning vid takfoten.
  out.push(at('fire-deck-2', wx - 0.42, 6.44, -35.1, 0.86, 0.09, 2.3, 'deck', 'metal', { finish: 'iron', tone: 0.4 }));
  out.push(...railing('fire-rail-4', 'z', wx - 0.84, -36.2, -34.0, 6.49, 'iron', 0.95));
  out.push(...railing('fire-rail-5', 'x', -36.2, wx - 0.84, wx - 0.04, 6.49, 'iron', 0.95));
  out.push(...railing('fire-rail-6', 'x', -34.0, wx - 0.84, wx - 0.04, 6.49, 'iron', 0.95));
  // Nedfällbar stege från landningen.
  for (const z of [-32.34, -31.82]) {
    out.push(decor(`fire-ladder-rail-${z}`, wx - 0.36, 1.92, z, 0.07, 2.72, 0.06, 'iron', { tone: 0.44 }));
  }
  for (let i = 0; i < 8; i++) {
    out.push(decor(`fire-ladder-rung-${i}`, wx - 0.36, 0.72 + i * 0.33, -32.08, 0.055, 0.055, 0.56, 'iron', { tone: 0.5 }));
  }
  out.push(at('fire-post-1', wx - 0.94, 1.65, -34.2, 0.1, 3.3, 0.1, 'pillar', 'metal', { finish: 'iron', tone: 0.38 }));
  out.push(at('fire-post-2', wx - 0.94, 1.65, -31.8, 0.1, 3.3, 0.1, 'pillar', 'metal', { finish: 'iron', tone: 0.38 }));
  // Varningsskylt på stegen.
  out.push(decor('fire-plate', wx - 0.3, 2.35, -32.08, 0.04, 0.34, 0.34, 'ochre', { tone: 0.78 }));
  return out;
}

/** Skorsten med krön och utsmyckning. */
function chimney(id: string, x: number, z: number, baseY: number, w: number, h: number, finish: FinishKind): MapBox[] {
  const top = baseY + h;
  return [
    at(`${id}-shaft`, x, baseY + h / 2, z, w, h, w, 'structure', 'concrete', { finish, tone: 0.54 }),
    decor(`${id}-cap`, x, top + 0.08, z, w + 0.28, 0.16, w + 0.28, 'trimStone', { tone: 0.66 }),
    decor(`${id}-pot-a`, x - w * 0.22, top + 0.36, z, 0.26, 0.46, 0.26, 'iron', { tone: 0.44 }),
    decor(`${id}-pot-b`, x + w * 0.22, top + 0.32, z, 0.22, 0.38, 0.22, 'iron', { tone: 0.4 }),
  ];
}



/** Vägglykta: konsol och glödande kupa på en fasad. */
function wallLamp(id: string, x: number, y: number, z: number, axis: 'x' | 'z', dir: 1 | -1): MapBox[] {
  const ox = axis === 'x' ? dir * 0.18 : 0;
  const oz = axis === 'z' ? dir * 0.18 : 0;
  return [
    decor(`${id}-arm`, x + ox, y + 0.12, z + oz, axis === 'x' ? 0.4 : 0.08, 0.08, axis === 'z' ? 0.4 : 0.08, 'iron', { tone: 0.36 }),
    at(`${id}-glass`, x + ox * 2.2, y - 0.02, z + oz * 2.2, 0.24, 0.3, 0.24, 'beacon', 'hazard', { solid: false }),
    decor(`${id}-cap`, x + ox * 2.2, y + 0.18, z + oz * 2.2, 0.32, 0.08, 0.32, 'iron', { tone: 0.34 }),
  ];
}

export const architecture: MapBox[] = [
  // --- Balkonger -------------------------------------------------------------
  ...balcony('balc-hotel-1', -34.6, -22.82, 1, 3.9, 2.9, 1.25, 'iron'),
  ...balcony('balc-hotel-2', -23.0, -22.82, 1, 3.9, 2.9, 1.25, 'iron'),
  ...balcony('balc-pav', -26.25, 22.82, 1, 3.86, 2.9, 1.2, 'iron'),
  ...fireEscape(),

  // --- Extra markiser över kaféfönster --------------------------------------
  ...awning('hotel-awn-cafe', 's', -23, -22.3, 2.6, 2.62, 0.36, 'awningRed'),
  ...awning('pav-awn-s', 's', 37, -28.0, 2.8, 2.62, 0.36, 'awningRed'),
  ...awning('pav-awn-w', 'w', -38, 35.2, 1.8, 2.58, 0.36, 'awningTeal'),

  // --- Kajhotellets tak: skorstenar och takkupor med varma fönster ----------
  ...chimney('roof-hotel-chim-a', -35.4, -33.2, 6.7, 0.95, 1.7, 'brick'),
  ...chimney('roof-hotel-chim-b', -24.4, -29.8, 6.7, 0.85, 1.35, 'brick'),
  at('roof-hotel-dormer-a', -31.9, 7.12, -24.35, 1.25, 0.86, 1.0, 'structure', 'concrete', { finish: 'plaster', tone: 0.74 }),
  decor('roof-hotel-dormer-a-roof', -31.9, 7.62, -24.35, 1.48, 0.14, 1.22, 'slate', { tone: 0.5 }),
  at('roof-hotel-dormer-a-light', -31.9, 7.18, -23.83, 0.72, 0.4, 0.07, 'beacon', 'hazard', { solid: false }),
  at('roof-hotel-dormer-b', -25.9, 7.12, -24.35, 1.25, 0.86, 1.0, 'structure', 'concrete', { finish: 'plaster', tone: 0.72 }),
  decor('roof-hotel-dormer-b-roof', -25.9, 7.62, -24.35, 1.48, 0.14, 1.22, 'slate', { tone: 0.48 }),
  at('roof-hotel-dormer-b-light', -25.9, 7.18, -23.83, 0.72, 0.4, 0.07, 'beacon', 'hazard', { solid: false }),
  // Taklist, stuprör och ventilationshuv.
  decor('roof-hotel-vent', -33.6, 7.0, -36.0, 1.1, 0.5, 1.1, 'iron', { tone: 0.42 }),
  decor('roof-hotel-vent-cap', -33.6, 7.3, -36.0, 1.36, 0.12, 1.36, 'iron', { tone: 0.5 }),
  ...[[-38.86, -37.86, 'a'], [-38.86, -23.14, 'b'], [-20.14, -23.14, 'c']].flatMap(([px, pz, n]): MapBox[] => [
    decor(`pipe-hotel-${n}`, px as number, 3.3, pz as number, 0.11, 6.1, 0.11, 'iron', { tone: 0.36 }),
    decor(`pipe-hotel-${n}-shoe`, px as number, 0.36, pz as number, 0.2, 0.3, 0.2, 'iron', { tone: 0.42 }),
  ]),

  // --- Strandpaviljongens tak ------------------------------------------------
  ...chimney('roof-pav-chim', -25.2, 34.2, 6.3, 0.86, 1.05, 'brick'),
  at('roof-pav-dormer', -29.2, 6.66, 24.35, 1.15, 0.8, 0.9, 'structure', 'concrete', { finish: 'plaster', tone: 0.74 }),
  decor('roof-pav-dormer-roof', -29.2, 7.12, 24.35, 1.36, 0.14, 1.12, 'copper', { tone: 0.62 }),
  at('roof-pav-dormer-light', -29.2, 6.72, 23.88, 0.66, 0.36, 0.07, 'beacon', 'hazard', { solid: false }),
  at('roof-pav-skylight', -33.8, 6.34, 29.2, 2.0, 0.1, 1.3, 'glass', 'metal', { solid: false, finish: 'glass', tone: 0.72 }),
  decor('roof-pav-skylight-frame-a', -33.8, 6.36, 28.52, 2.14, 0.08, 0.1, 'iron', { tone: 0.38 }),
  decor('roof-pav-skylight-frame-b', -33.8, 6.36, 29.88, 2.14, 0.08, 0.1, 'iron', { tone: 0.38 }),
  ...[[-38.86, 23.14, 'a'], [-21.14, 36.86, 'b']].flatMap(([px, pz, n]): MapBox[] => [
    decor(`pipe-pav-${n}`, px as number, 3.0, pz as number, 0.11, 5.6, 0.11, 'copper', { tone: 0.5 }),
    decor(`pipe-pav-${n}-shoe`, px as number, 0.32, pz as number, 0.2, 0.3, 0.2, 'copper', { tone: 0.54 }),
  ]),

  // --- Varvsverkstadens tak: skorsten, vattentank, takfönster ----------------
  ...chimney('roof-shop-chim', 23.2, -37.6, 7.1, 1.25, 1.9, 'brick'),
  at('roof-shop-tank', 38.3, 8.15, -37.2, 1.8, 1.5, 1.8, 'structure', 'concrete', { finish: 'wood', tone: 0.54 }),
  decor('roof-shop-tank-cap', 38.3, 8.98, -37.2, 2.05, 0.22, 2.05, 'copper', { tone: 0.6 }),
  decor('roof-shop-tank-band', 38.3, 8.16, -37.2, 1.9, 0.12, 1.9, 'iron', { tone: 0.4 }),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t): MapBox =>
    decor(`roof-shop-tank-leg-${s}-${t}`, 38.3 + s * 0.68, 7.27, -37.2 + t * 0.68, 0.16, 0.36, 0.16, 'iron', { tone: 0.38 }))),
  ...[[26.5, -31.6, 'a'], [32.4, -27.4, 'b'], [38.0, -32.2, 'c']].flatMap(([sx, sz, n]): MapBox[] => [
    decor(`roof-shop-sky-${n}`, sx as number, 7.13, sz as number, 2.5, 0.12, 1.7, 'iron', { tone: 0.36 }),
    at(`roof-shop-sky-${n}-glass`, sx as number, 7.19, sz as number, 2.22, 0.08, 1.42, 'glass', 'metal', { solid: false, finish: 'glass', tone: 0.66 }),
    decor(`roof-shop-sky-${n}-bar`, sx as number, 7.22, sz as number, 2.3, 0.06, 0.08, 'iron', { tone: 0.46 }),
  ]),
  decor('roof-shop-vent-a', 29.6, 7.35, -35.4, 1.8, 0.5, 1.8, 'iron', { tone: 0.42 }),
  decor('roof-shop-vent-a-cap', 29.6, 7.65, -35.4, 2.1, 0.12, 2.1, 'iron', { tone: 0.5 }),
  ...[[41.14, -37.86, 'a'], [41.14, -23.14, 'b']].map(([px, pz, n]): MapBox =>
    decor(`pipe-shop-${n}`, px as number, 3.4, pz as number, 0.12, 6.3, 0.12, 'iron', { tone: 0.36 })),

  // --- Vägglyktor och detaljer på fasaderna ----------------------------------
  ...wallLamp('wl-hotel-sw', -35.2, 2.96, -22.82, 'z', 1),
  ...wallLamp('wl-hotel-se', -24.6, 2.96, -22.82, 'z', 1),
  ...wallLamp('wl-tower-se', 38.2, 3.4, 25.0, 'x', 1),
  ...wallLamp('wl-tower-sw', 38.2, 3.4, 37.2, 'x', 1),
  ...wallLamp('wl-tower-ss', 25.0, 3.4, 38.2, 'z', 1),
  ...wallLamp('wl-tower-se2', 37.2, 3.4, 38.2, 'z', 1),
  ...wallLamp('wl-shop-e', 41.18, 3.3, -29.0, 'x', 1),
  ...wallLamp('wl-shop-ne', 41.18, 3.3, -36.4, 'x', 1),
  ...wallLamp('wl-pav-s', 37.18, 3.28, -24.2, 'z', 1),
  // Reklamtavlor vid dörrar och hörn: mörk ram med färgad plansch.
  decor('board-shop-e-frame', 41.22, 1.74, -32.4, 0.05, 0.86, 0.66, 'iron', { tone: 0.34 }),
  decor('board-shop-e-face', 41.27, 1.74, -32.4, 0.04, 0.72, 0.52, 'ochre', { tone: 0.7 }),
  decor('board-hotel-s-frame', -28.2, 1.76, -22.79, 0.66, 0.82, 0.05, 'iron', { tone: 0.34 }),
  decor('board-hotel-s-face', -28.2, 1.76, -22.752, 0.52, 0.68, 0.04, 'ochre', { tone: 0.72 }),
  decor('board-pav-e-frame', -21.79, 1.74, 27.9, 0.05, 0.78, 0.62, 'iron', { tone: 0.34 }),
  decor('board-pav-e-face', -21.752, 1.74, 27.9, 0.04, 0.64, 0.48, 'teal', { tone: 0.66 }),
  decor('board-tow-n-frame', 26.4, 1.76, 23.79, 0.66, 0.82, 0.05, 'iron', { tone: 0.34 }),
  decor('board-tow-n-face', 26.4, 1.76, 23.752, 0.52, 0.66, 0.04, 'ochre', { tone: 0.72 }),
  // Fönsterbänkskrukor och småsaker på marknivå vid fasader.
  ...[-32.2, -23.6].flatMap((z, i): MapBox[] => [
    onFloor(`pot-hotel-e-${i}`, -19.55, z, 0.46, 0.52, 0.46, 'planter', 'concrete', { finish: 'ochre', tone: 0.62 }),
    at(`pot-hotel-e-${i}-bush`, -19.55, 0.82, z, 0.62, 0.62, 0.62, 'planter', 'concrete', { solid: false, finish: 'foliage', tone: 0.62 }),
  ]),
];

/** Varma lampor som lyser ut genom fönster (beacon-boxar, >1,5 m så inga stora halos). */
export const litWindowBoxes: MapBox[] = [
  at('lit-hotel-s-a', -34.6, 4.6, -23.06, 2.44, 0.86, 0.06, 'beacon', 'hazard', { solid: false }),
  at('lit-hotel-s-b', -23.0, 4.6, -23.06, 2.6, 0.86, 0.06, 'beacon', 'hazard', { solid: false }),
  at('lit-hotel-e-a', -20.08, 4.6, -30.0, 0.06, 0.84, 2.6, 'beacon', 'hazard', { solid: false }),
  at('lit-pav-n-a', -35.35, 4.5, 23.06, 1.86, 0.74, 0.06, 'beacon', 'hazard', { solid: false }),
  at('lit-pav-e-a', 34.1, 4.5, -22.06, 0.06, 0.74, 2.16, 'beacon', 'hazard', { solid: false }),
  at('lit-shop-s-a', 38.6, 4.85, -22.06, 1.6, 0.86, 0.06, 'beacon', 'hazard', { solid: false }),
  at('lit-tow-n-a', 26.4, 4.7, 24.04, 1.68, 0.9, 0.06, 'beacon', 'hazard', { solid: false }),
  at('lit-tow-w-a', 24.04, 4.7, 33.6, 0.06, 0.9, 1.9, 'beacon', 'hazard', { solid: false }),
];
