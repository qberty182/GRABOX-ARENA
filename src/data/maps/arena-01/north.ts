import type { MapBox } from '../../types';
import { at, barrier, crate, lamp, onFloor, trim } from './helpers';

/**
 * Norr: målportalen med upplyst grind, förrådscontainrar, lådkluster och pollare.
 * Grinden ligger i norra väggen (z = -17.5) innanför en 11.6 m bred portal.
 */
export const northGate: MapBox[] = [
  onFloor('portal-col-w', -5.2, -16.4, 1.6, 5.2, 2.2, 'structure', 'concrete', { tone: 0.46 }),
  onFloor('portal-col-e', 5.2, -16.4, 1.6, 5.2, 2.2, 'structure', 'concrete', { tone: 0.46 }),
  // Stor lintel (y 5.2–7.8) så att "ARENA 01"-banderollen går att läsa från spawn.
  at('portal-lintel', 0, 6.5, -16.4, 11.6, 2.6, 2.2, 'structure', 'dark', { tone: 0.54 }),
  trim('portal-cap', 0, 7.88, -16.4, 12.0, 0.16, 2.4, 'metal', { tone: 0.52 }),
  trim('portal-base-w', -5.2, 0.16, -16.4, 1.72, 0.32, 2.32, 'dark', { tone: 0.28 }),
  trim('portal-base-e', 5.2, 0.16, -16.4, 1.72, 0.32, 2.32, 'dark', { tone: 0.28 }),
  trim('portal-sleeve-w', -5.2, 0.77, -16.4, 1.66, 0.9, 2.26, 'hazard', { tone: 0.62 }),
  trim('portal-sleeve-e', 5.2, 0.77, -16.4, 1.66, 0.9, 2.26, 'hazard', { tone: 0.62 }),
  lamp('lamp-portal-w', -4.7, 8.05, -15.5, 0.28, 0.22, 0.28),
  lamp('lamp-portal-e', 4.7, 8.05, -15.5, 0.28, 0.22, 0.28),
  // Upplyst grindparti i norra väggen: 3 glaspartier + mörk ram (allt dekor).
  at('gate-pane-w', -2.28, 1.82, -17.45, 2.04, 3.36, 0.06, 'beacon', 'grate', { solid: false }),
  at('gate-pane-c', 0, 1.82, -17.45, 2.04, 3.36, 0.06, 'beacon', 'grate', { solid: false }),
  at('gate-pane-e', 2.28, 1.82, -17.45, 2.04, 3.36, 0.06, 'beacon', 'grate', { solid: false }),
  trim('gate-frame-l', -3.75, 1.85, -17.39, 0.3, 3.6, 0.2, 'dark', { tone: 0.26 }),
  trim('gate-frame-r', 3.75, 1.85, -17.39, 0.3, 3.6, 0.2, 'dark', { tone: 0.26 }),
  trim('gate-frame-t', 0, 3.62, -17.39, 7.8, 0.3, 0.2, 'dark', { tone: 0.26 }),
  trim('gate-sill', 0, 0.13, -17.39, 7.8, 0.22, 0.2, 'dark', { tone: 0.26 }),
  trim('gate-mullion-w', -1.14, 1.85, -17.39, 0.24, 3.4, 0.16, 'dark', { tone: 0.26 }),
  trim('gate-mullion-e', 1.14, 1.85, -17.39, 0.24, 3.4, 0.16, 'dark', { tone: 0.26 }),
  // Pollare som markerar vägen in mot portalen (topp 0.95 m).
  onFloor('bollard-w', -4.05, -13.8, 0.42, 0.95, 0.42, 'accent', 'hazard', { tone: 0.72 }),
  onFloor('bollard-e', 4.05, -13.8, 0.42, 0.95, 0.42, 'accent', 'hazard', { tone: 0.72 }),
];

export const northCover: MapBox[] = [
  ...barrier('bar-n-w', -11.0, -11.6, 3.2, 'x', 0.5),
  ...barrier('bar-n-e', 11.0, -11.6, 3.2, 'x', 0.54),
  crate('crate-n-w1', -8.1, -13.0, 1.3, 1.0, 1.3, 0.36),
  crate('crate-n-w2', -6.95, -12.35, 0.8, 0.6, 0.8, 0.7),
  crate('crate-n-e1', 8.1, -13.0, 1.3, 1.0, 1.3, 0.44),
  crate('crate-n-e2', 6.95, -12.35, 0.8, 0.6, 0.8, 0.62),
  crate('crate-nw-a', -15.2, -14.8, 1.2, 1.0, 1.2, 0.4),
  crate('crate-nw-b', -13.85, -15.3, 0.9, 0.7, 0.9, 0.63),
  crate('crate-ne-a', 15.2, -14.8, 1.2, 1.0, 1.2, 0.36),
  crate('crate-ne-b', 13.85, -15.3, 0.9, 0.7, 0.9, 0.7),
  // Förrådscontainrar utmed sidoväggarna (hög täckning, ej hoppbara).
  onFloor('store-w-base', -15.5, -10.6, 3.4, 0.22, 3.6, 'structure', 'concrete', { tone: 0.4 }),
  at('store-w-body', -15.5, 1.42, -10.6, 3.2, 2.4, 3.4, 'structure', 'dark', { tone: 0.5 }),
  at('store-w-roof', -15.5, 2.72, -10.6, 3.4, 0.2, 3.6, 'structure', 'metal', { tone: 0.36 }),
  trim('store-w-tape', -13.87, 2.25, -10.6, 0.05, 0.3, 3.2, 'hazard', { tone: 0.6 }),
  onFloor('store-e-base', 15.5, -10.6, 3.4, 0.22, 3.6, 'structure', 'concrete', { tone: 0.4 }),
  at('store-e-body', 15.5, 1.42, -10.6, 3.2, 2.4, 3.4, 'structure', 'metal', { tone: 0.42 }),
  at('store-e-roof', 15.5, 2.72, -10.6, 3.4, 0.2, 3.6, 'structure', 'dark', { tone: 0.34 }),
  trim('store-e-tape', 13.87, 2.25, -10.6, 0.05, 0.3, 3.2, 'hazard', { tone: 0.6 }),
];

/**
 * Kuliss: industriell silhuett utanför muren (aldrig nåbar, solid: false).
 * Byggnaderna ligger utanför inhägnaden och renderas utan skuggor.
 */
export const skyline: MapBox[] = [
  at('skyline-warehouse-w', -20, 6.5, -30, 22, 13, 8, 'structure', 'dark', { solid: false, tone: 0.3 }),
  at('skyline-warehouse-e', 17, 5.5, -34, 20, 11, 9, 'structure', 'dark', { solid: false, tone: 0.32 }),
  at('skyline-roof-far', -1, 4.2, -42, 16, 8.4, 6, 'structure', 'dark', { solid: false, tone: 0.24 }),
  at('skyline-chimney', -24, 12, -29, 3.2, 24, 3.2, 'structure', 'dark', { solid: false, tone: 0.28 }),
  at('skyline-chimney-ring', -24, 22.9, -29, 3.9, 0.9, 3.9, 'structure', 'metal', { solid: false, tone: 0.3 }),
  lamp('lamp-chimney', -24, 24.35, -29, 0.4, 0.4, 0.4),
  at('skyline-crane-leg-w', 18.5, 7, -26, 1.0, 14, 1.0, 'structure', 'dark', { solid: false, tone: 0.26 }),
  at('skyline-crane-leg-e', 28, 7, -26, 1.0, 14, 1.0, 'structure', 'dark', { solid: false, tone: 0.26 }),
  at('skyline-crane-beam', 23.2, 13.6, -26, 12.5, 1.1, 1.1, 'structure', 'dark', { solid: false, tone: 0.28 }),
  at('skyline-crane-cab', 21.5, 12.6, -26, 1.8, 1.6, 1.6, 'structure', 'dark', { solid: false, tone: 0.3 }),
  at('skyline-crane-cable', 21.5, 10.3, -26, 0.16, 4.0, 0.16, 'structure', 'dark', { solid: false, tone: 0.22 }),
  at('skyline-crane-hook', 21.5, 8.0, -26, 0.6, 0.7, 0.6, 'structure', 'dark', { solid: false, tone: 0.24 }),
  lamp('lamp-crane', 28, 14.35, -26, 0.26, 0.26, 0.26),
  at('skyline-silo-e', 27, 6.5, -20, 7, 13, 9, 'structure', 'dark', { solid: false, tone: 0.28 }),
  at('skyline-west-hall', -31, 6.5, 2, 10, 13, 22, 'structure', 'dark', { solid: false, tone: 0.26 }),
  at('skyline-south-roof', 4, 4.8, 30, 28, 9.6, 8, 'structure', 'dark', { solid: false, tone: 0.28 }),
  at('skyline-south-west', -22, 5.5, 26, 12, 11, 9, 'structure', 'dark', { solid: false, tone: 0.26 }),
  // Varma fönsterband i fjärran industribyggnader.
  lamp('skyline-win-w1', -25, 8.0, -25.94, 2.4, 0.5, 0.1),
  lamp('skyline-win-w2', -15, 5.2, -25.94, 2.0, 0.42, 0.1),
  lamp('skyline-win-e1', 12, 6.2, -29.44, 2.6, 0.55, 0.1),
  lamp('skyline-win-e2', 22, 5.0, -29.44, 2.0, 0.5, 0.1),
  lamp('skyline-win-s', 1, 5.6, 25.94, 3.2, 0.6, 0.1),
];
