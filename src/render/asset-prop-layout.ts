/**
 * Deklarativ layout för de riktiga CC0-utomhuspropsen på Hamnfront 01
 * (Quaternius via Poly Pizza). Hålls skilt från laddning/instansiering så att
 * placeringarna kan granskas och maskinellt kontrolleras separat.
 */

export type PropKind = 'crate' | 'trafficBarrier' | 'palm' | 'container' | 'barrel' | 'barrierLarge';

export interface PropSpec {
  file: string;
  /** Skalfaktor från modellens authorade storlek (meter). */
  scale: number;
}

export const PROP_SPECS: Record<PropKind, PropSpec> = {
  crate: { file: 'models/props/crate.glb', scale: 1.05 },
  trafficBarrier: { file: 'models/props/traffic-barrier.glb', scale: 1 },
  palm: { file: 'models/props/palm-tree.glb', scale: 1.55 },
  container: { file: 'models/props/shipping-container.glb', scale: 1.25 },
  barrel: { file: 'models/props/barrel.glb', scale: 0.9 },
  barrierLarge: { file: 'models/props/barrier-large.glb', scale: 1 },
};

/** Färgjustering per materialnamn; texturerade atlaser lämnas orörda. */
export const PROP_LOOK: Record<string, { color: number; roughness: number; metalness: number }> = {
  Wood: { color: 0x8a6338, roughness: 0.8, metalness: 0.02 },
  DarkWood: { color: 0x573b24, roughness: 0.84, metalness: 0.02 },
  Metal: { color: 0x626a72, roughness: 0.52, metalness: 0.55 },
  Grey: { color: 0x7c848c, roughness: 0.64, metalness: 0.34 },
  Red: { color: 0xa53b2b, roughness: 0.6, metalness: 0.28 },
  'Grey.002': { color: 0x8c939c, roughness: 0.52, metalness: 0.42 },
  'DarkGrey.001': { color: 0x3a4047, roughness: 0.58, metalness: 0.4 },
  'Yellow.001': { color: 0xd9a441, roughness: 0.56, metalness: 0.28 },
  'White.001': { color: 0xd8d2c4, roughness: 0.62, metalness: 0.16 },
};

export interface Placement {
  kind: PropKind;
  x: number;
  z: number;
  yaw: number;
}

/**
 * 73 placerade CC0-instanser. yaw 0 = modellens långsida längs X (containrar),
 * π/2 = längs Z. Koordinaterna är kontrollerade mot hamnkartans solida boxar,
 * waypoint-nätet och spawns (se QA-skriptet check-layout).
 */
export const HARBOR_PROP_PLACEMENTS: readonly Placement[] = [
  // --- Palmer: ramar in torget, kajen och hörnen -----------------------------
  { kind: 'palm', x: -21.8, z: 12.2, yaw: 0.4 },
  { kind: 'palm', x: 21.6, z: 12.0, yaw: 2.2 },
  { kind: 'palm', x: -31.0, z: 46.0, yaw: 1.0 },
  { kind: 'palm', x: 12.5, z: 46.0, yaw: 2.6 },
  { kind: 'palm', x: -14.0, z: -46.0, yaw: 0.8 },
  { kind: 'palm', x: 40.0, z: -46.0, yaw: 2.0 },
  { kind: 'palm', x: -46.0, z: 26.0, yaw: 1.6 },
  { kind: 'palm', x: 46.0, z: -33.0, yaw: 0.3 },
  { kind: 'palm', x: -24.4, z: 18.4, yaw: 0.7 },
  { kind: 'palm', x: 25.4, z: 16.2, yaw: 2.7 },
  { kind: 'palm', x: 34.0, z: 42.3, yaw: 0.9 },
  { kind: 'palm', x: -33.8, z: 42.4, yaw: 2.3 },
  { kind: 'palm', x: 43.6, z: 43.4, yaw: 1.3 },
  { kind: 'palm', x: -43.6, z: 43.8, yaw: 2.9 },
  { kind: 'palm', x: -34.2, z: -40.2, yaw: 1.8 },

  // --- Sjöcontainrar: södra muren, östra muren, kajen och sydvästra hörnet ---
  { kind: 'container', x: 34.2, z: 46.45, yaw: 0 },
  { kind: 'container', x: -36.0, z: -46.4, yaw: 0 },
  { kind: 'container', x: 46.2, z: 2.5, yaw: Math.PI / 2 },
  { kind: 'container', x: 30.4, z: -45.2, yaw: 0 },
  { kind: 'container', x: -32.6, z: 44.4, yaw: 0 },
  { kind: 'container', x: -45.7, z: 39.6, yaw: Math.PI / 2 },

  // --- Trafikbarriärer: kajen, murarna, södra vägspärren och hörnen ----------
  { kind: 'trafficBarrier', x: 26.0, z: 46.7, yaw: 0 },
  { kind: 'trafficBarrier', x: 39.6, z: 46.7, yaw: 0 },
  { kind: 'trafficBarrier', x: -31.5, z: -46.6, yaw: 0 },
  { kind: 'trafficBarrier', x: -30.0, z: -46.6, yaw: 0 },
  { kind: 'trafficBarrier', x: -46.2, z: 16.0, yaw: Math.PI / 2 },
  { kind: 'trafficBarrier', x: 46.2, z: 22.0, yaw: Math.PI / 2 },
  { kind: 'trafficBarrier', x: -46.2, z: 34.0, yaw: Math.PI / 2 },
  { kind: 'trafficBarrier', x: 46.2, z: 34.0, yaw: Math.PI / 2 },
  { kind: 'trafficBarrier', x: 4.4, z: 41.9, yaw: 0 },
  { kind: 'trafficBarrier', x: -4.4, z: 41.9, yaw: 0 },
  { kind: 'trafficBarrier', x: 18.4, z: 40.4, yaw: 0 },
  { kind: 'trafficBarrier', x: 44.2, z: 46.7, yaw: 0 },
  { kind: 'trafficBarrier', x: -43.8, z: 46.7, yaw: 0 },
  { kind: 'trafficBarrier', x: -46.3, z: -22.0, yaw: Math.PI / 2 },
  { kind: 'trafficBarrier', x: -40.6, z: 41.5, yaw: 0 },

  // --- Höga staketbarriärer längs kajkanten, gavlar och södra muren -----------
  { kind: 'barrierLarge', x: -25.6, z: -46.8, yaw: 0 },
  { kind: 'barrierLarge', x: 25.6, z: -46.8, yaw: 0 },
  { kind: 'barrierLarge', x: 46.8, z: 29.0, yaw: Math.PI / 2 },
  { kind: 'barrierLarge', x: -46.8, z: -32.0, yaw: Math.PI / 2 },
  { kind: 'barrierLarge', x: 20.2, z: -46.8, yaw: 0 },
  { kind: 'barrierLarge', x: -19.6, z: -46.8, yaw: 0 },
  { kind: 'barrierLarge', x: 47.0, z: -20.0, yaw: Math.PI / 2 },
  { kind: 'barrierLarge', x: -47.0, z: -8.0, yaw: Math.PI / 2 },
  { kind: 'barrierLarge', x: -20.8, z: 46.9, yaw: 0 },
  { kind: 'barrierLarge', x: 20.2, z: 46.9, yaw: 0 },

  // --- Trälådor och tunnor i klungor vid kiosker, hörn och kajen ------------
  { kind: 'crate', x: 22.0, z: 9.2, yaw: 0.25 },
  { kind: 'crate', x: 22.7, z: 10.1, yaw: -0.3 },
  { kind: 'barrel', x: 21.2, z: 10.2, yaw: 0 },
  { kind: 'crate', x: -21.7, z: 9.0, yaw: 0.4 },
  { kind: 'crate', x: -22.4, z: 10.0, yaw: -0.2 },
  { kind: 'barrel', x: -21.0, z: 10.1, yaw: 0 },
  { kind: 'crate', x: 29.0, z: 46.6, yaw: 0.2 },
  { kind: 'crate', x: 30.15, z: 46.3, yaw: -0.2 },
  { kind: 'barrel', x: 27.95, z: 46.4, yaw: 0 },
  { kind: 'crate', x: -40.2, z: -46.6, yaw: 0.2 },
  { kind: 'barrel', x: -41.3, z: -46.5, yaw: 0 },
  { kind: 'crate', x: 45.8, z: 12.5, yaw: 0.2 },
  { kind: 'barrel', x: 45.7, z: 13.6, yaw: 0 },
  // Nya klungor: södra vägspärren, kioskerna, öst-/västgatan, kajen, gården.
  { kind: 'crate', x: 5.3, z: 43.5, yaw: 0.3 },
  { kind: 'crate', x: -19.2, z: 35.3, yaw: 0.2 },
  { kind: 'barrel', x: -19.05, z: 36.2, yaw: 0 },
  { kind: 'crate', x: 40.7, z: 10.4, yaw: 0.35 },
  { kind: 'crate', x: 41.55, z: 10.9, yaw: -0.2 },
  { kind: 'barrel', x: 40.4, z: 11.5, yaw: 0 },
  { kind: 'crate', x: -40.9, z: 13.8, yaw: 0.2 },
  { kind: 'barrel', x: -41.2, z: 14.9, yaw: 0 },
  { kind: 'crate', x: 17.5, z: -44.6, yaw: -0.25 },
  { kind: 'barrel', x: 17.6, z: -45.4, yaw: 0 },
  { kind: 'crate', x: -41.7, z: -42.3, yaw: 0.3 },
  { kind: 'barrel', x: -42.3, z: -42.8, yaw: 0 },
  { kind: 'crate', x: -47.05, z: 17.7, yaw: 0.25 },
  { kind: 'barrel', x: -47.1, z: 14.3, yaw: 0 },
];
