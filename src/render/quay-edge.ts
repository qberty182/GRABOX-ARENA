import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapDefinition } from '../data/types';
import { mulberry } from './paint-kit';
import { applyWetWeathering } from './wet-weathering';

/**
 * GRÅBOX — låg, öppen kajkant för Harborfront 01 (x −32..32).
 *
 * Den gamla norra muren är borta i mittsektionen; kvar står en låg, våt
 * betongkant (0,42 m) och ett öppet stålräcke (1,05 m över kanten) med slanka
 * stolpar, runt toppräcke och en tunn mitträl. Två lampstolpar (5,25 m) vid
 * x = ±11, z ≈ −48,08 bär de inre svanhalsarmaturerna. Allt är ren dekor:
 * kollisionen är den osynliga `wall-n`-boxen (inneryta z = −48,0), inga nya
 * PointLights och inga kollisionsboxar. 4 draw calls (betong, stål, rost,
 * sliten varningsfärg), deterministiskt och städat i dispose().
 */

export const QUAY_EDGE = {
  openingHalf: 32,
  curbZInner: -48.65,
  curbZOuter: -49.3,
  curbCenterZ: -48.975,
  curbTop: 0.42,
  railZ: -48.94,
  railHeight: 1.05,
  postSpacing: 3.2,
  postCount: 21,
  topRailRadius: 0.035,
  midRailRadius: 0.0175,
  midRailY: 0.95,
  toePlateHeight: 0.14,
  standardX: [-11, 11] as const,
  standardZ: -48.08,
  standardTop: 5.25,
  drawCalls: 4,
} as const;

export const QUAY_EDGE_POST_XS: readonly number[] = Array.from(
  { length: QUAY_EDGE.postCount },
  (_, i) => -QUAY_EDGE.openingHalf + i * QUAY_EDGE.postSpacing,
);

export const QUAY_EDGE_STATS = {
  drawCalls: QUAY_EDGE.drawCalls,
  posts: QUAY_EDGE_POST_XS.length,
  standards: QUAY_EDGE.standardX.length,
  curbHeight: QUAY_EDGE.curbTop,
  railTop: QUAY_EDGE.curbTop + QUAY_EDGE.railHeight,
} as const;

export interface QuayEdge {
  readonly group: THREE.Group;
  readonly drawCalls: number;
  dispose(): void;
}

export interface QuayEdgeParts {
  readonly concrete: THREE.BufferGeometry;
  readonly steel: THREE.BufferGeometry;
  readonly rust: THREE.BufferGeometry;
  readonly hazard: THREE.BufferGeometry;
}

const LENGTH = QUAY_EDGE.openingHalf * 2 + 0.2;
/** Toppräckets centrallinje: 1,45 m − radien = 1,435 m (topp 1,47 m). */
const RAIL_AXIS_Y = QUAY_EDGE.curbTop + QUAY_EDGE.railHeight - QUAY_EDGE.topRailRadius;

function box(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(x, y, z);
  return geo;
}

function cylX(radius: number, length: number, x: number, y: number, z: number, seg = 10): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius, radius, length, seg, 1);
  geo.rotateZ(Math.PI / 2);
  geo.translate(x, y, z);
  return geo;
}

function cylY(rTop: number, rBottom: number, height: number, x: number, y: number, z: number, seg = 10): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, height, seg, 1);
  geo.translate(x, y, z);
  return geo;
}

function ball(radius: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 8, 6);
  geo.translate(x, y, z);
  return geo;
}

function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(list, false);
  for (const geo of list) geo.dispose();
  list.length = 0;
  return merged ?? new THREE.BufferGeometry();
}

/** Bygger kajkantens fyra delade geometrier i världskoordinater (ren, testbar). */
export function buildQuayEdgeParts(): QuayEdgeParts {
  const concrete: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const rust: THREE.BufferGeometry[] = [];
  const hazard: THREE.BufferGeometry[] = [];
  const top = QUAY_EDGE.curbTop;
  const zc = QUAY_EDGE.curbCenterZ;
  const rz = QUAY_EDGE.railZ;

  // 1. Låg våt betongkant: kropp z −49,3..−48,65, indragen överkant till 0,42 m.
  concrete.push(box(LENGTH, 0.34, 0.65, 0, 0.17, zc));
  concrete.push(box(LENGTH, 0.08, 0.61, 0, 0.38, zc));

  // 2. Öppet stålräcke: 21 slanka stolpar var 3,2 m, runt toppräcke Ø 0,07,
  //    mitträl Ø 0,035 och en låg sparkplåt. Inget tätt panelverk.
  for (const x of QUAY_EDGE_POST_XS) {
    const i = Math.round((x + QUAY_EDGE.openingHalf) / QUAY_EDGE.postSpacing);
    steel.push(cylY(0.03, 0.034, RAIL_AXIS_Y - top, x, (RAIL_AXIS_Y + top) / 2, rz, 8));
    steel.push(cylY(0.072, 0.084, 0.026, x, top + 0.013, rz, 10));
    steel.push(cylY(0.046, 0.046, 0.05, x, QUAY_EDGE.midRailY, rz, 8));
    for (const [dx, dz] of [[-0.05, -0.05], [0.05, -0.05], [-0.05, 0.05], [0.05, 0.05]] as const) {
      rust.push(cylY(0.011, 0.011, 0.018, x + dx, top + 0.035, rz + dz, 6));
    }
    if (i % 3 === 0) rust.push(cylY(0.042, 0.047, 0.08, x, top + 0.095, rz, 8));
    if (i % 4 === 1) rust.push(cylX(0.043, 0.11, x, RAIL_AXIS_Y, rz, 8));
  }
  steel.push(cylX(QUAY_EDGE.topRailRadius, LENGTH, 0, RAIL_AXIS_Y, rz, 12));
  steel.push(cylX(QUAY_EDGE.midRailRadius, LENGTH, 0, QUAY_EDGE.midRailY, rz, 8));
  steel.push(box(LENGTH, QUAY_EDGE.toePlateHeight, 0.022, 0, top + QUAY_EDGE.toePlateHeight / 2, rz));

  // 3. Två lampstolpar (5,25 m) vid x = ±11, z = −48,08. En monteringsplatta
  //    (framsida z = −47,94) möter svanhalsarmaturens väggplatta; rostband
  //    och ankarbultar ger åldrad, våt detaljering.
  for (const sx of QUAY_EDGE.standardX) {
    const sz = QUAY_EDGE.standardZ;
    steel.push(box(0.46, 0.05, 0.46, sx, 0.025, sz));
    steel.push(cylY(0.06, 0.095, 5.2, sx, 2.65, sz, 10));
    steel.push(cylY(0.135, 0.155, 0.12, sx, 0.11, sz, 10));
    steel.push(cylY(0.086, 0.09, 0.11, sx, 4.96, sz, 10));
    steel.push(box(0.36, 0.66, 0.06, sx, 5.24, -47.97));
    steel.push(box(0.18, 0.14, 0.14, sx, 5.24, -48.025));
    steel.push(ball(0.055, sx, 5.265, sz));
    rust.push(cylY(0.106, 0.112, 0.09, sx, 1.02, sz, 10));
    for (const [dx, dz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]] as const) {
      rust.push(cylY(0.018, 0.018, 0.07, sx + dx, 0.07, sz + dz, 6));
    }
  }

  // 4. Diskret, sliten gul/svart varningsfärg längs kantens innerläpp.
  hazard.push(box(LENGTH - 0.4, 0.012, 0.11, 0, top + 0.006, -48.73));

  return { concrete: merge(concrete), steel: merge(steel), rust: merge(rust), hazard: merge(hazard) };
}

/** Sliten varningsfärg på kantläppen: dämpad gul/svart diagonal med skav och fukt. */
function paintHazardLip(): HTMLCanvasElement {
  const w = 128;
  const h = 32;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const rnd = mulberry(7331);
  ctx.fillStyle = '#5f6664';
  ctx.fillRect(0, 0, w, h);
  for (let x = -h - 12; x < w + 12; x += 24) {
    for (const [off, color] of [[0, '#98854f'], [12, '#2c3133']] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x + off, h);
      ctx.lineTo(x + off + 12, h);
      ctx.lineTo(x + off + 12 + h, 0);
      ctx.lineTo(x + off + h, 0);
      ctx.closePath();
      ctx.fill();
    }
  }
  for (let i = 0; i < 52; i++) {
    ctx.fillStyle = `rgba(96, 104, 102, ${(0.22 + rnd() * 0.62).toFixed(2)})`;
    ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 13, 1 + rnd() * 3);
  }
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = `rgba(42, 48, 49, ${(0.2 + rnd() * 0.35).toFixed(2)})`;
    ctx.fillRect(rnd() * w, 0, 1 + rnd() * 3, h);
  }
  const wet = ctx.createLinearGradient(0, 0, 0, h);
  wet.addColorStop(0, 'rgba(20, 24, 26, 0.34)');
  wet.addColorStop(0.55, 'rgba(20, 24, 26, 0.04)');
  wet.addColorStop(1, 'rgba(20, 24, 26, 0.42)');
  ctx.fillStyle = wet;
  ctx.fillRect(0, 0, w, h);
  return canvas;
}

export function createQuayEdge(scene: THREE.Scene, map: MapDefinition): QuayEdge {
  const group = new THREE.Group();
  group.name = 'quay-edge';
  if (map.id !== 'harbor-01') {
    return { group, drawCalls: 0, dispose(): void { group.clear(); } };
  }
  const parts = buildQuayEdgeParts();
  const hazardMap = new THREE.CanvasTexture(paintHazardLip());
  hazardMap.colorSpace = THREE.SRGBColorSpace;
  hazardMap.wrapS = THREE.RepeatWrapping;
  hazardMap.wrapT = THREE.ClampToEdgeWrapping;
  hazardMap.repeat.set(20, 1);
  hazardMap.anisotropy = 4;

  const wet = (
    params: THREE.MeshStandardMaterialParameters,
    weathering: Parameters<typeof applyWetWeathering>[1],
  ): THREE.MeshStandardMaterial => {
    const material = new THREE.MeshStandardMaterial(params);
    applyWetWeathering(material, weathering);
    return material;
  };
  const materials = {
    concrete: wet({ name: 'quay-edge:concrete', color: 0x6e7577, roughness: 0.5, metalness: 0.03, envMapIntensity: 0.95 }, { damp: 0.95, dampHeight: 1.0, grime: 0.62, seed: 12.4 }),
    steel: wet({ name: 'quay-edge:steel', color: 0x232b30, roughness: 0.42, metalness: 0.6, envMapIntensity: 0.9 }, { damp: 0.82, dampHeight: 1.4, rust: 0.5, grime: 0.42, seed: 6.2 }),
    rust: wet({ name: 'quay-edge:rust', color: 0x63442f, roughness: 0.86, metalness: 0.2, envMapIntensity: 0.45 }, { damp: 0.8, dampHeight: 1.2, rust: 0.36, grime: 0.44, seed: 8.5 }),
    hazard: wet({ name: 'quay-edge:hazard', map: hazardMap, roughness: 0.56, metalness: 0.02, envMapIntensity: 0.6 }, { damp: 0.55, dampHeight: 0.7, grime: 0.5, seed: 9.1 }),
  };
  const owned: { dispose(): void }[] = [hazardMap, ...Object.values(materials)];
  const layers: readonly (readonly [keyof QuayEdgeParts, boolean])[] = [
    ['concrete', true], ['steel', true], ['rust', true], ['hazard', false],
  ];
  let drawCalls = 0;
  for (const [key, castShadow] of layers) {
    const geo = parts[key];
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, materials[key]);
    mesh.name = `quay-edge:${key}`;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    owned.push(geo);
    drawCalls += 1;
  }
  scene.add(group);
  return {
    group,
    get drawCalls(): number {
      return drawCalls;
    },
    dispose(): void {
      group.removeFromParent();
      group.clear();
      for (const item of owned) item.dispose();
      owned.length = 0;
      drawCalls = 0;
    },
  };
}
