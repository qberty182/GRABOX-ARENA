import type { MapDefinition } from '../types';
import { architecture, litWindowBoxes } from './harbor-01/architecture';
import { hotel, pavilion, tower, workshop } from './harbor-01/buildings';
import { courtyard } from './harbor-01/courtyard';
import { enclosure } from './harbor-01/enclosure';
import { environs } from './harbor-01/environs';
import { furniture } from './harbor-01/furniture';
import { greenery } from './harbor-01/greenery';
import { signs } from './harbor-01/signs';
import { spawns } from './harbor-01/spawns';
import { streets } from './harbor-01/streets';
import { HARBOR_THEME } from './harbor-01/theme';
import { vehicles } from './harbor-01/vehicles';
import { waypoints } from './harbor-01/waypoints';
import { windowDressing } from './harbor-01/window-dress';

/**
 * HAMNFRONT 01 — GRÅBOX Deathmatch i en svensk kuststad i sen eftermiddag.
 *
 * 96 × 96 m spelbar yta (100 × 100 m golv), fyra enterbara byggnader:
 *  - Kajhotellet (NV): två våningar, lobby, loft och trappa.
 *  - Varvsverkstaden (NO): hög tegelsal med mezzanin och trappa.
 *  - Strandpaviljongen (SV): tvåvåningspaviljong med kafé och loft.
 *  - Lotsutkiken (SO): stentorn med observationsrum och lykthus.
 * Mellan dem ligger torget med HAMNFRONT-fontänen, marknadsstånd, containrar,
 * planteringar, en flakbil och stadsporten mot norra kajen. Alla ytterväggar
 * är solida och kartans öppningar (dörrar/fönster) är verkliga hål i AABB-boxarna.
 */
export const HARBOR_01: MapDefinition = {
  id: 'harbor-01',
  name: 'Harborfront 01',
  subtitle: 'GRÅBOX · coastal town in the afternoon light',
  spawn: spawns[0]!,
  theme: HARBOR_THEME,
  boxes: [
    ...enclosure,
    ...hotel,
    ...workshop,
    ...pavilion,
    ...tower,
    ...courtyard,
    // Stadsväv, möblering, fordon, fasad detaljer och grönska (nya lager).
    ...streets,
    ...furniture,
    ...vehicles,
    ...greenery,
    ...windowDressing,
    ...architecture,
    ...litWindowBoxes,
    ...environs,
  ],
  signs,
  spawns,
  waypoints,
  environs: 'harbor',
};
