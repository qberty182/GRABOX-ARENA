import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapDefinition } from '../data/types';
import { nordicTrees, type NordicTreeAnchor } from '../data/maps/harbor-01/overcast-dressing-anchors';
import { mulberry } from './paint-kit';

/**
 * Nordiska träd ersätter de borttagna palmerna: vindböjda tallar med
 * oregelbundna barrklumpar och granar med fem jagiga, droppande barrlager.
 * Stam och barr byggs procedurellt, slås ihop till två meshes (bark + barr)
 * och topparna vajar svagt via ett litet vindattribut i vertexshadern.
 * Rena dekorativa fotavtryck (samma 15 platser som palmerna) – ingen kollision.
 */

export interface NordicTrees {
  readonly group: THREE.Group;
  /** Antal träd (15) och antal ritade meshes (2). */
  readonly trees: number;
  readonly drawCalls: number;
  update(time: number): void;
  dispose(): void;
}

const NEEDLE_PALETTE = [0x31453a, 0x3a5042, 0x2c3e37, 0x445848, 0x394d40, 0x2f4438, 0x3d5244];
const BARK = 0x372e27;

const UP = new THREE.Vector3(0, 1, 0);
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Konisk stam-/grenbit från `from` till `to`. */
function limb(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, seg = 6): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, seg, 1);
  geo.translate(0, len / 2, 0);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()));
  geo.translate(from.x, from.y, from.z);
  return geo.toNonIndexed();
}

/** Gör en barrkrona: oregelbunden radial jitter + mörka blågröna vertexfärger + vindvikt. */
function dressNeedles(
  geo: THREE.BufferGeometry,
  rnd: () => number,
  height: number,
  brightness: number,
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const base = new THREE.Color(NEEDLE_PALETTE[Math.floor(rnd() * NEEDLE_PALETTE.length)] ?? NEEDLE_PALETTE[0]!);
  base.multiplyScalar(brightness * (0.82 + rnd() * 0.36));
  const colors = new Float32Array(pos.count * 3);
  const sway = new Float32Array(pos.count);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    c.copy(base).multiplyScalar(0.72 + rnd() * 0.56);
    if (rnd() < 0.08) c.offsetHSL(0.02, 0.02, 0.035);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    const t = clamp((pos.getY(i) - height * 0.16) / (height * 0.86), 0, 1.18);
    sway[i] = Math.pow(t, 1.7);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('aSway', new THREE.BufferAttribute(sway, 1));
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Tall: böjd stam, ett par torra grenstumpar och 4–5 vindformade barrklumpar. */
function buildPine(trunks: THREE.BufferGeometry[], needles: THREE.BufferGeometry[], a: NordicTreeAnchor, rnd: () => number): void {
  const s = a.height / 8.4;
  const phase = rnd() * Math.PI * 2;
  const windZ = -a.lean * 0.36;
  const spine: THREE.Vector3[] = [];
  const N = 5;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const bend = Math.pow(t, 1.8);
    spine.push(new THREE.Vector3(
      a.x + a.lean * bend + Math.sin(t * 3.1 + phase) * 0.1 * s * t,
      a.height * 0.93 * t,
      a.z + windZ * bend + Math.cos(t * 2.6 + phase) * 0.075 * s * t,
    ));
  }
  for (let i = 0; i < N; i++) {
    trunks.push(limb(spine[i]!, spine[i + 1]!, (0.27 - 0.2 * (i / N)) * s, (0.27 - 0.2 * ((i + 1) / N)) * s, 6));
  }
  // Rotutbredning och två torra grenstumpar.
  trunks.push(limb(new THREE.Vector3(a.x, 0, a.z), new THREE.Vector3(a.x + 0.02, 0.42 * s, a.z + 0.015), 0.4 * s, 0.24 * s, 7));
  for (const k of [1, 2]) {
    const from = spine[k]!;
    const ang = phase + k * 2.0;
    const to = new THREE.Vector3(from.x + Math.cos(ang) * 0.95 * s, from.y + 0.25 * s, from.z + Math.sin(ang) * 0.95 * s);
    trunks.push(limb(from, to, 0.05 * s, 0.016 * s, 5));
  }
  // Barrklumpar: platta, oregelbundna moln som följer stammens böjning.
  for (let k = 0; k < 5; k++) {
    const t = k / 4;
    const cy = a.height * (0.6 + 0.37 * t);
    const bend = Math.pow(cy / a.height, 1.8);
    const spread = (1.0 - 0.5 * t) * s;
    const ang = k * 2.35 + phase;
    const cx = a.x + a.lean * bend + Math.cos(ang) * spread * 0.78;
    const cz = a.z + windZ * bend + Math.sin(ang) * spread * 0.62;
    const r = (1.32 - 0.42 * t) * s * (0.86 + rnd() * 0.28);
    const blob = new THREE.IcosahedronGeometry(r, 0);
    const pos = blob.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const m = 0.86 + rnd() * 0.28;
      pos.setXYZ(i, pos.getX(i) * m, pos.getY(i) * (0.84 + rnd() * 0.3), pos.getZ(i) * m);
    }
    blob.scale(1.32, 0.48, 1.12);
    blob.rotateY(rnd() * Math.PI * 2);
    blob.rotateZ((rnd() - 0.5) * 0.28);
    blob.translate(cx, cy, cz);
    needles.push(dressNeedles(blob, rnd, a.height, 0.92 + t * 0.22));
  }
  // Topptufs.
  const tuft = new THREE.IcosahedronGeometry(0.72 * s, 0);
  const tp = tuft.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < tp.count; i++) {
    const m = 0.85 + rnd() * 0.3;
    tp.setXYZ(i, tp.getX(i) * m, tp.getY(i) * m, tp.getZ(i) * m);
  }
  tuft.scale(1.08, 0.9, 1.05);
  tuft.translate(a.x + a.lean, a.height * 1.0, a.z + windZ);
  needles.push(dressNeedles(tuft, rnd, a.height, 1.08));
}

/** Gran: fem jagiga, något nedhängande barrlager + toppspira. */
function buildSpruce(trunks: THREE.BufferGeometry[], needles: THREE.BufferGeometry[], a: NordicTreeAnchor, rnd: () => number): void {
  const s = a.height / 8.2;
  const phase = rnd() * Math.PI * 2;
  const windZ = -a.lean * 0.36;
  const spine: THREE.Vector3[] = [];
  const N = 5;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const bend = Math.pow(t, 1.8);
    spine.push(new THREE.Vector3(
      a.x + a.lean * bend + Math.sin(t * 2.8 + phase) * 0.07 * s * t,
      a.height * 0.94 * t,
      a.z + windZ * bend + Math.cos(t * 2.4 + phase) * 0.06 * s * t,
    ));
  }
  for (let i = 0; i < N; i++) {
    trunks.push(limb(spine[i]!, spine[i + 1]!, (0.24 - 0.18 * (i / N)) * s, (0.24 - 0.18 * ((i + 1) / N)) * s, 6));
  }
  trunks.push(limb(new THREE.Vector3(a.x, 0, a.z), new THREE.Vector3(a.x + 0.02, 0.38 * s, a.z + 0.01), 0.34 * s, 0.21 * s, 7));
  for (let k = 0; k < 5; k++) {
    const t = k / 4;
    const cy = a.height * (0.28 + 0.145 * k);
    const bend = Math.pow(cy / a.height, 1.8);
    const r = (1.86 - 1.36 * t) * s * (0.9 + rnd() * 0.2);
    const h = a.height * 0.36 * (1 - 0.24 * t);
    const cone = new THREE.ConeGeometry(r, h, 9, 1, true);
    const pos = cone.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const radial = Math.hypot(x, z);
      if (radial > 1e-4) {
        const m = 0.82 + rnd() * 0.36;
        pos.setXYZ(i, x * m, pos.getY(i) + (rnd() - 0.5) * h * 0.16 - radial * 0.06, z * m);
      }
    }
    cone.rotateY(rnd() * Math.PI * 2);
    cone.translate(a.x + a.lean * bend, cy, a.z + windZ * bend);
    needles.push(dressNeedles(cone, rnd, a.height, 0.86 + t * 0.3));
  }
  // Toppspira.
  const tip = new THREE.ConeGeometry(0.42 * s, 1.5 * s, 8, 1, true);
  tip.rotateY(rnd() * Math.PI * 2);
  tip.translate(a.x + a.lean, a.height * 1.03, a.z + windZ);
  needles.push(dressNeedles(tip, rnd, a.height, 1.14));
}

function windMaterial(): { material: THREE.MeshStandardMaterial; setTime(time: number): void } {
  const material = new THREE.MeshStandardMaterial({
    name: 'overcast-needles', color: 0xffffff, vertexColors: true, roughness: 0.93, metalness: 0.02,
    flatShading: true, envMapIntensity: 0.32,
  });
  let timeUniform: { value: number } | null = null;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    timeUniform = shader.uniforms.uTime as { value: number };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute float aSway;')
      .replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'float windPhase = position.x * 0.31 + position.z * 0.23;',
        'float windAmt = aSway;',
        'transformed.x += (sin(uTime * 0.85 + windPhase) * 0.11 + sin(uTime * 1.63 + windPhase * 1.7) * 0.045) * windAmt;',
        'transformed.z += cos(uTime * 0.72 + windPhase * 1.3) * 0.075 * windAmt;',
        'transformed.y += sin(uTime * 1.1 + windPhase * 2.1) * 0.02 * windAmt;',
      ].join('\n'));
  };
  material.customProgramCacheKey = () => 'nordic-needles-wind-v1';
  return { material, setTime: (time: number): void => { if (timeUniform) timeUniform.value = time; } };
}

export function createNordicTrees(scene: THREE.Scene, map: MapDefinition): NordicTrees {
  const group = new THREE.Group();
  group.name = 'overcast-trees';
  if (map.id !== 'harbor-01') {
    return { group, trees: 0, drawCalls: 0, update(): void { /* inga träd på denna karta */ }, dispose(): void { group.clear(); } };
  }
  const trunkParts: THREE.BufferGeometry[] = [];
  const needleParts: THREE.BufferGeometry[] = [];
  nordicTrees.forEach((a, i) => {
    const rnd = mulberry(2100 + i * 37);
    if (a.species === 'pine') buildPine(trunkParts, needleParts, a, rnd);
    else buildSpruce(trunkParts, needleParts, a, rnd);
  });
  const barkMat = new THREE.MeshStandardMaterial({ name: 'overcast-wet-bark', color: BARK, roughness: 0.84, metalness: 0.03, envMapIntensity: 0.36 });
  const wind = windMaterial();
  const geometries: THREE.BufferGeometry[] = [];
  const addMerged = (parts: THREE.BufferGeometry[], material: THREE.Material, name: string): void => {
    const merged = mergeGeometries(parts, false);
    for (const g of parts) g.dispose();
    if (!merged) return;
    merged.computeBoundingSphere();
    geometries.push(merged);
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  addMerged(trunkParts, barkMat, 'overcast-trees:trunks');
  addMerged(needleParts, wind.material, 'overcast-trees:needles');
  trunkParts.length = 0;
  needleParts.length = 0;

  scene.add(group);
  return {
    group,
    trees: nordicTrees.length,
    drawCalls: group.children.length,
    update(time: number): void {
      wind.setTime(time);
    },
    dispose(): void {
      group.removeFromParent();
      group.clear();
      for (const geo of geometries) geo.dispose();
      geometries.length = 0;
      barkMat.dispose();
      wind.material.dispose();
    },
  };
}
