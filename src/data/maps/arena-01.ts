import type { MapDefinition } from '../types';
import { gantries, controlCabin, coreLandmark, midfieldCover } from './arena-01/center';
import { enclosure } from './arena-01/enclosure';
import { northCover, northGate, skyline } from './arena-01/north';
import { signs } from './arena-01/signs';
import { spawnField, startGate } from './arena-01/south';
import { ARENA_THEME } from './arena-01/theme';

/**
 * ARENA 01 — "GRÅBOX", svensk industriträning i skymning.
 *
 * Inhägnad 36 x 36 m (innermått 35 x 35 m innanför en 0.5 m tjock mur),
 * golvtopp y = 0. Spawn (0, 0, 13.5), yaw 0 → blick mot -Z / norra portalen.
 * Fri mittkorridor x ∈ [-2.9, 3.9] från spawn till portalen. Det 10 m höga
 * landmärket KRAFTCELL 01 står strax väster om mittlinjen (x = -5.2, z = -1.8)
 * så att "ARENA 01"-skylten över norra portalen syns från spawn; KONTROLL-hytten
 * (x = 5.9, z = -3.6) balanserar bilden österut.
 *
 * Hinder: varje box med roll 'crate' eller 'cover' är ≤ 1.0 m hög och hoppbar.
 * Hög täckning: ändpelare, gantrypelare, KRAFTCELL, KONTROLL, förråd, portalkolumner.
 * Allt solitt ritas exakt som boxen (AABB, inga rampor). `solid: false` används
 * bara för tunna dekorband, lampor, skyltramar, rör och silhuetter utanför muren.
 *
 * Presentationstips till map-builder (påverkar ej kollision):
 *  - role 'beacon' + surface 'hazard' = varm orange lampa.
 *  - role 'beacon' + surface 'grate'  = upplyst glasparti (fönster/grind).
 *  - role 'crate' får tryckt lådtextur; 'hazard' får diagonal varningsrand.
 */
export const ARENA_01: MapDefinition = {
  id: 'arena-01',
  name: 'Arena 01',
  subtitle: 'GRÅBOX · Swedish industrial training ground at dusk',
  spawn: { position: [0, 0, 13.5], yaw: 0 },
  theme: ARENA_THEME,
  boxes: [
    ...enclosure,
    ...startGate,
    ...spawnField,
    ...gantries,
    ...coreLandmark,
    ...controlCabin,
    ...midfieldCover,
    ...northGate,
    ...northCover,
    ...skyline,
  ],
  signs,
};
