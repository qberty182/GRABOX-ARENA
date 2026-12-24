import type { MapBox } from '../../types';
import { at, decor, lamp, onFloor } from './helpers';

/** Golv, kajmurar och stadsmur runt den 96 × 96 m stora spelplanen. */
export const enclosure: MapBox[] = [
  at('floor', 0, -0.25, 0, 100, 0.5, 100, 'floor', 'concrete', { tone: 0.58 }),
  // Norra kajen är öppen mellan x = -32 och 32 (räcke + låg kant i
  // quay-edge.ts). Den gamla muren finns kvar som osynlig, solid
  // kollisionsgräns med innerytan exakt på z = -48,0; map-builder hoppar över
  // den så att havsutsikten öppnas utan att spelare/botar kan gå i vattnet.
  onFloor('wall-n', 0, -48.5, 100, 6.2, 1.0, 'wall', 'concrete', {
    finish: 'stone', tone: 0.54, invisible: true,
  }),
  // Synliga pirstumpar på ömse sidor om öppningen: x -50..-32 och 32..50.
  onFloor('quay-pier-nw', -41, -48.5, 18, 6.2, 1.0, 'wall', 'concrete', { finish: 'stone', tone: 0.54 }),
  onFloor('quay-pier-ne', 41, -48.5, 18, 6.2, 1.0, 'wall', 'concrete', { finish: 'stone', tone: 0.54 }),
  onFloor('wall-s', 0, 48.5, 100, 6.2, 1.0, 'wall', 'concrete', { finish: 'stone', tone: 0.54 }),
  onFloor('wall-w', -48.5, 0, 1.0, 6.2, 98, 'wall', 'concrete', { finish: 'stone', tone: 0.56 }),
  onFloor('wall-e', 48.5, 0, 1.0, 6.2, 98, 'wall', 'concrete', { finish: 'stone', tone: 0.56 }),
  // Taklisten är delad så att inget lock hänger över den öppna kajen.
  decor('wall-cap-nw', -41, 6.28, -48.5, 18.4, 0.2, 1.16, 'iron', { tone: 0.46 }),
  decor('wall-cap-ne', 41, 6.28, -48.5, 18.4, 0.2, 1.16, 'iron', { tone: 0.46 }),
  decor('wall-cap-s', 0, 6.28, 48.5, 100.4, 0.24, 1.16, 'iron', { tone: 0.46 }),
  decor('wall-cap-w', -48.5, 6.28, 0, 1.16, 0.24, 98.4, 'iron', { tone: 0.46 }),
  decor('wall-cap-e', 48.5, 6.28, 0, 1.16, 0.24, 98.4, 'iron', { tone: 0.46 }),
  // Murliv: pilastrar och sockel ger skala åt kajmurarna. Norra pilastrarna
  // sitter bara på de kvarvarande pirstumparna, utanför öppningen.
  ...[-49.0, -44.9, -33.9, 33.9, 44.9, 49.0].flatMap((x): MapBox[] => [
    onFloor(`quay-pilaster-n-${x}`, x, -48.0, 1.0, 5.6, 0.5, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.6 }),
  ]),
  ...[-30, -15, 0, 15, 30].flatMap((x): MapBox[] => [
    onFloor(`quay-pilaster-s-${x}`, x, 48.0, 1.0, 5.6, 0.5, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.6 }),
  ]),
  ...[-30, -15, 0, 15, 30].flatMap((z): MapBox[] => [
    onFloor(`quay-pilaster-w-${z}`, -48.0, z, 0.5, 5.6, 1.0, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.6 }),
    onFloor(`quay-pilaster-e-${z}`, 48.0, z, 0.5, 5.6, 1.0, 'pillar', 'concrete', { finish: 'trimStone', tone: 0.6 }),
  ]),
  // Hörnlyktor och räddningsbåtar som dekor längs kajen/murarna.
  lamp('lamp-corner-nw', -48.2, 6.55, -48.2, 0.3, 0.3, 0.3),
  lamp('lamp-corner-ne', 48.2, 6.55, -48.2, 0.3, 0.3, 0.3),
  lamp('lamp-corner-sw', -48.2, 6.55, 48.2, 0.3, 0.3, 0.3),
  lamp('lamp-corner-se', 48.2, 6.55, 48.2, 0.3, 0.3, 0.3),
  // Pollare på kajdäcket (amberlyktorna i overcast-lamp-anchors står på dessa).
  decor('quay-mooring-1', -22.0, 0.42, -46.6, 0.5, 0.84, 0.5, 'iron', { tone: 0.42 }),
  decor('quay-mooring-2', 22.0, 0.42, -46.6, 0.5, 0.84, 0.5, 'iron', { tone: 0.42 }),
  // Livbojarna flyttade från den öppna norra kajen till väst-/östmuren.
  at('quay-lifebuoy-w', -47.9, 2.5, -15.0, 0.22, 0.86, 0.86, 'trim', 'concrete', { solid: false, finish: 'awningRed', tone: 0.72 }),
  at('quay-lifebuoy-e', 47.9, 2.5, -15.0, 0.22, 0.86, 0.86, 'trim', 'concrete', { solid: false, finish: 'awningRed', tone: 0.72 }),
];
