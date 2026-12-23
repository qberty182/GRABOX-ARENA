import * as THREE from 'three';
import type { SurfaceKind } from '../data/types';
import {
  createDecalAtlas,
  decalCellFor,
  DECAL_CELL_SIZE,
  DECAL_CELL_UV,
} from './decal-textures';

/**
 * Poolade kulhål/skadade ytor (mark-decals) med livslängd och fade.
 *
 * En enda InstancedMesh (en draw call) med den procedurella 2×2-atlasen från
 * decal-textures.ts. Varje instans bär sin ruta (aCell) och sin opacitet
 * (aOpacity) via instansattribut; en liten ShaderMaterial sköter alfa,
 * tonmappning, färgrymd och dimma. Placeringen följer träffytan: golvträffar
 * läggs plant (normal uppåt), övriga vänds mot skytten. polygonOffset + liten
 * normal-offset hindrar z-fighting.
 *
 * Max 48 aktiva, livslängd 18–24 s, sista ~2,8 s tonar bort. Alla resurser
 * återanvänds; reset() tömmer poolen och dispose() frigör GPU-resurserna.
 */

const CAPACITY = 48;
const LIFETIME_MIN = 18;
const LIFETIME_MAX = 24;
const FADE_TIME = 2.8;
const FADE_IN = 0.1;

/**
 * combat:impact saknar ytnormal. Plana golv vid marknivå känns igen på att
 * träffytan ligger nära y = 0; loft/mezzanin i Hamnfront 01 ligger på 3,25 m
 * och känns igen på höjden. Allt annat (väggar, lådor, räcken) vänds mot
 * skytten. Om kartans loftplan ändras faller de träffarna tillbaka på det
 * kameravända läget – inget går sönder.
 */
const GROUND_BAND = 0.14;
const ELEVATED_FLOOR_Y = 3.25;
const ELEVATED_FLOOR_BAND = 0.07;

const Z_AXIS = new THREE.Vector3(0, 0, 1);

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

const VERTEX_SHADER = `
attribute float aOpacity;
attribute vec2 aCell;
varying vec2 vUv;
varying float vOpacity;
#include <common>
#include <fog_pars_vertex>
void main() {
  vUv = uv * 0.5 + aCell;
  vOpacity = aOpacity;
  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAGMENT_SHADER = `
uniform sampler2D map;
varying vec2 vUv;
varying float vOpacity;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec4 texel = texture2D(map, vUv);
  float alpha = texel.a * vOpacity;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(texel.rgb, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

interface DecalSlot {
  active: boolean;
  age: number;
  life: number;
  peak: number;
}

export class DecalPool {
  readonly group = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly texture: THREE.CanvasTexture;
  private readonly opacityAttr: THREE.InstancedBufferAttribute;
  private readonly cellAttr: THREE.InstancedBufferAttribute;
  private readonly slots: DecalSlot[] = [];
  private readonly zero = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly pos = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private readonly qAlign = new THREE.Quaternion();
  private readonly qRoll = new THREE.Quaternion();
  private readonly q = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private seed = 0xdecafbad;
  private activeCount = 0;
  private cursor = 0;

  constructor() {
    this.group.name = 'fx-decals';
    this.texture = new THREE.CanvasTexture(createDecalAtlas());
    this.texture.name = 'fx-decal-atlas';
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = true;
    this.texture.anisotropy = 4;

    this.geometry = new THREE.PlaneGeometry(1, 1);
    this.cellAttr = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 2), 2);
    this.opacityAttr = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY), 1);
    this.opacityAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('aCell', this.cellAttr);
    this.geometry.setAttribute('aOpacity', this.opacityAttr);

    const uniforms: Record<string, THREE.IUniform> = {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      map: { value: this.texture },
    };
    this.material = new THREE.ShaderMaterial({
      name: 'fx-decal-material',
      uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: true,
      toneMapped: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, CAPACITY);
    this.mesh.name = 'fx-decals-instanced';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11;
    for (let i = 0; i < CAPACITY; i += 1) {
      this.mesh.setMatrixAt(i, this.zero);
      this.slots.push({ active: false, age: 0, life: 1, peak: 0.95 });
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.opacityAttr.needsUpdate = true;
    this.group.add(this.mesh);
  }

  /** Antal aktiva decals just nu (för diagnostik/QA). */
  get liveCount(): number {
    return this.activeCount;
  }

  get capacity(): number {
    return CAPACITY;
  }

  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /**
   * Placera ett kulhål på träffytan (x,y,z). `surface` väljer atlas-ruta.
   * `cameraPos` orienterar väggträffar mot skytten; golvträffar (marknivå
   * eller loftplanet) läggs plant med normal uppåt.
   */
  place(x: number, y: number, z: number, surface: SurfaceKind | null, cameraPos: THREE.Vector3): void {
    if (![x, y, z, cameraPos.x, cameraPos.y, cameraPos.z].every(Number.isFinite)) return;
    let index = -1;
    for (let i = 0; i < CAPACITY; i += 1) {
      const candidate = (this.cursor + i) % CAPACITY;
      if (!this.slots[candidate]!.active) {
        index = candidate;
        this.cursor = (candidate + 1) % CAPACITY;
        break;
      }
    }
    if (index < 0) {
      // Poolen är full: återanvänd decalen som kommit längst i sin livstid.
      index = 0;
      let oldest = -1;
      for (let i = 0; i < CAPACITY; i += 1) {
        const progress = this.slots[i]!.age / this.slots[i]!.life;
        if (progress > oldest) {
          oldest = progress;
          index = i;
        }
      }
    }

    const cell = decalCellFor(surface);
    const onFloor = y <= GROUND_BAND || Math.abs(y - ELEVATED_FLOOR_Y) <= ELEVATED_FLOOR_BAND;
    if (onFloor) {
      this.normal.set(0, 1, 0);
    } else {
      this.normal.set(cameraPos.x - x, 0, cameraPos.z - z);
      if (this.normal.lengthSq() < 1e-4) this.normal.set(cameraPos.x - x, cameraPos.y - y, cameraPos.z - z);
      if (this.normal.lengthSq() < 1e-4) this.normal.set(0, 1, 0);
      else this.normal.normalize();
    }
    this.qAlign.setFromUnitVectors(Z_AXIS, this.normal);
    this.qRoll.setFromAxisAngle(Z_AXIS, this.rnd() * Math.PI * 2);
    this.q.copy(this.qAlign).multiply(this.qRoll);
    const [minSize, maxSize] = DECAL_CELL_SIZE[cell];
    const size = minSize + this.rnd() * (maxSize - minSize);
    this.scale.set(size * (0.9 + this.rnd() * 0.22), size, 1);
    this.pos.set(
      x + this.normal.x * 0.012,
      y + this.normal.y * 0.012,
      z + this.normal.z * 0.012,
    );
    this.matrix.compose(this.pos, this.q, this.scale);
    this.mesh.setMatrixAt(index, this.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;

    const slot = this.slots[index]!;
    slot.active = true;
    slot.age = 0;
    slot.life = LIFETIME_MIN + this.rnd() * (LIFETIME_MAX - LIFETIME_MIN);
    slot.peak = surface === 'metal' || surface === 'grate' ? 0.98 : 0.93;
    this.cellAttr.setXY(index, DECAL_CELL_UV[cell][0], DECAL_CELL_UV[cell][1]);
    this.cellAttr.needsUpdate = true;
    this.opacityAttr.setX(index, 0);
    this.opacityAttr.needsUpdate = true;
  }

  update(rawDt: number): void {
    const dt = clamp(rawDt, 0, 0.05);
    if (dt <= 0) return;
    let live = 0;
    let opacityChanged = false;
    for (let i = 0; i < CAPACITY; i += 1) {
      const slot = this.slots[i]!;
      if (!slot.active) continue;
      slot.age += dt;
      const remain = slot.life - slot.age;
      if (remain <= 0) {
        slot.active = false;
        this.mesh.setMatrixAt(i, this.zero);
        this.mesh.instanceMatrix.needsUpdate = true;
        this.opacityAttr.setX(i, 0);
        opacityChanged = true;
        continue;
      }
      live += 1;
      const fadeIn = clamp(slot.age / FADE_IN, 0, 1);
      const k = clamp(remain / FADE_TIME, 0, 1);
      const opacity = slot.peak * fadeIn * k * k * (3 - 2 * k);
      if (Math.abs(this.opacityAttr.getX(i) - opacity) > 0.0025) {
        this.opacityAttr.setX(i, opacity);
        opacityChanged = true;
      }
    }
    this.activeCount = live;
    if (opacityChanged) this.opacityAttr.needsUpdate = true;
  }

  /** Töm poolen (ny match/meny). */
  reset(): void {
    for (let i = 0; i < CAPACITY; i += 1) {
      this.slots[i]!.active = false;
      this.mesh.setMatrixAt(i, this.zero);
      this.opacityAttr.setX(i, 0);
    }
    this.activeCount = 0;
    this.cursor = 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.opacityAttr.needsUpdate = true;
  }

  dispose(): void {
    this.reset();
    this.group.removeFromParent();
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
    this.group.clear();
  }
}
