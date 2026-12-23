import type { MapBox } from '../../types';
import { at, lamp } from './helpers';

/**
 * Kuliss utanför kajmuren: magasin, kranar, fyr och silor. Alla är osolid och
 * ritas utan skuggor (id-prefix `skyline-`), så de bara bidrar till horisonten.
 */
export const environs: MapBox[] = [
  // Norra kajen: magasin och kranar.
  at('skyline-warehouse-nw', -31, 9.5, -61, 24, 18, 10, 'structure', 'concrete', { solid: false, finish: 'brick', tone: 0.44 }),
  at('skyline-warehouse-nw-roof', -31, 19.1, -61, 25.2, 0.8, 11.2, 'roof', 'dark', { solid: false, finish: 'slate', tone: 0.42 }),
  at('skyline-warehouse-ne', 27, 8.5, -62, 26, 16, 11, 'structure', 'concrete', { solid: false, finish: 'plaster', tone: 0.58 }),
  at('skyline-warehouse-ne-roof', 27, 17.1, -62, 27.2, 0.9, 12.2, 'roof', 'dark', { solid: false, finish: 'roofMetal', tone: 0.4 }),
  at('skyline-hall-n', 2, 6.8, -64, 18, 12, 9, 'structure', 'concrete', { solid: false, finish: 'brick', tone: 0.38 }),
  // Hamnkran: två ben, bom och kabin.
  at('skyline-crane-leg-w', 11, 13, -55, 1.1, 26, 1.1, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
  at('skyline-crane-leg-e', 21, 13, -55, 1.1, 26, 1.1, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
  at('skyline-crane-beam', 16, 24.5, -55, 15, 1.1, 1.1, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
  at('skyline-crane-cabin', 19.8, 22.9, -55, 2.2, 2.0, 2.0, 'structure', 'metal', { solid: false, finish: 'ochre', tone: 0.64 }),
  at('skyline-crane-cable', 16.4, 21.2, -55, 0.14, 5.8, 0.14, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.34 }),
  at('skyline-crane-hook', 16.4, 18.0, -55, 0.9, 0.6, 0.6, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.38 }),
  lamp('skyline-crane-lamp', 22.4, 24.9, -55, 0.3, 0.3, 0.3),
  at('skyline-crane-boom', 4, 21.5, -55, 8, 0.8, 0.8, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.4 }),
  at('skyline-crane-cable-2', -1, 19.4, -55, 0.14, 4.6, 0.14, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.34 }),
  at('skyline-crane-hook-2', -1, 16.9, -55, 0.7, 0.6, 0.6, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.38 }),
  // Fyr på västudden.
  at('skyline-lighthouse', -47, 12, -63, 4.6, 24, 4.6, 'structure', 'concrete', { solid: false, finish: 'white', tone: 0.68 }),
  at('skyline-lighthouse-band', -47, 17.2, -63, 5.2, 2.4, 5.2, 'structure', 'concrete', { solid: false, finish: 'red', tone: 0.64 }),
  at('skyline-lighthouse-top', -47, 24.4, -63, 5.6, 0.7, 5.6, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.4 }),
  at('skyline-lighthouse-lantern', -47, 25.6, -63, 2.6, 2.0, 2.6, 'structure', 'metal', { solid: false, finish: 'glass', tone: 0.72 }),
  at('skyline-lighthouse-cap', -47, 26.9, -63, 3.4, 0.7, 3.4, 'roof', 'dark', { solid: false, finish: 'copper', tone: 0.48 }),
  lamp('skyline-lighthouse-lamp', -47, 25.6, -63, 0.6, 0.6, 0.6),
  // Östra udden: silor, lager och skorsten.
  at('skyline-silo-1', 59, 11, -14, 8, 22, 8, 'structure', 'concrete', { solid: false, finish: 'plaster', tone: 0.5 }),
  at('skyline-silo-2', 60, 9, -2, 8, 18, 8, 'structure', 'concrete', { solid: false, finish: 'plaster', tone: 0.46 }),
  at('skyline-silo-3', 59, 8, 9, 7, 16, 7, 'structure', 'concrete', { solid: false, finish: 'stone', tone: 0.46 }),
  at('skyline-east-hall', 62, 7, 32, 14, 14, 26, 'structure', 'concrete', { solid: false, finish: 'brick', tone: 0.4 }),
  at('skyline-east-roof', 62, 14.5, 32, 15, 0.8, 27, 'roof', 'dark', { solid: false, finish: 'slate', tone: 0.4 }),
  at('skyline-chimney', 56, 22, 38, 3.2, 44, 3.2, 'structure', 'concrete', { solid: false, finish: 'brick', tone: 0.38 }),
  at('skyline-chimney-ring', 56, 43.6, 38, 4.0, 1.0, 4.0, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
  // Västra sidan: lång lagerlänga och klocktorn.
  at('skyline-west-hall', -61, 8, 8, 14, 16, 32, 'structure', 'concrete', { solid: false, finish: 'brick', tone: 0.4 }),
  at('skyline-west-hall-roof', -61, 16.6, 8, 15, 0.8, 33, 'roof', 'dark', { solid: false, finish: 'roofMetal', tone: 0.42 }),
  at('skyline-west-tower', -58, 14, -24, 7, 28, 7, 'structure', 'concrete', { solid: false, finish: 'stone', tone: 0.46 }),
  at('skyline-west-tower-cap', -58, 28.4, -24, 8.4, 1.2, 8.4, 'roof', 'dark', { solid: false, finish: 'slate', tone: 0.4 }),
  // Södra sidan: pampiga hamnhus och trädtoppar.
  at('skyline-south-hall', 4, 7, 63, 34, 14, 12, 'structure', 'concrete', { solid: false, finish: 'plaster', tone: 0.54 }),
  at('skyline-south-roof', 4, 14.4, 63, 35, 0.9, 13, 'roof', 'dark', { solid: false, finish: 'slate', tone: 0.42 }),
  at('skyline-south-west', -34, 8, 64, 20, 16, 12, 'structure', 'concrete', { solid: false, finish: 'brick', tone: 0.42 }),
  at('skyline-south-east', 39, 6, 63, 18, 12, 12, 'structure', 'concrete', { solid: false, finish: 'stone', tone: 0.44 }),
  // Varma fönsterband långt bort (diskreta i dagsljus).
  lamp('skyline-win-1', -35, 9.5, -55.94, 2.8, 0.5, 0.1),
  lamp('skyline-win-2', -22, 8.2, -55.94, 2.2, 0.45, 0.1),
  lamp('skyline-win-3', 23, 8.8, -56.44, 3.0, 0.5, 0.1),
  lamp('skyline-win-4', 33, 7.2, -56.44, 2.2, 0.45, 0.1),
  lamp('skyline-win-5', 62.4, 8.2, 30, 0.1, 0.7, 3.0),
];
