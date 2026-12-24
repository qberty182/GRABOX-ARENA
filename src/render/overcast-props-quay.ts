import * as THREE from 'three';
import type {
  ChainRailAnchor,
  DrumAnchor,
  LifebuoyAnchor,
  PalletStackAnchor,
} from '../data/maps/harbor-01/overcast-dressing-anchors';
import { mulberry } from './paint-kit';
import {
  boxGeo,
  cylGeo,
  localProp,
  placeGeo,
  pushProp,
  rootMatrix,
  sphereGeo,
  torusGeo,
  type PropBatch,
  type PropBatchKey,
} from './overcast-props-fixtures';

/**
 * Kajdäckets rekvisita: lastpallstrappar med lådor/presenning, ståltunnor,
 * livbojar på muren och kättingräcken i kajens hörn. Allt är ren dekoration i
 * fickor längs norra kajen (z < −46.2) – inga solida boxar, ingen kollision.
 */

const PALLET_STEP = 0.14;

function addPallet(batch: PropBatch, root: THREE.Matrix4, y: number, yaw: number): void {
  for (const z of [-0.42, 0, 0.42]) localProp(batch, 'wood', boxGeo(1.2, 0.085, 0.1), root, 0, y + 0.043, z, yaw);
  for (const z of [-0.4, -0.2, 0, 0.2, 0.4]) localProp(batch, 'wood', boxGeo(1.2, 0.028, 0.155), root, 0, y + 0.098, z, yaw);
}

function addCrate(batch: PropBatch, root: THREE.Matrix4, x: number, y: number, z: number, w: number, h: number, d: number, yaw: number): void {
  localProp(batch, 'wood', boxGeo(w, h, d), root, x, y + h / 2, z, yaw);
  // Stålband: ett överlock och två vertikala band runt lådan.
  localProp(batch, 'iron', boxGeo(w + 0.03, 0.035, d + 0.03), root, x, y + h - 0.05, z, yaw);
  localProp(batch, 'iron', boxGeo(0.05, h, d + 0.035), root, x - w * 0.2, y + h / 2, z, yaw);
  localProp(batch, 'iron', boxGeo(0.05, h, d + 0.035), root, x + w * 0.24, y + h / 2, z, yaw);
}

/** Blöt presenning över en palltrave: takduk, nedhängande flikar och surrningsrep. */
function addTarp(batch: PropBatch, root: THREE.Matrix4, top: number): void {
  const flapY = top - 0.14;
  localProp(batch, 'tarp', boxGeo(1.42, 0.055, 1.16), root, 0, top + 0.075, 0, 0.03, 0.02, 0.015);
  localProp(batch, 'tarp', boxGeo(1.42, 0.44, 0.05), root, 0, flapY, 0.61, 0.03, 0.12, 0.02);
  localProp(batch, 'tarp', boxGeo(1.42, 0.44, 0.05), root, 0, flapY, -0.61, -0.02, -0.12, -0.02);
  localProp(batch, 'tarp', boxGeo(0.05, 0.44, 1.16), root, 0.74, flapY, 0, 0, 0.02, -0.12);
  localProp(batch, 'tarp', boxGeo(0.05, 0.44, 1.16), root, -0.74, flapY, 0, 0, -0.02, 0.12);
  for (const x of [-0.34, 0.3]) localProp(batch, 'rope', boxGeo(0.03, 0.024, 1.32), root, x, top + 0.108, 0, 0.03, 0.02, 0);
}

export function buildPalletStacks(batch: PropBatch, anchors: readonly PalletStackAnchor[]): void {
  anchors.forEach((a, index) => {
    const rnd = mulberry(1700 + index * 53);
    const root = rootMatrix(a.x, 0, a.z, a.yaw);
    for (let i = 0; i < a.pallets; i++) {
      const jitter = (i % 2 === 0 ? -0.055 : 0.075) + (rnd() - 0.5) * 0.07;
      addPallet(batch, root, i * PALLET_STEP + 0.006, jitter);
    }
    const top = a.pallets * PALLET_STEP;
    if (a.crates >= 1) addCrate(batch, root, -0.2, top - 0.012, 0.08, 0.64, 0.5, 0.58, 0.07);
    if (a.crates >= 2) addCrate(batch, root, -0.17, top + 0.49, 0.11, 0.52, 0.42, 0.48, -0.14);
    if (a.tarp) addTarp(batch, root, top + 0.004);
  });
}

function addDrum(batch: PropBatch, a: DrumAnchor): void {
  const root = rootMatrix(a.x, 0, a.z, a.yaw);
  const body: PropBatchKey = a.kind;
  const trim: PropBatchKey = a.kind === 'blue' ? 'steel' : 'iron';
  localProp(batch, body, cylGeo(0.29, 0.29, 0.88, 14), root, 0, 0.44, 0);
  localProp(batch, trim, torusGeo(0.291, 0.024, 5, 16).rotateX(Math.PI / 2), root, 0, 0.884, 0);
  localProp(batch, trim, torusGeo(0.294, 0.022, 5, 16).rotateX(Math.PI / 2), root, 0, 0.03, 0);
  for (const y of [0.3, 0.58]) {
    localProp(batch, trim, torusGeo(0.297, 0.016, 5, 16).rotateX(Math.PI / 2), root, 0, y, 0);
  }
  localProp(batch, 'steel', cylGeo(0.263, 0.263, 0.02, 14), root, 0, 0.895, 0);
  localProp(batch, 'steel', cylGeo(0.034, 0.034, 0.035, 8), root, 0.12, 0.912, 0.06);
  if (a.kind === 'blue') {
    // Rostkant där färgen flagnat runt botten och en sliten varningsrand.
    localProp(batch, 'rust', torusGeo(0.296, 0.02, 5, 16).rotateX(Math.PI / 2), root, 0, 0.115, 0);
    localProp(batch, 'rust', boxGeo(0.28, 0.16, 0.012), root, 0.02, 0.5, 0.288, 0.12);
  } else {
    localProp(batch, 'iron', torusGeo(0.297, 0.016, 5, 16).rotateX(Math.PI / 2), root, 0, 0.44, 0);
  }
}

export function buildDrums(batch: PropBatch, anchors: readonly DrumAnchor[]): void {
  for (const a of anchors) addDrum(batch, a);
}

/** Livbojar på väggen: sliten orange/vit ring, järnkrok och fästrep. */
export function buildLifebuoys(batch: PropBatch, anchors: readonly LifebuoyAnchor[]): void {
  for (const a of anchors) {
    const root = rootMatrix(a.x, a.y, a.z, 0);
    localProp(batch, 'buoy', torusGeo(0.31, 0.072, 8, 22), root, 0, 0, 0.02, 0, 0.08, 0.06);
    localProp(batch, 'iron', boxGeo(0.1, 0.2, 0.07), root, 0, 0.36, -0.07);
    localProp(batch, 'iron', boxGeo(0.06, 0.11, 0.09), root, 0, 0.3, -0.03);
    localProp(batch, 'iron', boxGeo(0.07, 0.07, 0.06), root, 0, -0.34, -0.07);
    localProp(batch, 'rope', boxGeo(0.035, 0.16, 0.035), root, 0, 0.34, 0.07, 0, 0.28, 0);
  }
}

/** Kättingräcken: två stålstolpar och en hängande länkkedja i varje kajhörn. */
export function buildChainRails(batch: PropBatch, anchors: readonly ChainRailAnchor[]): void {
  for (const a of anchors) {
    for (const [px, pz] of [[a.x0, a.z0], [a.x1, a.z1]] as const) {
      pushProp(batch, 'iron', cylGeo(0.05, 0.062, a.height, 8).translate(px, a.height / 2, pz));
      pushProp(batch, 'iron', cylGeo(0.12, 0.14, 0.05, 10).translate(px, 0.025, pz));
      pushProp(batch, 'iron', sphereGeo(0.065, 8, 6).translate(px, a.height + 0.03, pz));
    }
    const dx = a.x1 - a.x0;
    const dz = a.z1 - a.z0;
    const horiz = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const count = Math.max(6, Math.round(horiz / 0.075));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const s = Math.sin(Math.PI * t);
      const x = a.x0 + dx * t;
      const z = a.z0 + dz * t;
      const y = a.height * 0.9 - a.sag * Math.pow(s, 1.1);
      const link = torusGeo(0.046, 0.013, 4, 7);
      if (i % 2 === 0) link.rotateY(Math.PI / 2);
      else link.rotateX(Math.PI / 2);
      placeGeo(link, x, y, z, yaw);
      pushProp(batch, 'iron', link);
    }
  }
}
