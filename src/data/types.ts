/** Declarative arena data. No Three.js or DOM types belong here. */

/** [x, y, z] in meters; y is up. */
export type Vec3Tuple = readonly [x: number, y: number, z: number];

/** Controls footstep/impact material and the fallback look of a box. */
export type SurfaceKind = 'concrete' | 'dark' | 'metal' | 'grate' | 'hazard';

/**
 * Optional presentation finish for a box. Unlike `surface` (which feeds audio
 * and stays backwards compatible), a finish lets the map builder pick a richer
 * textured material without touching gameplay data. Maps that never set it
 * keep the original five surfaces.
 */
export type FinishKind =
  | 'plaster'
  | 'brick'
  | 'stone'
  | 'trimStone'
  | 'wood'
  | 'slate'
  | 'roofMetal'
  | 'copper'
  | 'tile'
  | 'iron'
  | 'bronze'
  | 'glass'
  | 'bark'
  | 'foliage'
  | 'awningRed'
  | 'awningTeal'
  | 'awningOchre'
  | 'containerRed'
  | 'containerTeal'
  | 'containerOchre'
  | 'containerBlue'
  | 'crate'
  | 'water'
  | 'white'
  | 'teal'
  | 'red'
  | 'ochre'
  | 'flag';

/** Hints for how the map builder presents a box. */
export type BoxRole =
  | 'floor'
  | 'wall'
  | 'structure'
  | 'cover'
  | 'crate'
  | 'pillar'
  | 'trim'
  | 'accent'
  | 'beacon'
  | 'roof'
  | 'deck'
  | 'stair'
  | 'rail'
  | 'planter'
  | 'tree'
  | 'bollard'
  | 'bench'
  | 'awning'
  | 'container'
  | 'fountain'
  | 'water'
  | 'glass'
  | 'flag';

export interface MapBox {
  /** Unique, stable id. */
  id: string;
  /** Center of the box in meters. */
  position: Vec3Tuple;
  /** Full extents [width, height, depth] in meters. */
  size: Vec3Tuple;
  role: BoxRole;
  surface: SurfaceKind;
  /** Defaults to true. Set false for purely visual boxes. */
  solid?: boolean;
  /**
   * Collision-only box: stays solid for the simulation (and bots/raycasts) but
   * is skipped by the map builder, so no mesh is drawn for it. Used for the
   * hidden north-quay boundary behind the open railing.
   */
  invisible?: boolean;
  /** Optional 0..1 brightness variation used by the presenter. */
  tone?: number;
  /** Optional presentation finish (texture/material); never affects collision. */
  finish?: FinishKind;
}

export interface MapSpawn {
  /** Feet position in meters. The arena floor is y = 0. */
  position: Vec3Tuple;
  /** Yaw in radians. 0 faces -Z. */
  yaw: number;
}

export interface MapWaypoint {
  /** Unique, stable id. Ground-plane navigation nodes sit at y = 0. */
  id: string;
  position: Vec3Tuple;
  /** Undirected edges, listed on both endpoints (symmetrical). */
  links: readonly string[];
}

export interface MapSign {
  id: string;
  text: string;
  subtext?: string;
  /** Center of the sign plane in meters. */
  position: Vec3Tuple;
  /** Radians. 0 faces +Z. */
  rotationY: number;
  width: number;
  height: number;
  tone?: 'title' | 'label' | 'stencil';
}

export interface ArenaTheme {
  skyTop: number;
  skyHorizon: number;
  fog: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  /** Direction from the arena toward the sun. */
  sunPosition: Vec3Tuple;
  ambientColor: number;
  ambientIntensity: number;
  /** Warm accent used for beacons and other focal details. */
  accent: number;
  surfaces: Record<SurfaceKind, number>;
  /** Optional palette for boxes that use a `finish`. */
  finishColors?: Partial<Record<FinishKind, number>>;
}

export interface MapDefinition {
  id: string;
  name: string;
  subtitle: string;
  spawn: MapSpawn;
  theme: ArenaTheme;
  boxes: readonly MapBox[];
  signs?: readonly MapSign[];
  /** Optional respawn points; the first entry should equal `spawn`. */
  spawns?: readonly MapSpawn[];
  /** Ground-level bot navigation graph. */
  waypoints?: readonly MapWaypoint[];
  /** Optional presentation set-piece. `'harbor'` adds the harbour skyline. */
  environs?: 'harbor';
}
