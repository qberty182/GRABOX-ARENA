/**
 * Deklarativ data för den mulna nordiska hamndekoren (overcast-props,
 * overcast-water, overcast-backdrop, overcast-trees). Rena data – inga
 * Three.js-importer och ingen spellogik. Allt är dekorativt: kollisionen,
 * spawns och waypoint-nätet är orörda. Engelska strängar (skylttext m.m.).
 */

export type DressingPoint = readonly [number, number, number];

/** Tunga gjutjärnspollare längs norra kajmuren (z ≈ −47.3, undviker waypoints). */
export interface BollardAnchor {
  id: string;
  x: number;
  z: number;
  yaw: number;
}
export const bollards: readonly BollardAnchor[] = [
  { id: 'mooring-w3', x: -42.0, z: -47.3, yaw: 0.18 },
  { id: 'mooring-w2', x: -30.0, z: -47.44, yaw: -0.1 },
  { id: 'mooring-w1', x: -17.2, z: -47.3, yaw: 0.24 },
  { id: 'mooring-cw', x: -6.0, z: -47.26, yaw: 0.08 },
  { id: 'mooring-ce', x: 6.0, z: -47.26, yaw: -0.12 },
  { id: 'mooring-e1', x: 17.2, z: -47.3, yaw: 0.2 },
  { id: 'mooring-e2', x: 30.0, z: -47.26, yaw: -0.06 },
  { id: 'mooring-e3', x: 42.0, z: -47.3, yaw: 0.16 },
];

/** Slaka tampar mellan pollarhuvudena; `sag` = hur djupt mitten hänger (m). */
export interface HawserSpan {
  id: string;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  sag: number;
}
export const hawserSpans: readonly HawserSpan[] = [
  { id: 'hawser-w2-w1', fromX: -30.0, fromZ: -47.44, toX: -17.2, toZ: -47.3, sag: 0.5 },
  { id: 'hawser-w1-cw', fromX: -17.2, fromZ: -47.3, toX: -6.0, toZ: -47.26, sag: 0.34 },
  { id: 'hawser-cw-ce', fromX: -6.0, fromZ: -47.26, toX: 6.0, toZ: -47.26, sag: 0.18 },
  { id: 'hawser-ce-e1', fromX: 6.0, fromZ: -47.26, toX: 17.2, toZ: -47.3, sag: 0.36 },
  { id: 'hawser-e1-e2', fromX: 17.2, fromZ: -47.3, toX: 30.0, toZ: -47.26, sag: 0.52 },
  { id: 'hawser-e2-e3', fromX: 30.0, fromZ: -47.26, toX: 42.0, toZ: -47.3, sag: 0.28 },
];

/** Förtöjningstampar som löper upp över kajmuren och ned mot vattnet. */
export interface OverWallHawser {
  id: string;
  points: readonly DressingPoint[];
}
export const overWallHawsers: readonly OverWallHawser[] = [
  {
    // Över västra piren (x ≈ −43,7) från pollaren mooring-w3 (x = −42).
    id: 'hawser-over-wall-w',
    points: [
      [-41.98, 0.96, -47.28], [-42.05, 1.55, -47.44], [-42.35, 2.4, -47.58], [-42.8, 3.6, -47.7],
      [-43.3, 4.9, -47.8], [-43.62, 6.2, -47.9], [-43.75, 6.5, -48.12], [-43.9, 6.48, -48.72],
      [-44.12, 6.16, -49.35], [-44.5, 5.2, -50.0], [-45.0, 2.8, -50.8], [-45.4, 1.0, -51.4],
    ],
  },
  {
    id: 'hawser-over-wall-ne',
    points: [
      [42.02, 0.96, -47.28], [42.1, 1.55, -47.42], [42.45, 2.5, -47.56], [42.95, 3.7, -47.68],
      [43.35, 4.9, -47.8], [43.62, 6.2, -47.9], [43.75, 6.5, -48.12], [43.92, 6.48, -48.72],
      [44.14, 6.16, -49.35], [44.5, 5.2, -50.0], [45.0, 2.8, -50.8], [45.4, 1.0, -51.4],
    ],
  },
];

/** Coilade tampar på kajdäcket. */
export interface RopeCoil {
  id: string;
  x: number;
  z: number;
  radius: number;
  turns: number;
}
export const ropeCoils: readonly RopeCoil[] = [
  { id: 'coil-w', x: -43.8, z: -46.6, radius: 0.34, turns: 3 },
  { id: 'coil-c', x: 7.15, z: -46.8, radius: 0.31, turns: 2.6 },
  { id: 'coil-ne', x: 31.75, z: -47.5, radius: 0.3, turns: 2.4 },
  { id: 'coil-w1', x: -16.15, z: -46.85, radius: 0.29, turns: 2.5 },
];

/** Väggmonterade elskåp. rotationY 0 = front mot +Z, π/2 = front mot +X. */
export interface CabinetAnchor {
  id: string;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  width: number;
  height: number;
  depth: number;
}

export const electricalCabinets: readonly CabinetAnchor[] = [
  // Norra skåpen sitter på pirstumparna (x ±32..±50), med baksidan mot z = −48,0.
  { id: 'cab-north-east', x: 42.0, y: 2.0, z: -47.835, rotationY: 0, width: 0.72, height: 1.4, depth: 0.3 },
  { id: 'cab-north-ce', x: 37.5, y: 2.0, z: -47.835, rotationY: 0, width: 0.68, height: 1.36, depth: 0.3 },
  { id: 'cab-north-cw', x: -37.5, y: 2.0, z: -47.835, rotationY: 0, width: 0.68, height: 1.36, depth: 0.3 },
  { id: 'cab-north-west', x: -42.0, y: 2.0, z: -47.835, rotationY: 0, width: 0.72, height: 1.4, depth: 0.3 },
  { id: 'cab-workshop', x: 32.1, y: 1.55, z: -21.666, rotationY: 0, width: 0.8, height: 1.1, depth: 0.3 },
  { id: 'cab-hotel-east', x: -19.666, y: 1.6, z: -24.5, rotationY: Math.PI / 2, width: 0.68, height: 1.2, depth: 0.3 },
];

/** Parallella konduktörer längs norra kajmuren (y ≈ 3.36–3.7). */
export interface ConduitRun {
  id: string;
  x0: number;
  x1: number;
  z: number;
  y: number;
  radius: number;
  material: 'steel' | 'copper';
}

const RUN_SEGMENTS: readonly (readonly [number, number])[] = [
  [-44.2, -34.6], [34.6, 44.2], // Mellan pilastrarna på pirstumparna (±33,9/±44,9).
];
const PIPE_ROWS: readonly (readonly [number, number, 'steel' | 'copper'])[] = [
  [3.36, 0.042, 'steel'], [3.5, 0.036, 'steel'], [3.64, 0.034, 'copper'],
];
export const conduitRuns: readonly ConduitRun[] = RUN_SEGMENTS.flatMap(([x0, x1], i) =>
  PIPE_ROWS.map(([y, radius, material], row) => ({
    id: `conduit-n-${i}-${row}`, x0, x1, z: -47.835, y, radius, material,
  })),
);

/** Nedstigningsrör: tre från norra muren till marken, ett vid verkstaden. */
export interface ConduitDrop {
  id: string;
  x: number;
  z: number;
  y0: number;
  y1: number;
  radius: number;
}

export const conduitDrops: readonly ConduitDrop[] = [
  { id: 'drop-north-nw', x: -41.56, z: -47.865, y0: 0.06, y1: 3.36, radius: 0.05 },
  { id: 'drop-north-w', x: -37.08, z: -47.865, y0: 0.06, y1: 3.36, radius: 0.05 },
  { id: 'drop-north-e', x: 37.92, z: -47.865, y0: 0.06, y1: 3.36, radius: 0.05 },
  { id: 'drop-north-ne', x: 42.44, z: -47.865, y0: 0.06, y1: 3.36, radius: 0.05 },
  { id: 'drop-workshop', x: 32.86, z: -21.775, y0: 0.06, y1: 2.96, radius: 0.045 },
];

/** Varningsskyltar (canvas-texturerade plåtar). All text är engelsk. */
export type DressingSignTone = 'danger' | 'caution' | 'quay' | 'notice' | 'hardhat';

export interface DressingSignAnchor {
  id: string;
  /** Huvudtext; " · " delar upp skylten på två rader. */
  text: string;
  subtext: string;
  tone: DressingSignTone;
  position: DressingPoint;
  rotationY: number;
  width: number;
  height: number;
}

export const dressingSigns: readonly DressingSignAnchor[] = [
  {
    id: 'sign-danger-north', text: 'DANGER · HIGH VOLTAGE', subtext: 'ISOLATE BEFORE SERVICE', tone: 'danger',
    position: [42.0, 2.98, -47.935], rotationY: 0, width: 0.9, height: 0.34,
  },
  {
    id: 'sign-quay-edge', text: 'QUAY EDGE · NO ACCESS', subtext: 'AUTHORISED PERSONNEL ONLY', tone: 'quay',
    position: [46.3, 2.12, -47.94], rotationY: 0, width: 1.4, height: 0.42,
  },
  {
    id: 'sign-slippery-gate', text: 'SLIPPERY WHEN WET', subtext: 'CAUTION · WET DECK', tone: 'caution',
    position: [5.2, 2.15, -18.47], rotationY: 0, width: 0.7, height: 0.5,
  },
  {
    id: 'sign-hardhat-workshop', text: 'HARD HAT AREA', subtext: 'SHIPYARD WORKSHOP', tone: 'hardhat',
    position: [32.2, 4.15, -21.79], rotationY: 0, width: 1.0, height: 0.42,
  },
  {
    id: 'sign-mooring-north', text: 'MOORING AREA · KEEP CLEAR', subtext: 'NORTH QUAY · BERTH 02', tone: 'notice',
    position: [-46.25, 2.15, -47.935], rotationY: 0, width: 1.6, height: 0.44,
  },
  {
    id: 'sign-nosmoking-workshop', text: 'NO SMOKING · FLAMMABLE STORE', subtext: 'SHIPYARD WORKSHOP', tone: 'danger',
    position: [28.2, 4.15, -21.79], rotationY: 0, width: 1.35, height: 0.42,
  },
];

/** Lastpallstrappar i fickor längs norra kajen (z < −46.2). */
export interface PalletStackAnchor {
  id: string;
  x: number;
  z: number;
  yaw: number;
  pallets: number;
  crates: number;
  tarp: boolean;
}
export const palletStacks: readonly PalletStackAnchor[] = [
  { id: 'pallets-east', x: 44.9, z: -47.05, yaw: 0.05, pallets: 3, crates: 0, tarp: true },
  { id: 'pallets-west', x: -44.9, z: -47.0, yaw: -0.04, pallets: 3, crates: 1, tarp: false },
  { id: 'pallets-mid', x: 8.3, z: -47.35, yaw: 0.03, pallets: 2, crates: 2, tarp: false },
  { id: 'pallets-ne', x: 34.2, z: -47.05, yaw: -0.05, pallets: 2, crates: 0, tarp: true },
];

/** Ståltunnor (blå eller rostbruna) i klungor vid pallarna och kajhörnen. */
export interface DrumAnchor {
  id: string;
  x: number;
  z: number;
  yaw: number;
  kind: 'blue' | 'rust';
}
export const drums: readonly DrumAnchor[] = [
  { id: 'drum-e1', x: 43.35, z: -46.45, yaw: 0.2, kind: 'blue' },
  { id: 'drum-e2', x: 43.0, z: -46.98, yaw: 1.0, kind: 'rust' },
  { id: 'drum-e3', x: 43.65, z: -46.98, yaw: 2.0, kind: 'rust' },
  { id: 'drum-w1', x: -46.1, z: -46.35, yaw: 0.3, kind: 'rust' },
  { id: 'drum-w2', x: -46.45, z: -46.95, yaw: 1.2, kind: 'blue' },
  { id: 'drum-c1', x: 9.75, z: -46.85, yaw: 0.5, kind: 'blue' },
  { id: 'drum-c2', x: 10.3, z: -47.1, yaw: 2.0, kind: 'rust' },
  { id: 'drum-ne1', x: 35.55, z: -46.55, yaw: 0.4, kind: 'blue' },
  { id: 'drum-ne2', x: 35.9, z: -47.0, yaw: 1.7, kind: 'rust' },
  { id: 'drum-ne3', x: 35.35, z: -47.12, yaw: 2.5, kind: 'rust' },
];

/** Livbojar på norra muren (mellan befintliga armaturer och ivy). */
export interface LifebuoyAnchor {
  id: string;
  x: number;
  y: number;
  z: number;
}
export const lifebuoys: readonly LifebuoyAnchor[] = [
  { id: 'buoy-north-w', x: -47.85, y: 2.15, z: -47.86 },
  { id: 'buoy-north-e', x: 47.85, y: 2.15, z: -47.86 },
];

/** Korta kättingräcken i kajens nordvästra och nordöstra hörn. */
export interface ChainRailAnchor {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  height: number;
  sag: number;
}
export const chainRails: readonly ChainRailAnchor[] = [
  { id: 'chain-nw', x0: -47.2, z0: -47.35, x1: -47.2, z1: -45.8, height: 0.95, sag: 0.22 },
  { id: 'chain-ne', x0: 47.2, z0: -47.35, x1: 47.2, z1: -45.8, height: 0.95, sag: 0.22 },
];

/** Diskreta pöl-ringar på stora våta partier (shader i overcast-water). */
export interface PuddleRippleAnchor {
  id: string;
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
}
export const puddleRipples: readonly PuddleRippleAnchor[] = [
  { id: 'ripple-plaza-n', x: 2.7, z: 11.3, radiusX: 2.1, radiusZ: 0.78 },
  { id: 'ripple-plaza-e', x: 7.7, z: 2.1, radiusX: 2.2, radiusZ: 0.9 },
  { id: 'ripple-plaza-c', x: 1.5, z: -7.5, radiusX: 2.3, radiusZ: 0.87 },
];

/** Nordiska träd: 15 fotavtryck från de borttagna palmerna (sydöst/sydväst flyttade ~0,4 m från parkerade fordon). */
export interface NordicTreeAnchor {
  id: string;
  x: number;
  z: number;
  yaw: number;
  species: 'pine' | 'spruce';
  /** Stamhöjd i meter (kronan når strax ovanför). */
  height: number;
  /** Vindböjning i meter vid toppen (positiv = mot +X/öst). */
  lean: number;
}
export const nordicTrees: readonly NordicTreeAnchor[] = [
  { id: 'tree-plaza-w', x: -21.8, z: 12.2, yaw: 0.4, species: 'pine', height: 8.6, lean: 0.85 },
  { id: 'tree-plaza-e', x: 21.6, z: 12.0, yaw: 2.2, species: 'spruce', height: 8.6, lean: 0.5 },
  { id: 'tree-south-w', x: -31.0, z: 46.35, yaw: 1.0, species: 'pine', height: 8.2, lean: 0.4 },
  { id: 'tree-south-e', x: 12.5, z: 46.45, yaw: 2.6, species: 'pine', height: 7.7, lean: 0.2 },
  { id: 'tree-quay-w', x: -14.0, z: -46.0, yaw: 0.8, species: 'pine', height: 8.0, lean: 0.55 },
  { id: 'tree-quay-e', x: 40.0, z: -46.0, yaw: 2.0, species: 'pine', height: 8.8, lean: 0.5 },
  { id: 'tree-west', x: -46.0, z: 26.0, yaw: 1.6, species: 'spruce', height: 8.0, lean: 0.32 },
  { id: 'tree-east', x: 46.0, z: -33.0, yaw: 0.3, species: 'pine', height: 7.6, lean: -0.3 },
  { id: 'tree-court-w', x: -24.4, z: 18.4, yaw: 0.7, species: 'pine', height: 8.1, lean: 0.7 },
  { id: 'tree-court-e', x: 25.4, z: 16.2, yaw: 2.7, species: 'spruce', height: 8.3, lean: 0.65 },
  { id: 'tree-se', x: 34.0, z: 42.3, yaw: 0.9, species: 'spruce', height: 7.4, lean: 0.1 },
  { id: 'tree-sw', x: -33.8, z: 42.4, yaw: 2.3, species: 'pine', height: 8.1, lean: 0.35 },
  { id: 'tree-se2', x: 43.6, z: 43.4, yaw: 1.3, species: 'spruce', height: 7.2, lean: -0.28 },
  { id: 'tree-sw2', x: -43.6, z: 43.8, yaw: 2.9, species: 'pine', height: 7.8, lean: 0.7 },
  { id: 'tree-nw', x: -34.2, z: -40.2, yaw: 1.8, species: 'spruce', height: 8.6, lean: 0.38 },
];
