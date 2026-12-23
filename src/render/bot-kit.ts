import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Geometry kit for the procedural bot soldiers. Primitives are collected in
 * model space (feet origin), painted with vertex colours and merged per
 * material bucket and animation pivot, so each body part becomes one mesh.
 * No assets, no textures.
 */

export type V3 = readonly [number, number, number];
export type Tone = 'olive' | 'graphite' | 'navy' | 'rubber' | 'pack' | 'steel';
type Bucket = 'base' | 'accent' | 'visor';

export interface AddOptions {
  bucket?: Bucket;
  rot?: V3;
  scale?: V3;
}

/** sRGB hex -> linear working-space colours for vertex painting. */
const TONES: Record<Tone, THREE.Color> = {
  olive: new THREE.Color(0x555c3f),
  graphite: new THREE.Color(0x353b42),
  navy: new THREE.Color(0x27323c),
  rubber: new THREE.Color(0x1a1e22),
  pack: new THREE.Color(0x454b36),
  steel: new THREE.Color(0x48525c),
};

const Z_AXIS = new THREE.Vector3(0, 0, 1);

function paint(geo: THREE.BufferGeometry, color: THREE.Color): void {
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    arr[i * 3] = color.r;
    arr[i * 3 + 1] = color.g;
    arr[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
}

function applyRotation(geo: THREE.BufferGeometry, rot: V3 | undefined): void {
  if (!rot) return;
  if (rot[0]) geo.rotateX(rot[0]);
  if (rot[1]) geo.rotateY(rot[1]);
  if (rot[2]) geo.rotateZ(rot[2]);
}

/** Collects primitives relative to one animation pivot, then builds its meshes. */
export class GroupKit {
  private readonly base: THREE.BufferGeometry[] = [];
  private readonly accent: THREE.BufferGeometry[] = [];
  private readonly visor: THREE.BufferGeometry[] = [];
  private readonly pivot: V3;

  constructor(pivot: V3) {
    this.pivot = pivot;
  }

  private add(geo: THREE.BufferGeometry, tone: Tone, bucket: Bucket): void {
    geo.translate(-this.pivot[0], -this.pivot[1], -this.pivot[2]);
    if (bucket === 'accent') this.accent.push(geo);
    else if (bucket === 'visor') this.visor.push(geo);
    else {
      paint(geo, TONES[tone]);
      this.base.push(geo);
    }
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, tone: Tone, opts?: AddOptions): void {
    const geo = new THREE.BoxGeometry(w, h, d);
    applyRotation(geo, opts?.rot);
    geo.translate(x, y, z);
    this.add(geo, tone, opts?.bucket ?? 'base');
  }

  /** A box stretched between two points: arm / forearm segments. */
  limb(from: V3, to: V3, width: number, depth: number, tone: Tone): void {
    const a = new THREE.Vector3(from[0], from[1], from[2]);
    const b = new THREE.Vector3(to[0], to[1], to[2]);
    const dir = b.clone().sub(a);
    const len = Math.max(0.02, dir.length());
    const geo = new THREE.BoxGeometry(width, depth, len);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir.normalize()));
    const mid = a.add(b).multiplyScalar(0.5);
    geo.translate(mid.x, mid.y, mid.z);
    this.add(geo, tone, 'base');
  }

  cylinder(rTop: number, rBottom: number, height: number, x: number, y: number, z: number, tone: Tone, opts?: AddOptions): void {
    const geo = new THREE.CylinderGeometry(rTop, rBottom, height, 6);
    applyRotation(geo, opts?.rot);
    geo.translate(x, y, z);
    this.add(geo, tone, opts?.bucket ?? 'base');
  }

  sphere(radius: number, x: number, y: number, z: number, tone: Tone, opts?: AddOptions): void {
    const geo = new THREE.SphereGeometry(radius, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const s = opts?.scale;
    if (s) geo.scale(s[0], s[1], s[2]);
    geo.translate(x, y, z);
    this.add(geo, tone, opts?.bucket ?? 'base');
  }

  build(
    name: string,
    mats: { base: THREE.Material; accent: THREE.Material; visor: THREE.Material },
  ): { group: THREE.Group; geometries: THREE.BufferGeometry[] } {
    const group = new THREE.Group();
    group.name = name;
    const geometries: THREE.BufferGeometry[] = [];
    const emit = (parts: THREE.BufferGeometry[], material: THREE.Material, cast: boolean, receive: boolean): void => {
      if (parts.length === 0) return;
      const merged = mergeGeometries(parts, false);
      for (const part of parts) part.dispose();
      parts.length = 0;
      if (!merged) return;
      merged.computeBoundingSphere();
      geometries.push(merged);
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = `${name}:${material.name || 'mesh'}`;
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      group.add(mesh);
    };
    emit(this.base, mats.base, true, true);
    emit(this.accent, mats.accent, true, true);
    emit(this.visor, mats.visor, false, false);
    return { group, geometries };
  }
}

/** Shared matte kit material: colours come from the vertex-colour attribute. */
export function createBotBaseMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.12,
    envMapIntensity: 0.9,
  });
  mat.name = 'bot-kit';
  return mat;
}
