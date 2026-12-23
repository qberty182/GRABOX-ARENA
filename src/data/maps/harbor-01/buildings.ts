import type { MapBox } from '../../types';
import {
  at,
  crate,
  decor,
  lamp,
  onFloor,
  railing,
  stairsX,
  stairsZ,
} from './helpers';
import { awning, shell, sill, type WallOpening } from './shell';

/** Kortare hjälpare för dörr- och fönsteröppningar. */
const win = (side: WallOpening['side'], a: number, b: number, bottom = 1.0, top = 2.35): WallOpening => ({ side, a, b, bottom, top });
const door = (side: WallOpening['side'], a: number, b: number, top = 2.6): WallOpening => ({ side, a, b, bottom: 0, top });

/* -------------------------------------------------------------------------- */
/* 1. KAJHOTELLET — två våningar, puts och skiffertak, NV                    */
/* -------------------------------------------------------------------------- */

export const hotel: MapBox[] = [
  ...shell(
    'hotel',
    { x0: -39, x1: -20, z0: -38, z1: -23, height: 6.4, thickness: 0.36, finish: 'plaster', tone: 0.68, roofFinish: 'slate', roofTone: 0.52 },
    [
      door('s', -35.8, -33.6, 2.6), door('s', -26.8, -24.6, 2.6),
      win('s', -32.6, -29.6), win('s', -23.6, -21.0),
      win('s', -36.0, -33.2, 4.0, 5.2), win('s', -30.0, -27.0, 4.0, 5.2), win('s', -24.5, -21.5, 4.0, 5.2),
      door('e', -31.7, -29.5, 2.6),
      win('e', -36.3, -33.4), win('e', -27.8, -24.8),
      win('e', -36.0, -33.2, 4.0, 5.2), win('e', -31.5, -28.5, 4.0, 5.2), win('e', -27.0, -24.2, 4.0, 5.2),
      win('w', -35.5, -32.5), win('w', -29.5, -26.5),
      win('w', -35.5, -32.5, 4.0, 5.2), win('w', -29.5, -26.5, 4.0, 5.2),
      win('n', -36.0, -33.0), win('n', -29.7, -26.7), win('n', -23.5, -21.0),
      win('n', -36.0, -33.0, 4.0, 5.2), win('n', -29.7, -26.7, 4.0, 5.2), win('n', -23.5, -21.0, 4.0, 5.2),
    ],
  ),
  // Övre våning + trappavsats (topp 3.25) och trappa längs västra väggen.
  at('hotel-deck-main', -27.94, 3.125, -30.5, 15.52, 0.25, 14.64, 'deck', 'concrete', { finish: 'wood', tone: 0.64 }),
  at('hotel-deck-landing', -36.85, 3.125, -32.9, 2.3, 0.25, 2.6, 'deck', 'concrete', { finish: 'wood', tone: 0.58 }),
  ...stairsZ('hotel-stair', -24.4, -36.6, 1.8, -1, 'wood'),
  ...railing('hotel-rail-landing', 'x', -34.24, -37.9, -35.8, 3.25, 'iron'),
  ...railing('hotel-rail-gallery', 'z', -35.74, -31.35, -23.6, 3.25, 'iron'),
  // Möbler och täckning inne på markplan och loftet.
  at('hotel-reception', -33.0, 0.5, -35.7, 3.2, 1.0, 0.9, 'cover', 'concrete', { finish: 'wood', tone: 0.62 }),
  crate('hotel-crate-ground', -32.2, -28.2, 1.2, 1.0, 1.2, 0.48),
  at('hotel-crate-loft-1', -30.2, 3.25 + 0.5, -28.2, 1.2, 1.0, 1.2, 'crate', 'metal', { finish: 'crate', tone: 0.48 }),
  at('hotel-crate-loft-2', -24.8, 3.25 + 0.4, -27.4, 0.9, 0.8, 0.9, 'crate', 'metal', { finish: 'crate', tone: 0.6 }),
  // Detaljer: fönsterbleck, markis, dörrljus.
  sill('hotel-sill-s1', 's', -23, -32.6, -29.6, 1.0, 0.36),
  sill('hotel-sill-s2', 's', -23, -23.6, -21.0, 1.0, 0.36),
  sill('hotel-sill-e1', 'e', -20, -36.3, -33.4, 1.0, 0.36),
  sill('hotel-sill-e2', 'e', -20, -27.8, -24.8, 1.0, 0.36),
  ...awning('hotel-awn-s', 's', -23, -34.7, 2.9, 2.96, 0.36, 'awningOchre'),
  ...awning('hotel-awn-e', 'e', -20, -30.6, 2.9, 2.96, 0.36, 'awningOchre'),
  lamp('hotel-lamp-s1', -30.2, 2.86, -22.72, 0.3, 0.24, 0.18),
  lamp('hotel-lamp-s2', -28.0, 2.86, -22.72, 0.3, 0.24, 0.18),
  lamp('hotel-lamp-e', -19.9, 2.86, -31.9, 0.18, 0.24, 0.3),
];

/* -------------------------------------------------------------------------- */
/* 2. VARVSVERKSTADEN — röd tegel, högt båthus, mezzanin, NO                 */
/* -------------------------------------------------------------------------- */

export const workshop: MapBox[] = [
  ...shell(
    'workshop',
    { x0: 20, x1: 41, z0: -39, z1: -22, height: 6.8, thickness: 0.36, finish: 'brick', tone: 0.6, roofFinish: 'roofMetal', roofTone: 0.56 },
    [
      door('s', 24.2, 26.8, 2.9), door('s', 33.2, 35.8, 2.9),
      win('s', 28.2, 31.8, 1.05, 2.4), win('s', 37.2, 39.6, 1.05, 2.4),
      win('s', 24.5, 26.5, 4.2, 5.5), win('s', 28.8, 31.2, 4.2, 5.5), win('s', 34.0, 36.0, 4.2, 5.5), win('s', 37.8, 39.4, 4.2, 5.5),
      win('n', 22.2, 25.2, 1.1, 2.4), win('n', 28.4, 31.4, 1.1, 2.4), win('n', 34.4, 37.4, 1.1, 2.4),
      win('n', 22.2, 25.2, 4.2, 5.5), win('n', 28.4, 31.4, 4.2, 5.5), win('n', 34.4, 37.4, 4.2, 5.5),
      door('w', -31.6, -29.2, 2.9),
      win('w', -37.2, -34.6, 1.1, 2.4), win('w', -27.0, -24.2, 1.1, 2.4),
      win('w', -36.8, -33.8, 4.2, 5.5), win('w', -28.2, -24.8, 4.2, 5.5),
      door('e', -30.2, -27.8, 2.7),
      win('e', -37.0, -34.0, 1.1, 2.4), win('e', -25.8, -23.2, 1.1, 2.4),
      win('e', -36.5, -33.5, 4.2, 5.5), win('e', -31.5, -29.0, 4.2, 5.5), win('e', -26.5, -23.6, 4.2, 5.5),
    ],
  ),
  at('workshop-deck-mezz', 37.51, 3.125, -30.5, 6.62, 0.25, 16.64, 'deck', 'concrete', { finish: 'wood', tone: 0.56 }),
  ...stairsX('workshop-stair', 27.0, -37.8, 1.8, 'wood'),
  ...railing('workshop-rail-gallery', 'z', 34.26, -36.55, -23.4, 3.25, 'iron'),
  // Verktygsbänk, maskin och gods i hallen; täckning på mezzaninen.
  at('workshop-bench', 31.2, 0.5, -23.3, 2.8, 1.0, 0.85, 'cover', 'concrete', { finish: 'wood', tone: 0.6 }),
  at('workshop-machine', 36.8, 1.0, -26.0, 2.2, 2.0, 2.2, 'structure', 'metal', { finish: 'iron', tone: 0.5 }),
  crate('workshop-crate-1', 21.5, -23.9, 1.2, 1.0, 1.2, 0.42),
  crate('workshop-crate-2', 21.1, -27.3, 0.9, 0.8, 0.9, 0.62),
  crate('workshop-crate-3', 22.6, -24.8, 0.7, 0.65, 0.7, 0.55),
  at('workshop-crate-mezz-1', 38.6, 3.25 + 0.5, -30.5, 1.2, 1.0, 1.2, 'crate', 'metal', { finish: 'crate', tone: 0.48 }),
  at('workshop-crate-mezz-2', 36.3, 3.25 + 0.4, -25.8, 0.9, 0.8, 0.9, 'crate', 'metal', { finish: 'crate', tone: 0.62 }),
  // Ventilationshuvar och takdetaljer.
  decor('workshop-vent-1', 25.0, 7.3, -30.0, 2.0, 0.42, 2.0, 'iron', { tone: 0.42 }),
  decor('workshop-vent-2', 31.0, 7.3, -27.0, 2.0, 0.42, 2.0, 'iron', { tone: 0.42 }),
  sill('workshop-sill-s1', 's', -22, 28.2, 31.8, 1.05, 0.36),
  sill('workshop-sill-s2', 's', -22, 37.2, 39.6, 1.05, 0.36),
  ...awning('workshop-awn-w', 'w', 20, -30.4, 3.0, 3.25, 0.36, 'awningTeal'),
  lamp('workshop-lamp-s1', 28.0, 3.18, -21.72, 0.3, 0.24, 0.18),
  lamp('workshop-lamp-s2', 32.5, 3.18, -21.72, 0.3, 0.24, 0.18),
  lamp('workshop-lamp-w', 19.78, 3.18, -32.4, 0.18, 0.24, 0.3),
];

/* -------------------------------------------------------------------------- */
/* 3. STRANDPAVILJONGEN — två våningar, koppartak, SV                        */
/* -------------------------------------------------------------------------- */

export const pavilion: MapBox[] = [
  ...shell(
    'pavilion',
    { x0: -38, x1: -22, z0: 23, z1: 37, height: 6.0, thickness: 0.36, finish: 'plaster', tone: 0.72, roofFinish: 'copper', roofTone: 0.62 },
    [
      door('n', -34.6, -32.4, 2.6), door('n', -28.6, -26.4, 2.6),
      win('n', -37.2, -35.2), win('n', -31.7, -29.7), win('n', -25.8, -23.4),
      win('n', -36.5, -34.2, 3.95, 5.05), win('n', -31.5, -29.0, 3.95, 5.05), win('n', -27.5, -25.0, 3.95, 5.05),
      door('e', 29.4, 31.6, 2.6),
      win('e', 24.2, 26.6), win('e', 32.6, 35.6),
      win('e', 24.5, 27.0, 3.95, 5.05), win('e', 32.8, 35.4, 3.95, 5.05),
      win('s', -35.5, -32.5), win('s', -30.0, -27.0), win('s', -25.0, -23.2),
      win('s', -35.0, -32.0, 3.95, 5.05), win('s', -28.5, -25.5, 3.95, 5.05), win('s', -24.5, -22.9, 3.95, 5.05),
      win('w', 34.2, 36.2), win('w', 24.0, 26.2, 3.95, 5.05), win('w', 34.2, 36.2, 3.95, 5.05),
    ],
  ),
  at('pavilion-deck-main', -28.94, 3.125, 30.0, 13.52, 0.25, 13.64, 'deck', 'concrete', { finish: 'wood', tone: 0.64 }),
  at('pavilion-deck-landing', -36.85, 3.125, 33.0, 2.3, 0.25, 2.4, 'deck', 'concrete', { finish: 'wood', tone: 0.58 }),
  ...stairsZ('pavilion-stair', 24.6, -36.6, 1.8, 1, 'wood'),
  ...railing('pavilion-rail-landing', 'x', 34.24, -37.9, -35.8, 3.25, 'iron'),
  ...railing('pavilion-rail-gallery', 'z', -35.74, 23.5, 31.5, 3.25, 'iron'),
  onFloor('pavilion-table-1', -24.8, 24.4, 1.4, 1.0, 1.4, 'cover', 'concrete', { finish: 'wood', tone: 0.58 }),
  onFloor('pavilion-table-2', -34.6, 31.5, 1.4, 1.0, 1.4, 'cover', 'concrete', { finish: 'wood', tone: 0.58 }),
  onFloor('pavilion-table-3', -25.7, 34.0, 1.3, 0.95, 1.3, 'cover', 'concrete', { finish: 'wood', tone: 0.58 }),
  at('pavilion-counter', -36.7, 0.5, 35.7, 2.2, 1.0, 0.8, 'cover', 'concrete', { finish: 'wood', tone: 0.54 }),
  at('pavilion-crate-loft', -30.0, 3.25 + 0.45, 27.2, 1.0, 0.9, 1.0, 'crate', 'metal', { finish: 'crate', tone: 0.55 }),
  ...awning('pavilion-awn', 'n', 23, -30.6, 4.6, 2.96, 0.36, 'awningRed'),
  sill('pavilion-sill-n1', 'n', 23, -37.2, -35.2, 1.0, 0.36),
  sill('pavilion-sill-e1', 'e', -22, 24.2, 26.6, 1.0, 0.36),
  lamp('pavilion-lamp-n', -30.6, 2.84, 22.74, 0.32, 0.24, 0.18),
  lamp('pavilion-lamp-e', -21.8, 2.84, 31.9, 0.18, 0.24, 0.32),
];

/* -------------------------------------------------------------------------- */
/* 4. LOTSUTKIKEN — stentorn med lykthus, SO                                 */
/* -------------------------------------------------------------------------- */

export const tower: MapBox[] = [
  ...shell(
    'tower',
    { x0: 24, x1: 38, z0: 24, z1: 38, height: 7.2, thickness: 0.4, finish: 'stone', tone: 0.62, roofFinish: 'tile', roofTone: 0.62, roofOverhang: 0.7 },
    [
      door('n', 28.0, 30.2, 2.6), door('n', 33.2, 35.4, 2.6), win('n', 30.8, 32.6, 1.1, 2.4),
      win('n', 25.4, 27.4, 4.0, 5.4), win('n', 30.8, 32.8, 4.0, 5.4), win('n', 35.0, 37.0, 4.0, 5.4),
      door('w', 29.5, 31.7, 2.6), win('w', 25.2, 27.2, 1.1, 2.4), win('w', 33.4, 35.8, 1.1, 2.4),
      win('w', 26.2, 28.2, 4.0, 5.4), win('w', 32.4, 34.8, 4.0, 5.4),
      win('e', 26.2, 28.8, 1.1, 2.4), win('e', 32.0, 35.0, 1.1, 2.4),
      win('e', 26.2, 28.8, 4.0, 5.4), win('e', 32.0, 35.0, 4.0, 5.4),
      win('s', 27.2, 30.4, 1.1, 2.4), win('s', 32.2, 35.2, 1.1, 2.4),
      win('s', 26.6, 29.6, 4.0, 5.4), win('s', 31.8, 35.2, 4.0, 5.4),
    ],
  ),
  // Lykthus och spira.
  at('tower-cupola', 31.0, 8.3, 31.0, 2.4, 1.7, 2.4, 'structure', 'concrete', { finish: 'wood', tone: 0.58 }),
  decor('tower-cupola-glass-n', 31.0, 8.35, 29.76, 1.9, 0.95, 0.1, 'glass', { tone: 0.7 }),
  decor('tower-cupola-glass-s', 31.0, 8.35, 32.24, 1.9, 0.95, 0.1, 'glass', { tone: 0.7 }),
  decor('tower-cupola-glass-w', 29.76, 8.35, 31.0, 0.1, 0.95, 1.9, 'glass', { tone: 0.7 }),
  decor('tower-cupola-glass-e', 32.24, 8.35, 31.0, 0.1, 0.95, 1.9, 'glass', { tone: 0.7 }),
  at('tower-cupola-roof', 31.0, 9.27, 31.0, 3.1, 0.24, 3.1, 'roof', 'dark', { finish: 'tile', tone: 0.64 }),
  at('tower-finial', 31.0, 10.1, 31.0, 0.18, 1.5, 0.18, 'structure', 'metal', { finish: 'bronze', tone: 0.64 }),
  lamp('tower-beacon', 31.0, 10.95, 31.0, 0.34, 0.34, 0.34),
  // Interiör: karta/vaktbord, lådor och en bänk.
  at('tower-desk', 35.4, 0.5, 36.2, 2.4, 1.0, 0.8, 'cover', 'concrete', { finish: 'wood', tone: 0.56 }),
  crate('tower-crate-1', 36.2, 28.6, 1.0, 1.0, 1.0, 0.5),
  crate('tower-crate-2', 25.2, 35.8, 1.1, 0.9, 1.1, 0.58),
  onFloor('tower-bench', 25.3, 27.2, 0.8, 0.85, 2.0, 'bench', 'concrete', { finish: 'wood', tone: 0.56 }),
  ...awning('tower-awn-w', 'w', 24, 30.6, 2.6, 2.94, 0.4, 'awningTeal'),
  sill('tower-sill-n', 'n', 24, 30.8, 32.6, 1.1, 0.4),
  sill('tower-sill-e', 'e', 38, 26.2, 28.8, 1.1, 0.4),
  lamp('tower-lamp-w', 23.76, 2.9, 32.4, 0.18, 0.24, 0.3),
  lamp('tower-lamp-n1', 30.8, 2.88, 23.74, 0.28, 0.24, 0.18),
  lamp('tower-lamp-n2', 32.8, 2.88, 23.74, 0.28, 0.24, 0.18),
];
