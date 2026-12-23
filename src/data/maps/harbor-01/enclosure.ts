import type { MapBox } from '../../types';
import { at, decor, lamp, onFloor } from './helpers';

/** Golv, kajmurar och stadsmur runt den 96 × 96 m stora spelplanen. */
export const enclosure: MapBox[] = [
  at('floor', 0, -0.25, 0, 100, 0.5, 100, 'floor', 'concrete', { tone: 0.58 }),
  onFloor('wall-n', 0, -48.5, 100, 6.2, 1.0, 'wall', 'concrete', { finish: 'stone', tone: 0.54 }),
  onFloor('wall-s', 0, 48.5, 100, 6.2, 1.0, 'wall', 'concrete', { finish: 'stone', tone: 0.54 }),
  onFloor('wall-w', -48.5, 0, 1.0, 6.2, 98, 'wall', 'concrete', { finish: 'stone', tone: 0.56 }),
  onFloor('wall-e', 48.5, 0, 1.0, 6.2, 98, 'wall', 'concrete', { finish: 'stone', tone: 0.56 }),
  decor('wall-cap-n', 0, 6.28, -48.5, 100.4, 0.2, 1.16, 'iron', { tone: 0.46 }),
  decor('wall-cap-s', 0, 6.28, 48.5, 100.4, 0.24, 1.16, 'iron', { tone: 0.46 }),
  decor('wall-cap-w', -48.5, 6.28, 0, 1.16, 0.24, 98.4, 'iron', { tone: 0.46 }),
  decor('wall-cap-e', 48.5, 6.28, 0, 1.16, 0.24, 98.4, 'iron', { tone: 0.46 }),
  // Murliv: pilastrar och sockel ger skala åt kajmurarna.
  ...[-30, -15, 0, 15, 30].flatMap((x): MapBox[] => [
    onFloor(`quay-pilaster-n-${x}`, x, -48.0, 1.0, 5.6, 0.5, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.6 }),
    onFloor(`quay-pilaster-s-${x}`, x, 48.0, 1.0, 5.6, 0.5, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.6 }),
  ]),
  ...[-30, -15, 0, 15, 30].flatMap((z): MapBox[] => [
    onFloor(`quay-pilaster-w-${z}`, -48.0, z, 0.5, 5.6, 1.0, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.6 }),
    onFloor(`quay-pilaster-e-${z}`, 48.0, z, 0.5, 5.6, 1.0, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.6 }),
  ]),
  // Hörnlyktor och räddningsbåtar som dekor längs kajen.
  lamp('lamp-corner-nw', -48.2, 6.55, -48.2, 0.3, 0.3, 0.3),
  lamp('lamp-corner-ne', 48.2, 6.55, -48.2, 0.3, 0.3, 0.3),
  lamp('lamp-corner-sw', -48.2, 6.55, 48.2, 0.3, 0.3, 0.3),
  lamp('lamp-corner-se', 48.2, 6.55, 48.2, 0.3, 0.3, 0.3),
  decor('quay-mooring-1', -22.0, 0.42, -46.6, 0.5, 0.84, 0.5, 'iron', { tone: 0.42 }),
  decor('quay-mooring-2', 22.0, 0.42, -46.6, 0.5, 0.84, 0.5, 'iron', { tone: 0.42 }),
  at('quay-lifebuoy-w', -17.0, 2.5, -47.9, 0.86, 0.86, 0.22, 'trim', 'concrete', { solid: false, finish: 'awningRed', tone: 0.72 }),
  at('quay-lifebuoy-e', 17.0, 2.5, -47.9, 0.86, 0.86, 0.22, 'trim', 'concrete', { solid: false, finish: 'awningRed', tone: 0.72 }),
];
