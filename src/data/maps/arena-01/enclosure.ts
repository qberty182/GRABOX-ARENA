import type { MapBox } from '../../types';
import { at, lamp, onFloor, trim } from './helpers';

/**
 * Inhägnad: golv, fyra väggar, sockellister, pilastrar, hörnskydd, rör och portar.
 * Innermått 35 x 35 m mellan väggarna (x, z ∈ [-17.5, 17.5]); golvtopp y = 0.
 */
export const enclosure: MapBox[] = [
  at('floor', 0, -0.25, 0, 38.4, 0.5, 38.4, 'floor', 'concrete', { tone: 0.5 }),
  onFloor('wall-n', 0, -18.0, 38.0, 6.5, 1.0, 'wall', 'concrete', { tone: 0.42 }),
  onFloor('wall-s', 0, 18.0, 38.0, 6.5, 1.0, 'wall', 'concrete', { tone: 0.42 }),
  onFloor('wall-w', -18.0, 0, 1.0, 6.5, 35.0, 'wall', 'concrete', { tone: 0.45 }),
  onFloor('wall-e', 18.0, 0, 1.0, 6.5, 35.0, 'wall', 'concrete', { tone: 0.45 }),
  trim('cap-n', 0, 6.7, -18.0, 38.4, 0.4, 1.18, 'dark', { tone: 0.55 }),
  trim('cap-s', 0, 6.7, 18.0, 38.4, 0.4, 1.18, 'dark', { tone: 0.55 }),
  trim('cap-w', -18.0, 6.7, 0, 1.18, 0.4, 34.8, 'dark', { tone: 0.55 }),
  trim('cap-e', 18.0, 6.7, 0, 1.18, 0.4, 34.8, 'dark', { tone: 0.55 }),
  // Orange varningslist längs väggfoten (målad, 6 cm framför väggen).
  trim('skirt-n', 0, 0.1, -17.47, 36.0, 0.14, 0.05, 'hazard', { tone: 0.62 }),
  trim('skirt-s', 0, 0.1, 17.47, 36.0, 0.14, 0.05, 'hazard', { tone: 0.62 }),
  trim('skirt-w', -17.47, 0.1, 0, 0.05, 0.14, 34.96, 'hazard', { tone: 0.62 }),
  trim('skirt-e', 17.47, 0.1, 0, 0.05, 0.14, 34.96, 'hazard', { tone: 0.62 }),
  // Pilastrar ger väggarna rytm och fångar kvällsljuset.
  // Sidopilastrar: z -12, -2.6, 5.2, 13.5 lämnar plats för väggskylt (z -5.6) och port (z 10.2).
  at('pilaster-w-1', -17.2, 3.25, -12, 0.6, 6.5, 0.8, 'pillar', 'concrete', { tone: 0.34 }),
  at('pilaster-w-2', -17.2, 3.25, -2.6, 0.6, 6.5, 0.8, 'pillar', 'concrete', { tone: 0.36 }),
  at('pilaster-w-3', -17.2, 3.25, 5.2, 0.6, 6.5, 0.8, 'pillar', 'concrete', { tone: 0.34 }),
  at('pilaster-w-4', -17.2, 3.25, 13.5, 0.6, 6.5, 0.8, 'pillar', 'concrete', { tone: 0.36 }),
  at('pilaster-e-1', 17.2, 3.25, -12, 0.6, 6.5, 0.8, 'pillar', 'concrete', { tone: 0.36 }),
  at('pilaster-e-2', 17.2, 3.25, -2.6, 0.6, 6.5, 0.8, 'pillar', 'concrete', { tone: 0.34 }),
  at('pilaster-e-3', 17.2, 3.25, 5.2, 0.6, 6.5, 0.8, 'pillar', 'concrete', { tone: 0.36 }),
  at('pilaster-e-4', 17.2, 3.25, 13.5, 0.6, 6.5, 0.8, 'pillar', 'concrete', { tone: 0.34 }),
  at('pilaster-n-1', -16.9, 3.25, -17.22, 0.8, 6.5, 0.56, 'pillar', 'concrete', { tone: 0.34 }),
  at('pilaster-n-2', -8.2, 3.25, -17.22, 0.8, 6.5, 0.56, 'pillar', 'concrete', { tone: 0.36 }),
  at('pilaster-n-3', 8.2, 3.25, -17.22, 0.8, 6.5, 0.56, 'pillar', 'concrete', { tone: 0.34 }),
  at('pilaster-n-4', 16.9, 3.25, -17.22, 0.8, 6.5, 0.56, 'pillar', 'concrete', { tone: 0.36 }),
  at('pilaster-s-1', -16.9, 3.25, 17.22, 0.8, 6.5, 0.56, 'pillar', 'concrete', { tone: 0.36 }),
  at('pilaster-s-2', -8.2, 3.25, 17.22, 0.8, 6.5, 0.56, 'pillar', 'concrete', { tone: 0.34 }),
  at('pilaster-s-3', 8.2, 3.25, 17.22, 0.8, 6.5, 0.56, 'pillar', 'concrete', { tone: 0.36 }),
  at('pilaster-s-4', 16.9, 3.25, 17.22, 0.8, 6.5, 0.56, 'pillar', 'concrete', { tone: 0.34 }),
  // Hörnskydd i varningsfärg (visuella band på väggarna).
  trim('corner-nw-w', -17.42, 2.9, -16.85, 0.14, 5.6, 0.6, 'hazard', { tone: 0.56 }),
  trim('corner-nw-n', -16.95, 2.9, -17.42, 0.6, 5.6, 0.14, 'hazard', { tone: 0.56 }),
  trim('corner-ne-w', 17.42, 2.9, -16.85, 0.14, 5.6, 0.6, 'hazard', { tone: 0.56 }),
  trim('corner-ne-n', 16.95, 2.9, -17.42, 0.6, 5.6, 0.14, 'hazard', { tone: 0.56 }),
  trim('corner-sw-w', -17.42, 2.9, 16.85, 0.14, 5.6, 0.6, 'hazard', { tone: 0.56 }),
  trim('corner-sw-s', -16.95, 2.9, 17.42, 0.6, 5.6, 0.14, 'hazard', { tone: 0.56 }),
  trim('corner-se-w', 17.42, 2.9, 16.85, 0.14, 5.6, 0.6, 'hazard', { tone: 0.56 }),
  trim('corner-se-s', 16.95, 2.9, 17.42, 0.6, 5.6, 0.14, 'hazard', { tone: 0.56 }),
  // Rörelser och rör (dekor ovanför skylthöjd).
  trim('pipe-w-1', -17.42, 5.45, 0, 0.14, 0.14, 30.0, 'metal', { tone: 0.34 }),
  trim('pipe-w-2', -17.43, 5.2, 0, 0.08, 0.08, 30.0, 'metal', { tone: 0.46 }),
  trim('pipe-e-1', 17.42, 5.45, 0, 0.14, 0.14, 30.0, 'metal', { tone: 0.34 }),
  trim('pipe-e-2', 17.43, 5.2, 0, 0.08, 0.08, 30.0, 'metal', { tone: 0.46 }),
  trim('pipe-n', 0, 5.28, -17.42, 28.0, 0.12, 0.12, 'metal', { tone: 0.4 }),
  trim('pipe-s', 0, 5.3, 17.42, 28.0, 0.12, 0.12, 'metal', { tone: 0.4 }),
  trim('downpipe-nw', -17.36, 3.0, -16.0, 0.16, 6.0, 0.16, 'dark', { tone: 0.32 }),
  trim('downpipe-ne', 17.36, 3.0, -16.0, 0.16, 6.0, 0.16, 'dark', { tone: 0.32 }),
  trim('downpipe-sw', -17.36, 3.0, 16.0, 0.16, 6.0, 0.16, 'dark', { tone: 0.32 }),
  trim('downpipe-se', 17.36, 3.0, 16.0, 0.16, 6.0, 0.16, 'dark', { tone: 0.32 }),
  // Markörlampor på murens hörn.
  lamp('lamp-corner-nw', -18.0, 7.04, -18.0, 0.26, 0.24, 0.26),
  lamp('lamp-corner-ne', 18.0, 7.04, -18.0, 0.26, 0.24, 0.26),
  lamp('lamp-corner-sw', -18.0, 7.04, 18.0, 0.26, 0.24, 0.26),
  lamp('lamp-corner-se', 18.0, 7.04, 18.0, 0.26, 0.24, 0.26),
  // Serviceportar på öst- och västväggen.
  trim('door-w-panel', -17.43, 1.72, 10.2, 0.12, 3.3, 3.0, 'metal', { tone: 0.26 }),
  trim('door-w-top', -17.38, 3.44, 10.2, 0.16, 0.16, 3.3, 'hazard', { tone: 0.56 }),
  trim('door-w-l', -17.38, 1.72, 8.62, 0.16, 3.3, 0.16, 'hazard', { tone: 0.56 }),
  trim('door-w-r', -17.38, 1.72, 11.78, 0.16, 3.3, 0.16, 'hazard', { tone: 0.56 }),
  trim('door-w-band', -17.355, 1.45, 10.2, 0.04, 0.2, 2.7, 'hazard', { tone: 0.62 }),
  trim('door-e-panel', 17.43, 1.72, 10.2, 0.12, 3.3, 3.0, 'metal', { tone: 0.26 }),
  trim('door-e-top', 17.38, 3.44, 10.2, 0.16, 0.16, 3.3, 'hazard', { tone: 0.56 }),
  trim('door-e-l', 17.38, 1.72, 8.62, 0.16, 3.3, 0.16, 'hazard', { tone: 0.56 }),
  trim('door-e-r', 17.38, 1.72, 11.78, 0.16, 3.3, 0.16, 'hazard', { tone: 0.56 }),
  trim('door-e-band', 17.355, 1.45, 10.2, 0.04, 0.2, 2.7, 'hazard', { tone: 0.62 }),
];
