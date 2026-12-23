import type { ArenaTheme } from '../../types';

/**
 * ARENA 01 — "GRÅBOX": svensk industriträning i skymning.
 * Låg kvällssol i sydväst ger varmt ljus på södra/sydvästra sidorna och långa
 * skuggor in över arenan. Kall blå timme ovanför, varm horisont, orange accent.
 */
export const ARENA_THEME: ArenaTheme = {
  skyTop: 0x132542,
  skyHorizon: 0xdb9971,
  fog: 0x554c57,
  fogDensity: 0.013,
  sunColor: 0xffc092,
  sunIntensity: 3.0,
  sunPosition: [-24, 18, 26],
  ambientColor: 0x9ab2dc,
  ambientIntensity: 1.05,
  accent: 0xff7a2a,
  surfaces: {
    concrete: 0xd6cfc0,
    dark: 0x596069,
    metal: 0xb2bac0,
    grate: 0x7c858d,
    hazard: 0xffffff,
  },
};
