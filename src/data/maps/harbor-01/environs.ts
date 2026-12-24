import type { MapBox } from '../../types';
import { at, lamp } from './helpers';

/**
 * Kuliss utanför kajmuren: magasin, kranar, fyr och silor. Alla är osolid och
 * ritas utan skuggor (id-prefix `skyline-`), så de bara bidrar till horisonten.
 * Den centrala norra sektorn (x −32..32) hålls medvetet fri från byggnader:
 * där ska man se havet, hero-kranarna och fartygen (harbor-hero-anchors).
 */
export const environs: MapBox[] = [
  // Norra kajen: två magasin kvar på flankerna, långt ut. Mittsektionen är öppen.
  at('skyline-warehouse-nw', -66, 8.5, -68, 18, 17, 10, 'structure', 'concrete', { solid: false, finish: 'brick', tone: 0.44 }),
  at('skyline-warehouse-nw-roof', -66, 17.6, -68, 19.2, 0.8, 11.2, 'roof', 'dark', { solid: false, finish: 'slate', tone: 0.42 }),
  at('skyline-warehouse-ne', 68, 7.8, -68, 20, 15.6, 10, 'structure', 'concrete', { solid: false, finish: 'plaster', tone: 0.58 }),
  at('skyline-warehouse-ne-roof', 68, 16.2, -68, 21.2, 0.9, 11.2, 'roof', 'dark', { solid: false, finish: 'roofMetal', tone: 0.4 }),
  // Låg vågbrytare långt ut med en öppning mitt för kajen och två lanternor.
  at('skyline-breakwater-w', -34, 0.32, -152, 56, 1.8, 3.4, 'structure', 'concrete', { solid: false, finish: 'stone', tone: 0.42 }),
  at('skyline-breakwater-e', 36, 0.32, -156, 56, 1.8, 3.4, 'structure', 'concrete', { solid: false, finish: 'stone', tone: 0.4 }),
  at('skyline-breakwater-mid', 1, 0.16, -154, 12, 1.5, 2.8, 'structure', 'concrete', { solid: false, finish: 'stone', tone: 0.38 }),
  lamp('skyline-breakwater-light-w', -6.4, 1.42, -152, 0.36, 0.36, 0.36),
  lamp('skyline-breakwater-light-e', 8.4, 1.42, -156, 0.36, 0.36, 0.36),
  // Förtöjningsdelfiner i vattnet på var sida om öppningen: låga pålklungor
  // med en mörk klibalk och en liten amberlykta. De blockerar inte sikten.
  at('skyline-dolphin-w1-a', -39.2, 0.65, -70.6, 0.85, 2.5, 0.85, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
  at('skyline-dolphin-w1-b', -38.0, 0.65, -70.6, 0.85, 2.5, 0.85, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
  at('skyline-dolphin-w1-c', -38.6, 0.65, -71.5, 0.85, 2.5, 0.85, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
  at('skyline-dolphin-w1-cap', -38.6, 1.98, -70.85, 2.7, 0.38, 1.5, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.38 }),
  lamp('skyline-dolphin-w1-light', -38.6, 2.32, -70.85, 0.3, 0.3, 0.3),
  at('skyline-dolphin-e1-a', 37.2, 0.65, -74.4, 0.85, 2.5, 0.85, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
  at('skyline-dolphin-e1-b', 38.4, 0.65, -74.4, 0.85, 2.5, 0.85, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
  at('skyline-dolphin-e1-c', 37.8, 0.65, -75.3, 0.85, 2.5, 0.85, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.42 }),
  at('skyline-dolphin-e1-cap', 37.8, 1.98, -74.65, 2.7, 0.38, 1.5, 'structure', 'metal', { solid: false, finish: 'iron', tone: 0.38 }),
  lamp('skyline-dolphin-e1-light', 37.8, 2.32, -74.65, 0.3, 0.3, 0.3),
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
  // Varma fönsterband långt bort (diskreta i dagsljus): på de två norra
  // magasinen samt det östliga magasinet.
  lamp('skyline-win-1', -70, 10.2, -62.94, 2.8, 0.5, 0.1),
  lamp('skyline-win-2', -61, 8.4, -62.94, 2.2, 0.45, 0.1),
  lamp('skyline-win-3', 63, 9.2, -62.94, 3.0, 0.5, 0.1),
  lamp('skyline-win-4', 72, 7.6, -62.94, 2.2, 0.45, 0.1),
  lamp('skyline-win-5', 62.4, 8.2, 30, 0.1, 0.7, 3.0),
];
