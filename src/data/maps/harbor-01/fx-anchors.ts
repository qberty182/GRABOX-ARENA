/**
 * Deklarativa ankare för levande världseffekter (renderas av world-life.ts):
 * rök, glöd, flaggor, vimplar, kablar, blinkljus och fönsterglitter. Inga
 * Three.js-typer och ingen spellogik – bara positioner och parametrar.
 */

export type Vec3 = readonly [number, number, number];

export interface SmokeAnchor {
  id: string;
  position: Vec3;
  /** Hur högt plymen stiger innan den tonar ut (m). */
  rise: number;
  /** Hur långt vinden bär den (m). */
  drift: number;
  /** Startradie i meter. */
  size: number;
  kind: 'light' | 'dark' | 'steam' | 'fire';
  puffs: number;
  /** 0..1 hur tät plymen är. */
  density: number;
}

export const smokeAnchors: readonly SmokeAnchor[] = [
  // Fjärran skorsten på östra udden: stor, långsam rökpelare mot himlen.
  { id: 'smoke-chimney-far', position: [56, 44.4, 38], rise: 26, drift: 20, size: 5.2, kind: 'light', puffs: 22, density: 0.62 },
  // Varvsverkstadens skorsten.
  { id: 'smoke-workshop', position: [23.2, 9.55, -37.6], rise: 11, drift: 8, size: 2.1, kind: 'light', puffs: 16, density: 0.58 },
  // Takkupans skorsten på hotellet (tunnare).
  { id: 'smoke-hotel', position: [-35.4, 8.95, -33.2], rise: 7, drift: 5, size: 1.45, kind: 'light', puffs: 11, density: 0.4 },
  // Utbrända bilar: mörk, fet rök med glöd.
  { id: 'smoke-burnt-tower', position: [39.55, 1.35, 32.6], rise: 8.5, drift: 4.6, size: 1.55, kind: 'dark', puffs: 18, density: 0.62 },
  { id: 'smoke-burnt-south', position: [23.0, 1.3, 44.75], rise: 7.5, drift: 4.2, size: 1.45, kind: 'dark', puffs: 16, density: 0.6 },
  // Eldtunnan i hotellets bakgård och ånga från kajkiosken.
  { id: 'smoke-fire-drum', position: [-40.4, 1.3, -43.9], rise: 5.5, drift: 2.6, size: 0.95, kind: 'fire', puffs: 10, density: 0.5 },
  { id: 'steam-kiosk', position: [12.6, 2.5, -41.2], rise: 3.4, drift: 2.0, size: 0.85, kind: 'steam', puffs: 8, density: 0.42 },
  // Ånga ur en gatubrunn på södra torget.
  { id: 'steam-manhole', position: [3.1, 0.16, 27.4], rise: 2.8, drift: 1.7, size: 0.7, kind: 'steam', puffs: 7, density: 0.36 },
];

export interface FlagAnchor {
  id: string;
  position: Vec3;
  height: number;
  yaw: number;
  kind: 'se' | 'gox' | 'harbor';
  /** Flaggdukens storlek (m). */
  width: number;
  flagHeight: number;
}

export const flagAnchors: readonly FlagAnchor[] = [
  { id: 'flag-plaza-se', position: [-12.6, 0, 33.8], height: 6.2, yaw: 0.42, kind: 'se', width: 1.65, flagHeight: 1.05 },
  { id: 'flag-plaza-gox', position: [12.6, 0, 33.7], height: 6.2, yaw: -0.5, kind: 'gox', width: 2.0, flagHeight: 0.95 },
  { id: 'flag-quay-harbor', position: [-22.4, 0, -40.6], height: 5.5, yaw: 0.3, kind: 'harbor', width: 1.7, flagHeight: 1.05 },
  { id: 'flag-quay-se', position: [22.4, 0, -40.6], height: 5.5, yaw: -0.34, kind: 'se', width: 1.6, flagHeight: 1.0 },
  { id: 'flag-hotel-roof', position: [-38.2, 6.7, -37.0], height: 3.8, yaw: 0.8, kind: 'gox', width: 1.55, flagHeight: 0.72 },
  { id: 'flag-workshop-roof', position: [40.2, 7.1, -38.0], height: 3.4, yaw: 1.6, kind: 'harbor', width: 1.4, flagHeight: 0.86 },
  { id: 'flag-south-w', position: [-18.6, 0, 41.2], height: 5.3, yaw: 0.24, kind: 'se', width: 1.55, flagHeight: 0.98 },
  { id: 'flag-south-e', position: [18.6, 0, 41.2], height: 5.3, yaw: -0.28, kind: 'gox', width: 1.8, flagHeight: 0.86 },
];

export interface BuntingAnchor {
  id: string;
  from: Vec3;
  to: Vec3;
  sag: number;
  count: number;
  colors: readonly number[];
}

export const buntingAnchors: readonly BuntingAnchor[] = [
  // Blekta, regntunga vimplar i dämpad rost/off-white/sjöblått i stället för
  // sommarfestens klara färger – de ska bara ge en aning färg mot gråvädret.
  { id: 'bunt-plaza', from: [-11.2, 4.62, 26.6], to: [11.4, 4.62, 29.4], sag: 0.9, count: 32, colors: [0xa9653f, 0xcfc9bb, 0x3f6068] },
  { id: 'bunt-quay', from: [-22.4, 5.12, -40.6], to: [22.4, 5.12, -40.6], sag: 1.4, count: 48, colors: [0xa9653f, 0xcfc9bb, 0xa8894a] },
  { id: 'bunt-hotel', from: [-38.8, 5.64, -22.56], to: [-20.2, 5.64, -22.56], sag: 0.42, count: 24, colors: [0xcfc9bb, 0x3f6068, 0xa9653f] },
];

export interface CableAnchor {
  id: string;
  from: Vec3;
  to: Vec3;
  sag: number;
}

export const cableAnchors: readonly CableAnchor[] = [
  { id: 'cable-east-n', from: [38.3, 5.9, 24.1], to: [47.7, 5.5, 21.6], sag: 0.55 },
  { id: 'cable-east-m', from: [41.2, 6.3, -22.3], to: [47.7, 5.7, -22.9], sag: 0.45 },
  { id: 'cable-east-s', from: [38.3, 6.1, 38.2], to: [47.6, 5.4, 35.6], sag: 0.7 },
  { id: 'cable-west-n', from: [-38.3, 5.7, 23.3], to: [-47.6, 5.3, 20.6], sag: 0.62 },
  { id: 'cable-west-m', from: [-39.2, 5.9, -23.0], to: [-47.6, 5.3, -16.2], sag: 0.78 },
  { id: 'cable-south', from: [-40.0, 5.6, 46.6], to: [40.0, 5.6, 46.6], sag: 1.5 },
];

export interface GlintAnchor {
  position: Vec3;
  size: number;
  /** 0..1 hur ofta glimten blinkar till. */
  power: number;
}

/** Sol-/himmelsreflexer på fönsterglas (additiva punkter i world-life). */
export const glintAnchors: readonly GlintAnchor[] = [
  { position: [-34.6, 4.62, -22.9], size: 2.3, power: 0.9 },
  { position: [-28.5, 4.62, -22.9], size: 2.6, power: 0.75 },
  { position: [-23.0, 4.62, -22.9], size: 2.4, power: 0.85 },
  { position: [-39.12, 4.62, -34.0], size: 2.0, power: 0.7 },
  { position: [-30.0, 4.62, -19.9], size: 2.2, power: 0.55 },
  { position: [-35.35, 4.52, 22.9], size: 2.2, power: 0.8 },
  { position: [-30.25, 4.52, 22.9], size: 2.3, power: 0.65 },
  { position: [-33.5, 4.52, 37.24], size: 2.0, power: 0.9 },
  { position: [-27.0, 4.52, 37.24], size: 2.1, power: 0.6 },
  { position: [38.6, 4.86, -21.75], size: 2.1, power: 0.8 },
  { position: [30.6, 4.86, -21.75], size: 2.2, power: 0.6 },
  { position: [23.86, 4.72, 33.6], size: 2.0, power: 0.85 },
  { position: [28.1, 4.72, 38.26], size: 2.3, power: 0.7 },
  { position: [31.0, 4.72, 38.26], size: 2.0, power: 0.55 },
  { position: [38.26, 4.72, 27.0], size: 2.0, power: 0.6 },
  { position: [-36.9, 4.52, 37.24], size: 1.9, power: 0.58 },
];

export interface WarningAnchor {
  position: Vec3;
  color: number;
  /** Blinkfrekvens i Hz. */
  rate: number;
  phase: number;
  size: number;
}

/** Blinkande varningsljus (utöver de mjuka lampglöden i atmosfären). */
export const warningAnchors: readonly WarningAnchor[] = [
  { position: [-8.3, 1.82, 41.8], color: 0xffb43c, rate: 1.35, phase: 0.0, size: 1.25 },
  { position: [8.3, 1.82, 41.8], color: 0xffb43c, rate: 1.35, phase: 0.5, size: 1.25 },
  { position: [-9.9, 1.82, -40.4], color: 0xffa232, rate: 1.1, phase: 0.2, size: 1.2 },
  { position: [9.9, 1.82, -40.4], color: 0xffa232, rate: 1.1, phase: 0.7, size: 1.2 },
  { position: [39.55, 1.35, 32.6], color: 0xff5a24, rate: 2.3, phase: 0.1, size: 1.4 },
  { position: [23.0, 1.25, 44.75], color: 0xff5a24, rate: 2.0, phase: 0.6, size: 1.4 },
  { position: [-40.4, 1.15, -43.9], color: 0xff7a2a, rate: 3.2, phase: 0.3, size: 1.0 },
];

/** Glöd/gnistor: från utbrända motorrum, eldtunnan och en svets på varvet. */
export const emberAnchors: readonly { position: Vec3; spread: number; height: number; count: number; hot: number }[] = [
  { position: [39.55, 1.1, 32.6], spread: 0.75, height: 3.2, count: 18, hot: 0.9 },
  { position: [23.0, 1.1, 44.75], spread: 0.7, height: 3.0, count: 16, hot: 0.85 },
  { position: [-40.4, 1.15, -43.9], spread: 0.5, height: 3.8, count: 22, hot: 1.0 },
  { position: [18.4, 1.25, -23.0], spread: 0.35, height: 2.0, count: 10, hot: 1.0 },
];
