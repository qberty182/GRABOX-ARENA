import type { MapBox } from '../../types';
import { at, barrier, crate, lamp, onFloor, trim } from './helpers';

/**
 * Mitt: två gantry-portaler med travers, KRAFTCELL 01 (landmärket strax väster
 * om mittlinjen) och KONTROLL-hytten öster om den. Mittkorridoren lämnas öppen
 * så att portalen och "ARENA 01"-skylten syns från spawn.
 */
export const gantries: MapBox[] = [
  ...(
    [
      ['g1', 4.8],
      ['g2', -9.2],
    ] as const
  ).flatMap(([id, z]): MapBox[] => [
    onFloor(`${id}-col-w`, -15.5, z, 0.85, 6.5, 0.85, 'pillar', 'dark', { tone: 0.48 }),
    onFloor(`${id}-col-e`, 15.5, z, 0.85, 6.5, 0.85, 'pillar', 'dark', { tone: 0.48 }),
    onFloor(`${id}-plinth-w`, -15.5, z, 1.18, 0.3, 1.18, 'pillar', 'concrete', { tone: 0.46 }),
    onFloor(`${id}-plinth-e`, 15.5, z, 1.18, 0.3, 1.18, 'pillar', 'concrete', { tone: 0.46 }),
    trim(`${id}-sleeve-w`, -15.5, 0.8, z, 0.91, 1.0, 0.91, 'hazard', { tone: 0.62 }),
    trim(`${id}-sleeve-e`, 15.5, 0.8, z, 0.91, 1.0, 0.91, 'hazard', { tone: 0.62 }),
    // Balk y 6.5–7.3: från spawn syns hela balken, lamporna och traversen i bild.
    at(`${id}-beam`, 0, 6.9, z, 31.85, 0.8, 0.85, 'structure', 'dark', { tone: 0.6 }),
    trim(`${id}-cap`, 0, 7.36, z, 32.0, 0.12, 0.95, 'metal', { tone: 0.52 }),
    lamp(`lamp-${id}-w`, -4.2, 6.46, z, 1.8, 0.08, 0.26),
    lamp(`lamp-${id}-e`, 4.2, 6.46, z, 1.8, 0.08, 0.26),
    lamp(`lamp-${id}-tip-w`, -15.5, 7.9, z, 0.22, 0.22, 0.22),
    lamp(`lamp-${id}-tip-e`, 15.5, 7.9, z, 0.22, 0.22, 0.22),
  ]),
  at('gantry-rail-w', -15.5, 7.55, -2.2, 0.55, 0.5, 14.85, 'structure', 'metal', { tone: 0.5 }),
  at('gantry-rail-e', 15.5, 7.55, -2.2, 0.55, 0.5, 14.85, 'structure', 'metal', { tone: 0.5 }),
  // Hängande traversblock med krok (ovanför huvudhöjd; solitt där det syns).
  at('hoist-body', 4.5, 6.2, 4.8, 0.9, 0.7, 0.72, 'structure', 'hazard', { tone: 0.72 }),
  trim('hoist-cable', 4.5, 5.34, 4.8, 0.06, 1.05, 0.06, 'dark', { tone: 0.25 }),
  at('hoist-hook', 4.5, 4.7, 4.8, 0.26, 0.26, 0.26, 'accent', 'hazard', { tone: 0.82 }),
  // Fästband för banderollen under g2-balken (banderollen är en skylt i signs.ts).
  trim('banner-hanger-l', 5.9, 6.49, -8.75, 0.05, 0.06, 0.05, 'dark', { tone: 0.3 }),
  trim('banner-hanger-r', 10.3, 6.49, -8.75, 0.05, 0.06, 0.05, 'dark', { tone: 0.3 }),
];

export const coreLandmark: MapBox[] = [
  // Plint 4.6 x 4.6 m (topp 0.55 m) → bostad → krage → schakt → krona → mast.
  onFloor('core-plinth', -5.2, -1.8, 4.6, 0.55, 4.6, 'structure', 'concrete', { tone: 0.48 }),
  at('core-housing', -5.2, 1.7, -1.8, 3.0, 2.3, 3.0, 'structure', 'dark', { tone: 0.58 }),
  at('core-collar', -5.2, 3.075, -1.8, 3.5, 0.45, 3.5, 'structure', 'metal', { tone: 0.52 }),
  at('core-shaft', -5.2, 4.95, -1.8, 2.0, 3.3, 2.0, 'structure', 'metal', { tone: 0.58 }),
  at('core-cap', -5.2, 6.85, -1.8, 2.8, 0.5, 2.8, 'structure', 'dark', { tone: 0.58 }),
  at('core-mast', -5.2, 8.4, -1.8, 0.32, 2.6, 0.32, 'structure', 'metal', { tone: 0.62 }),
  lamp('lamp-core-top', -5.2, 9.9, -1.8, 0.5, 0.42, 0.5),
  // Fyra låga utrustningslådor på plintens hörn (topp 1.05 m; hoppbara via plinten).
  at('core-step-nw', -7.02, 0.8, -3.62, 0.78, 0.5, 0.78, 'crate', 'metal', { tone: 0.42 }),
  at('core-step-ne', -3.38, 0.8, -3.62, 0.78, 0.5, 0.78, 'crate', 'metal', { tone: 0.5 }),
  at('core-step-sw', -7.02, 0.8, 0.02, 0.78, 0.5, 0.78, 'crate', 'metal', { tone: 0.46 }),
  at('core-step-se', -3.38, 0.8, 0.02, 0.78, 0.5, 0.78, 'crate', 'metal', { tone: 0.38 }),
  trim('core-tape', -5.2, 0.92, -1.8, 3.06, 0.34, 3.06, 'hazard', { tone: 0.66 }),
  lamp('core-lamp-s', -5.2, 2.36, -0.255, 1.5, 0.2, 0.09),
  lamp('core-lamp-n', -5.2, 2.36, -3.345, 1.5, 0.2, 0.09),
  lamp('core-lamp-w', -6.755, 2.36, -1.8, 0.09, 0.2, 1.0),
  lamp('core-lamp-e', -3.645, 2.36, -1.8, 0.09, 0.2, 1.0),
];

export const controlCabin: MapBox[] = [
  onFloor('cabin-base', 5.9, -3.6, 4.3, 0.35, 4.9, 'structure', 'concrete', { tone: 0.42 }),
  at('cabin-body', 5.9, 1.7, -3.6, 3.8, 2.7, 4.4, 'structure', 'dark', { tone: 0.6 }),
  at('cabin-roof', 5.9, 3.16, -3.6, 4.2, 0.22, 4.8, 'structure', 'metal', { tone: 0.4 }),
  trim('cabin-roof-trim', 5.9, 3.3, -3.6, 4.24, 0.07, 4.84, 'metal', { tone: 0.56 }),
  // Upplysta fönsterpartier (varmt ljus inifrån hytten).
  at('cabin-window-s', 5.9, 1.82, -1.365, 2.5, 0.86, 0.07, 'beacon', 'grate', { solid: false }),
  trim('cabin-mullion-s', 5.9, 1.82, -1.31, 0.1, 0.94, 0.08, 'dark', { tone: 0.3 }),
  at('cabin-window-w', 3.965, 1.82, -4.0, 0.07, 0.8, 1.7, 'beacon', 'grate', { solid: false }),
  trim('cabin-mullion-w', 3.91, 1.82, -4.0, 0.08, 0.86, 0.1, 'dark', { tone: 0.3 }),
  trim('cabin-front-tape', 5.9, 0.55, -1.385, 3.82, 0.15, 0.04, 'hazard', { tone: 0.62 }),
  lamp('lamp-cabin-roof', 7.35, 3.435, -1.75, 0.36, 0.2, 0.36),
  // Kort antennmast på hyttens vänstra takkant (fri från skyltarna bakom).
  at('cabin-mast', 4.65, 3.8, -5.15, 0.1, 1.2, 0.1, 'structure', 'metal', { tone: 0.5 }),
  lamp('lamp-cabin-mast', 4.65, 4.47, -5.15, 0.18, 0.18, 0.18),
];

/** Låga barriärer (topp 1.0 m) och lådkluster i mittfältet, utanför mittkorridoren. */
export const midfieldCover: MapBox[] = [
  ...barrier('bar-m-w', -11.3, 5.2, 3.2, 'x', 0.5),
  ...barrier('bar-m-e', 11.3, 5.2, 3.2, 'x', 0.56),
  ...barrier('bar-m-w2', -12.8, -0.6, 3.2, 'z', 0.54),
  ...barrier('bar-m-e2', 12.8, -0.6, 3.2, 'z', 0.5),
  crate('crate-m-w1', -10.4, -6.5, 1.3, 1.0, 1.3, 0.38),
  crate('crate-m-w2', -9.2, -5.75, 0.8, 0.6, 0.8, 0.68),
  crate('crate-m-w3', -10.3, -8.0, 1.0, 0.8, 1.0, 0.52),
  crate('crate-m-e1', 11.15, -7.4, 1.3, 1.0, 1.3, 0.42),
  crate('crate-m-e2', 9.85, -6.7, 0.8, 0.6, 0.8, 0.66),
  crate('crate-m-e3', 12.0, -6.2, 0.9, 0.8, 0.9, 0.55),
];
