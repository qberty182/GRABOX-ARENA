import type { MapDefinition } from '../types';
import { ARENA_01 } from './arena-01';
import { HARBOR_01 } from './harbor-01';

export { ARENA_01, HARBOR_01 };

/** Alla spelbara kartor, i presentationsordning. */
export const MAPS: readonly MapDefinition[] = [HARBOR_01, ARENA_01];

/** Aktiva kartan som spelet startar på. */
export const DEFAULT_MAP: MapDefinition = HARBOR_01;
export const ACTIVE_MAP: MapDefinition = HARBOR_01;
