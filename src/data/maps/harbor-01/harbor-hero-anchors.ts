/**
 * Deklarativ layout för Harborfront 01:s Blender-byggda hero-props (original, CC0).
 * Modellerna är laddade asynkront ur public/models/harbor-hero/ och instansierade
 * per material. Här ligger bara data: filnamn, fotavtryck, placeringar och den
 * fasta relationen till kajöppningen. Ingen kollision, inga spawns/waypoints.
 *
 * Koordinater i meter; yaw i radianer kring Y (rotation moturs). Kranarna är
 * byggda med bommen längs +X och foten i origin. Fartygen har långskeppet längs
 * X och vattenlinjen på lokal y = waterline.
 */

export type HarborHeroKind =
  | 'gantryCrane'
  | 'distantShip'
  | 'bollardRope'
  | 'wornPallet'
  | 'electricalCabinet'
  | 'conduitRun';

export interface HarborHeroSpec {
  /** Publik sökväg relativt public/ (resolvas via assetUrl). */
  file: string;
  /** Statusnyckel i window.__GRABOX__.getAssets(). */
  statusKey: string;
  /** Fotavtryck [X, Z] i meter vid skala 1 (för layout- och sikttester). */
  footprint: readonly [number, number];
  /** Ungefärlig totalhöjd i meter vid skala 1. */
  height: number;
  /** Lokal vattenlinje (y) för fartyg; används för att lägga skrovet i havet. */
  waterline?: number;
  /** true = markfäste; false = vägg-/kranfäste där authorad origin behålls. */
  ground: boolean;
}

export const HARBOR_HERO_SPECS: Record<HarborHeroKind, HarborHeroSpec> = {
  gantryCrane: {
    file: 'models/harbor-hero/gantry-crane.glb',
    statusKey: 'model:harbor-hero:gantry-crane',
    footprint: [43, 8.6],
    height: 29.2,
    ground: true,
  },
  distantShip: {
    file: 'models/harbor-hero/distant-ship.glb',
    statusKey: 'model:harbor-hero:distant-ship',
    footprint: [58, 9.5],
    height: 24,
    waterline: 2.0,
    ground: true,
  },
  bollardRope: {
    file: 'models/harbor-hero/bollard-rope.glb',
    statusKey: 'model:harbor-hero:bollard-rope',
    footprint: [1.25, 1.25],
    height: 1.08,
    ground: true,
  },
  wornPallet: {
    file: 'models/harbor-hero/worn-pallet.glb',
    statusKey: 'model:harbor-hero:worn-pallet',
    footprint: [1.2, 1.0],
    height: 0.16,
    ground: true,
  },
  electricalCabinet: {
    file: 'models/harbor-hero/electrical-cabinet.glb',
    statusKey: 'model:harbor-hero:electrical-cabinet',
    footprint: [0.9, 0.42],
    height: 1.72,
    ground: true,
  },
  conduitRun: {
    file: 'models/harbor-hero/conduit-run.glb',
    statusKey: 'model:harbor-hero:conduit-run',
    footprint: [4.0, 0.18],
    height: 1.0,
    ground: false,
  },
};

export interface HarborHeroPlacement {
  id: string;
  kind: HarborHeroKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** Havets och kajens gemensamma höjd vid norra kanten. */
export const HARBOR_SEA_Y = -0.6;

/**
 * Två portalkranar i vattnet norr om den öppna kajen. Den västra står närmast
 * och sträcker bommen in över öppningen; den östra är större i perspektivet och
 * ligger längre ut i dimman. Bommen på kran A når fram till x ≈ 6,7, z ≈ −70,5.
 */
export const HARBOR_HERO_CRANES: readonly HarborHeroPlacement[] = [
  { id: 'hero-crane-west', kind: 'gantryCrane', x: -25, y: 0, z: -66, yaw: 0.14, scale: 1.0 },
  { id: 'hero-crane-east', kind: 'gantryCrane', x: 27, y: 0, z: -78, yaw: Math.PI - 0.22, scale: 0.9 },
];

/**
 * Två lastfartyg längre ut i dimman, med vattenlinjen på havet. De ligger
 * bakom kranarna och läses som mörka, mjuka silhuetter genom dimman.
 */
export const HARBOR_HERO_SHIPS: readonly HarborHeroPlacement[] = [
  { id: 'hero-ship-west', kind: 'distantShip', x: -22, y: HARBOR_SEA_Y - 2.0, z: -96, yaw: 0.18, scale: 1.0 },
  { id: 'hero-ship-east', kind: 'distantShip', x: 29, y: HARBOR_SEA_Y - 2.0, z: -112, yaw: -0.28, scale: 0.9 },
];

/**
 * Gjutjärnspollare med lindade trossar längs den öppna kajkanten. De varvar
 * de befintliga pollarna (x = ±6, ±17,2, ±30, ±42) och står strax innanför
 * den osynliga kollisionsgränsen z = −48,0.
 */
export const HARBOR_HERO_BOLLARDS: readonly HarborHeroPlacement[] = [
  { id: 'hero-bollard-w2', kind: 'bollardRope', x: -24.8, y: 0, z: -47.39, yaw: 0.22, scale: 1.0 },
  { id: 'hero-bollard-w1', kind: 'bollardRope', x: -12.6, y: 0, z: -47.42, yaw: -0.18, scale: 1.02 },
  { id: 'hero-bollard-c', kind: 'bollardRope', x: 0.9, y: 0, z: -47.36, yaw: 0.12, scale: 0.98 },
  { id: 'hero-bollard-e1', kind: 'bollardRope', x: 13.2, y: 0, z: -47.42, yaw: -0.28, scale: 1.0 },
  { id: 'hero-bollard-e2', kind: 'bollardRope', x: 25.8, y: 0, z: -47.38, yaw: 0.2, scale: 1.03 },
];

/**
 * Slitna träpallar: två travade högar och tre enstaka pallar i fickorna längs
 * kajen. y = 0,158 respektive 0,316 för staplade pallar (pallet ~0,158 m tjock).
 */
export const HARBOR_HERO_PALLETS: readonly HarborHeroPlacement[] = [
  { id: 'hero-pallet-w3', kind: 'wornPallet', x: -28.8, y: 0.316, z: -47.02, yaw: 0.18, scale: 1.0 },
  { id: 'hero-pallet-w2', kind: 'wornPallet', x: -28.67, y: 0.158, z: -47.06, yaw: -0.07, scale: 0.98 },
  { id: 'hero-pallet-w1', kind: 'wornPallet', x: -28.82, y: 0, z: -47.0, yaw: 0.07, scale: 1.02 },
  { id: 'hero-pallet-wb2', kind: 'wornPallet', x: -20.2, y: 0.158, z: -47.03, yaw: -0.12, scale: 0.96 },
  { id: 'hero-pallet-wb1', kind: 'wornPallet', x: -20.08, y: 0, z: -47.0, yaw: -0.24, scale: 1.0 },
  { id: 'hero-pallet-c1', kind: 'wornPallet', x: 3.4, y: 0, z: -47.03, yaw: 0.38, scale: 1.0 },
  { id: 'hero-pallet-e3', kind: 'wornPallet', x: 19.92, y: 0.316, z: -47.08, yaw: 0.16, scale: 0.97 },
  { id: 'hero-pallet-e2', kind: 'wornPallet', x: 19.8, y: 0.158, z: -47.04, yaw: 0.03, scale: 1.0 },
  { id: 'hero-pallet-e1', kind: 'wornPallet', x: 19.78, y: 0, z: -47.02, yaw: 0.1, scale: 1.02 },
  { id: 'hero-pallet-e4', kind: 'wornPallet', x: 27.8, y: 0, z: -47.16, yaw: -0.3, scale: 0.98 },
];

/**
 * Tre industriella elskåp: två fristående kraftskåp vid kajens öppning och ett
 * mot verkstadens södra tegelvägg. Fronten vetter mot +Z (söder/planen).
 */
export const HARBOR_HERO_CABINETS: readonly HarborHeroPlacement[] = [
  { id: 'hero-cabinet-quay-w', kind: 'electricalCabinet', x: -31.35, y: 0, z: -47.62, yaw: 0.05, scale: 1.0 },
  { id: 'hero-cabinet-quay-e', kind: 'electricalCabinet', x: 31.35, y: 0, z: -47.62, yaw: -0.04, scale: 1.0 },
  { id: 'hero-cabinet-workshop', kind: 'electricalCabinet', x: 22.4, y: 0, z: -21.6, yaw: 0, scale: 0.96 },
];

/**
 * Utanpåliggande rör- och kabelskenor: två högt på kajmurarna, två över
 * verkstadsportarna, en på hotellets östfasad och en på Lotsutkikens norra fasad.
 * Backen ligger på z = 0 i modellen; därför sitter ankaret strax framför väggen.
 */
export const HARBOR_HERO_CONDUITS: readonly HarborHeroPlacement[] = [
  { id: 'hero-conduit-pier-w', kind: 'conduitRun', x: -41.2, y: 5.15, z: -47.98, yaw: 0, scale: 1.0 },
  { id: 'hero-conduit-pier-e', kind: 'conduitRun', x: 41.2, y: 5.15, z: -47.98, yaw: 0, scale: 1.0 },
  { id: 'hero-conduit-workshop-w', kind: 'conduitRun', x: 27.3, y: 3.15, z: -21.79, yaw: 0, scale: 1.0 },
  { id: 'hero-conduit-workshop-e', kind: 'conduitRun', x: 36.9, y: 3.15, z: -21.79, yaw: 0, scale: 1.0 },
  { id: 'hero-conduit-hotel', kind: 'conduitRun', x: -19.81, y: 3.15, z: -27.2, yaw: Math.PI / 2, scale: 1.0 },
  { id: 'hero-conduit-tower', kind: 'conduitRun', x: 31.0, y: 3.1, z: 23.78, yaw: Math.PI, scale: 1.0 },
];

/** Hela hero-lagret i en lista (används av renderaren och layouttester). */
export const HARBOR_HERO_LAYOUT: readonly HarborHeroPlacement[] = [
  ...HARBOR_HERO_CRANES,
  ...HARBOR_HERO_SHIPS,
  ...HARBOR_HERO_BOLLARDS,
  ...HARBOR_HERO_PALLETS,
  ...HARBOR_HERO_CABINETS,
  ...HARBOR_HERO_CONDUITS,
];

/** Förväntat antal instanser per typ (för QA och draw-call-budget). */
export const HARBOR_HERO_COUNTS: Record<HarborHeroKind, number> = {
  gantryCrane: HARBOR_HERO_CRANES.length,
  distantShip: HARBOR_HERO_SHIPS.length,
  bollardRope: HARBOR_HERO_BOLLARDS.length,
  wornPallet: HARBOR_HERO_PALLETS.length,
  electricalCabinet: HARBOR_HERO_CABINETS.length,
  conduitRun: HARBOR_HERO_CONDUITS.length,
};

/** Maximalt antal draw calls för hela hero-lagret (en InstancedMesh per material). */
export const HARBOR_HERO_MAX_DRAW_CALLS = 32;
