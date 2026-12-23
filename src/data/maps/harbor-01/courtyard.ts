import type { FinishKind, MapBox } from '../../types';
import { at, barrier, container, crate, decor, lamp, onFloor } from './helpers';

/** Planteringslåda med häck och träd: låg täckning + grönska. */
function planter(id: string, x: number, z: number, tone = 0.58): MapBox[] {
  return [
    at(`${id}-box`, x, 0.3, z, 2.8, 0.6, 1.0, 'planter', 'concrete', { finish: 'trimStone', tone }),
    at(`${id}-hedge`, x, 0.98, z, 2.62, 0.76, 0.84, 'planter', 'grate', { finish: 'foliage', tone: 0.62 + (tone - 0.58) }),
    // Stam + krona; stammen är solid men står i lådan, kronan är ren dekor.
    at(`${id}-trunk`, x, 1.75, z, 0.34, 1.9, 0.34, 'tree', 'dark', { finish: 'bark', tone: 0.46 }),
    at(`${id}-canopy`, x, 3.35, z, 2.3, 1.5, 2.1, 'tree', 'grate', { solid: false, finish: 'foliage', tone: 0.55 }),
    at(`${id}-canopy-top`, x + 0.25, 4.05, z - 0.15, 1.5, 0.8, 1.4, 'tree', 'grate', { solid: false, finish: 'foliage', tone: 0.64 }),
  ];
}

/** Marknadsstånd med disk, stolpar och randig markis. */
function stall(id: string, x: number, z: number, finish: FinishKind): MapBox[] {
  return [
    at(`${id}-counter`, x, 0.48, z, 2.8, 0.95, 0.9, 'cover', 'concrete', { finish: 'wood', tone: 0.6 }),
    at(`${id}-goods-a`, x - 0.7, 1.1, z - 0.02, 0.62, 0.34, 0.58, 'crate', 'metal', { solid: false, finish: 'crate', tone: 0.64 }),
    at(`${id}-goods-b`, x + 0.55, 1.07, z + 0.04, 0.5, 0.28, 0.5, 'crate', 'metal', { solid: false, finish: 'ochre', tone: 0.7 }),
    at(`${id}-post-nw`, x - 1.38, 1.45, z + 0.5, 0.1, 2.9, 0.1, 'pillar', 'metal', { finish: 'iron', tone: 0.46 }),
    at(`${id}-post-ne`, x + 1.38, 1.45, z + 0.5, 0.1, 2.9, 0.1, 'pillar', 'metal', { finish: 'iron', tone: 0.46 }),
    at(`${id}-post-sw`, x - 1.38, 1.45, z - 0.5, 0.1, 2.9, 0.1, 'pillar', 'metal', { finish: 'iron', tone: 0.46 }),
    at(`${id}-post-se`, x + 1.38, 1.45, z - 0.5, 0.1, 2.9, 0.1, 'pillar', 'metal', { finish: 'iron', tone: 0.46 }),
    at(`${id}-roof`, x, 3.0, z, 3.35, 0.13, 1.85, 'awning', 'concrete', { solid: false, finish, tone: 0.72 }),
    at(`${id}-valance`, x, 2.82, z + 0.9, 3.3, 0.34, 0.08, 'awning', 'concrete', { solid: false, finish, tone: 0.58 }),
  ];
}

/** Centrala innergården: fontän, marknad, containrar, fordon, planteringar och skydd. */
export const courtyard: MapBox[] = [
  // --- Landmärket: HAMNFRONT-fontänen med bronsskulptur --------------------
  at('fountain-basin', 0, 0.3, 0, 5.6, 0.6, 5.6, 'fountain', 'concrete', { finish: 'stone', tone: 0.66 }),
  at('fountain-water', 0, 0.62, 0, 4.7, 0.06, 4.7, 'water', 'grate', { solid: false, finish: 'water' }),
  at('fountain-rim-n', 0, 0.68, -2.72, 5.72, 0.18, 0.22, 'trim', 'concrete', { solid: false, finish: 'trimStone', tone: 0.74 }),
  at('fountain-rim-s', 0, 0.68, 2.72, 5.72, 0.18, 0.22, 'trim', 'concrete', { solid: false, finish: 'trimStone', tone: 0.74 }),
  at('fountain-rim-w', -2.72, 0.68, 0, 0.22, 0.18, 5.3, 'trim', 'concrete', { solid: false, finish: 'trimStone', tone: 0.74 }),
  at('fountain-rim-e', 2.72, 0.68, 0, 0.22, 0.18, 5.3, 'trim', 'concrete', { solid: false, finish: 'trimStone', tone: 0.74 }),
  onFloor('fountain-pedestal', 0, 0, 1.7, 2.1, 1.7, 'structure', 'concrete', { finish: 'stone', tone: 0.72 }),
  at('fountain-drum', 0, 2.35, 0, 2.3, 0.34, 2.3, 'structure', 'concrete', { finish: 'trimStone', tone: 0.76 }),
  at('fountain-boat-hull', 0, 2.76, 0, 2.6, 0.42, 0.9, 'structure', 'metal', { finish: 'bronze', tone: 0.68 }),
  at('fountain-boat-bow', 0.95, 2.92, 0, 0.7, 0.34, 0.6, 'structure', 'metal', { finish: 'bronze', tone: 0.68 }),
  at('fountain-mast', 0, 3.72, 0, 0.14, 1.55, 0.14, 'structure', 'metal', { finish: 'bronze', tone: 0.64 }),
  at('fountain-sail', 0, 4.1, 0.02, 1.35, 0.9, 0.06, 'trim', 'metal', { solid: false, finish: 'white', tone: 0.72 }),
  lamp('fountain-light', 0, 4.6, 0, 0.16, 0.16, 0.16),
  at('fountain-plaque', 0, 1.5, 2.16, 1.4, 0.34, 0.06, 'trim', 'metal', { solid: false, finish: 'bronze', tone: 0.62 }),

  // --- Skydd och bråte i centrala fältet ------------------------------------
  ...barrier('bar-c1', -6.5, -4.2, 2.6, 'z'),
  ...barrier('bar-c2', 6.6, -4.4, 2.6, 'z'),
  ...barrier('bar-s1', -3.8, 8.4, 2.8, 'x'),
  ...barrier('bar-s2', 4.2, 8.6, 2.8, 'x'),
  crate('crate-c1', -5.4, 5.0, 1.15, 1.0, 1.15, 0.46),
  crate('crate-c2', 5.4, 4.8, 1.05, 0.9, 1.05, 0.62),
  crate('crate-c3', -7.3, -6.6, 1.0, 1.0, 1.0, 0.52),
  crate('crate-c4', 7.3, -6.6, 1.0, 1.0, 1.0, 0.44),
  crate('crate-c5', 8.3, -6.1, 0.7, 0.65, 0.7, 0.66),
  crate('crate-c6', -8.7, -10.3, 0.85, 0.8, 0.85, 0.58),
  crate('crate-c7', 8.7, -10.3, 0.9, 0.85, 0.9, 0.5),

  // --- Planteringar och träd (låg täckning + grönska) ------------------------
  ...planter('planter-sw', -6.8, 15.6, 0.58),
  ...planter('planter-se', 6.8, 15.6, 0.62),
  ...planter('planter-w', -15.0, 6.0, 0.56),
  ...planter('planter-e', 15.0, 6.0, 0.6),
  ...planter('planter-nw', -13.8, -16.6, 0.6),
  ...planter('planter-ne', 13.8, -16.6, 0.56),

  // --- Marknadsstånd längs södra torget -------------------------------------
  ...stall('stall-w', -12.4, 17.2, 'awningRed'),
  ...stall('stall-e', 12.4, 17.2, 'awningTeal'),

  // --- Containrar och ett parkerat fordon -----------------------------------
  ...container('cont-w', -14.6, 12.4, 5.2, 2.4, 'containerRed', 0.62),
  ...container('cont-e', 14.8, 13.0, 2.4, 5.2, 'containerTeal', 0.6),
  ...container('cont-nw', -15.2, -8.8, 5.2, 2.4, 'containerOchre', 0.58),
  ...container('cont-ne', 15.8, -8.2, 2.4, 5.2, 'containerBlue', 0.6),
  // Liten flakbil vid västra torget.
  at('truck-body', -19.2, 1.0, 8.4, 2.2, 1.3, 4.2, 'structure', 'metal', { finish: 'teal', tone: 0.62 }),
  at('truck-cab', -19.2, 1.65, 6.1, 2.2, 1.5, 1.7, 'structure', 'metal', { finish: 'white', tone: 0.66 }),
  at('truck-bumper', -19.2, 0.62, 5.15, 2.24, 0.3, 0.2, 'trim', 'metal', { solid: false, finish: 'iron', tone: 0.46 }),
  decor('truck-wheel-fl', -20.34, 0.45, 6.4, 0.24, 0.84, 0.84, 'iron', { tone: 0.24 }),
  decor('truck-wheel-fr', -18.06, 0.45, 6.4, 0.24, 0.84, 0.84, 'iron', { tone: 0.24 }),
  decor('truck-wheel-rl', -20.34, 0.45, 9.9, 0.24, 0.84, 0.84, 'iron', { tone: 0.24 }),
  decor('truck-wheel-rr', -18.06, 0.45, 9.9, 0.24, 0.84, 0.84, 'iron', { tone: 0.24 }),
  decor('truck-window', -19.2, 1.86, 5.23, 1.86, 0.62, 0.08, 'glass', { tone: 0.64 }),
  at('crate-truck', -19.35, 2.05, 8.9, 1.0, 0.8, 1.0, 'crate', 'metal', { finish: 'crate', tone: 0.6 }),

  // --- Stadsporten mot norra kajen ------------------------------------------
  onFloor('gate-pillar-w', -5.2, -19.0, 1.0, 5.4, 1.0, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.62 }),
  onFloor('gate-pillar-e', 5.2, -19.0, 1.0, 5.4, 1.0, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.62 }),
  at('gate-foot-w', -5.2, 0.3, -19.0, 1.24, 0.6, 1.24, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.52 }),
  at('gate-foot-e', 5.2, 0.3, -19.0, 1.24, 0.6, 1.24, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.52 }),
  at('gate-beam', 0, 5.58, -19.0, 11.4, 0.92, 0.8, 'structure', 'dark', { finish: 'iron', tone: 0.46 }),
  decor('gate-cap', 0, 6.1, -19.0, 11.8, 0.14, 1.0, 'iron', { tone: 0.54 }),
  lamp('gate-lamp-w', -4.6, 5.0, -18.46, 0.36, 0.24, 0.18),
  lamp('gate-lamp-e', 4.6, 5.0, -18.46, 0.36, 0.24, 0.18),

  // --- Kajkantspollare och en bänk längst norrut -----------------------------
  ...[-10, -5, 0, 5, 10].map((x) => onFloor(`bollard-${x}`, x, -45.8, 0.34, 0.95, 0.34, 'bollard', 'metal', { finish: 'iron', tone: 0.5 })),
  onFloor('quay-bench-w', -15.6, -36.6, 2.2, 0.55, 0.7, 'bench', 'concrete', { finish: 'wood', tone: 0.56 }),
  onFloor('quay-bench-e', 15.6, -36.6, 2.2, 0.55, 0.7, 'bench', 'concrete', { finish: 'wood', tone: 0.56 }),

  // --- Fyra gatlyktor runt torget -------------------------------------------
  ...(
    [
      ['lamp-sw', -16.2, 18.0],
      ['lamp-se', 16.2, 18.0],
      ['lamp-nw', -16.2, -18.2],
      ['lamp-ne', 16.2, -18.2],
    ] as const
  ).flatMap(([id, x, z]): MapBox[] => [
    onFloor(`${id}-post`, x, z, 0.18, 4.2, 0.18, 'pillar', 'metal', { finish: 'iron', tone: 0.48 }),
    decor(`${id}-foot`, x, 0.35, z, 0.5, 0.5, 0.5, 'iron', { tone: 0.42 }),
    lamp(`${id}-globe`, x, 4.34, z, 0.42, 0.42, 0.42),
  ]),
];
