import type { MapBox } from '../../types';
import { at, barrier, crate, lamp, onFloor, trim } from './helpers';

/**
 * Söder: startportal (spelaren börjar under den), startfält och sidolådor.
 * Spawn (0, 0, 13.5) med yaw 0 → blick mot -Z. Ingen solid box ligger inom
 * 3.8 m från spawn; mittkorridoren x ∈ [-2.9, 3.9] hålls helt fri.
 */
export const startGate: MapBox[] = [
  onFloor('start-col-w', -5.6, 15.4, 0.9, 5.5, 0.9, 'pillar', 'dark', { tone: 0.5 }),
  onFloor('start-col-e', 5.6, 15.4, 0.9, 5.5, 0.9, 'pillar', 'dark', { tone: 0.5 }),
  onFloor('start-plinth-w', -5.6, 15.4, 1.24, 0.34, 1.24, 'pillar', 'concrete', { tone: 0.46 }),
  onFloor('start-plinth-e', 5.6, 15.4, 1.24, 0.34, 1.24, 'pillar', 'concrete', { tone: 0.46 }),
  at('start-beam', 0, 5.95, 15.4, 12.1, 0.9, 0.9, 'structure', 'dark', { tone: 0.58 }),
  trim('start-sleeve-w', -5.6, 0.84, 15.4, 0.96, 1.0, 0.96, 'hazard', { tone: 0.62 }),
  trim('start-sleeve-e', 5.6, 0.84, 15.4, 0.96, 1.0, 0.96, 'hazard', { tone: 0.62 }),
  trim('start-cap', 0, 6.46, 15.4, 12.2, 0.12, 1.0, 'metal', { tone: 0.52 }),
  lamp('lamp-start', 0, 5.465, 15.16, 7.2, 0.07, 0.12),
];

export const spawnField: MapBox[] = [
  ...barrier('bar-s-w', -5.4, 9.4, 3.0, 'x', 0.54),
  ...barrier('bar-s-e', 5.4, 9.4, 3.0, 'x', 0.48),
  // Västra lådklustret nära spawn.
  crate('crate-s-w1', -12.2, 12.0, 1.5, 1.0, 1.5, 0.36),
  crate('crate-s-w2', -10.55, 11.55, 0.9, 0.65, 0.9, 0.68),
  crate('crate-s-w3', -12.3, 10.2, 1.0, 0.8, 1.0, 0.52),
  // Östra lådklustret nära spawn.
  crate('crate-s-e1', 12.3, 12.1, 1.4, 1.0, 1.4, 0.42),
  crate('crate-s-e2', 10.75, 11.5, 0.85, 0.65, 0.85, 0.64),
  crate('crate-s-e3', 12.3, 10.2, 1.0, 0.8, 1.0, 0.54),
];
