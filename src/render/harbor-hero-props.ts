import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from '../core/asset-url';
import { assetStatus } from '../core/asset-status';
import type { MapDefinition } from '../data/types';
import {
  HARBOR_HERO_COUNTS,
  HARBOR_HERO_LAYOUT,
  HARBOR_HERO_MAX_DRAW_CALLS,
  HARBOR_HERO_SPECS,
  type HarborHeroKind,
  type HarborHeroPlacement,
} from '../data/maps/harbor-01/harbor-hero-anchors';

/**
 * GRÅBOX — Blender-byggda hero-props för Harborfront 01 (original, CC0).
 *
 * Sex lätta GLB:er (portalkran, fartyg, pollare med tross, lastpall, elskåp och
 * rörskena) laddas asynkront via GLTFLoader + assetUrl. Varje GLB har en mesh
 * per material; alla instanser av samma material ritas med en enda InstancedMesh
 * (högst 32 draw calls för hela lagret). Kungströmmen, kranarnas och fartygens
 * varningslampor och elskåpens driftlampa pulsar i update(); övrigt är statiskt.
 * Ren presentasjon – kollision, spawns och waypoints är orörda.
 */

export interface HarborHeroProps {
  readonly group: THREE.Group;
  readonly instances: number;
  readonly drawCalls: number;
  update(time: number): void;
  dispose(): void;
}

interface TemplatePart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrix: THREE.Matrix4;
}

interface Template {
  parts: TemplatePart[];
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
}

interface PulseState {
  material: THREE.MeshBasicMaterial;
  rate: number;
  phase: number;
  style: 'double' | 'breathe';
  floor: number;
  hdr: readonly [number, number, number];
}

/** Små materialjusteringar ovanpå GLB:ns authorade PBR-värden (nedkylda, våta). */
const MATERIAL_ENV: Record<string, number> = {
  HarborHeroCraneSteel: 0.86,
  HarborHeroCraneSteelLight: 0.92,
  HarborHeroCraneAccent: 0.58,
  HarborHeroCraneCable: 0.46,
  HarborHeroShipHull: 0.52,
  HarborHeroShipHullDark: 0.46,
  HarborHeroShipSuperstructure: 0.58,
  HarborHeroShipDeck: 0.66,
  HarborHeroShipContainer: 0.55,
  HarborHeroBollardIron: 0.84,
  HarborHeroBollardRust: 0.5,
  HarborHeroBollardRope: 0.28,
  HarborHeroPalletWood: 0.4,
  HarborHeroPalletWoodDark: 0.38,
  HarborHeroPalletMetal: 0.7,
  HarborHeroCabinetSteel: 0.76,
  HarborHeroCabinetDoor: 0.82,
  HarborHeroCabinetDark: 0.56,
  HarborHeroCabinetHazard: 0.52,
  HarborHeroConduitSteel: 0.82,
  HarborHeroConduitCopper: 0.9,
  HarborHeroConduitDark: 0.58,
  HarborHeroConduitBox: 0.72,
};

const BEACON_RE = /beacon/i;
const WARM_RE = /window|warm/i;
const LAMP_RE = /lamp|led/i;

function restyle(material: THREE.MeshStandardMaterial): void {
  const key = material.name.replace(/\.\d+$/, '');
  material.envMapIntensity = MATERIAL_ENV[key] ?? 0.72;
  material.needsUpdate = true;
}

function disposeTemplate(template: Template): void {
  for (const geometry of template.geometries) geometry.dispose();
  for (const material of template.materials) material.dispose();
  template.geometries.clear();
  template.materials.clear();
  template.parts.length = 0;
}

/** Delade emissive material: varma fönster, kran-/fartygsfyrar och skåplampor. */
class EmissiveSet {
  readonly warm = new THREE.MeshBasicMaterial({
    name: 'harbor-hero:warm-window',
    color: new THREE.Color(1.72, 1.2, 0.7),
    toneMapped: true,
    fog: true,
  });
  private readonly beacons = new Map<string, PulseState>();

  beacon(kind: HarborHeroKind): THREE.MeshBasicMaterial {
    const key = `beacon:${kind}`;
    let state = this.beacons.get(key);
    if (state) return state.material;
    const isCrane = kind === 'gantryCrane';
    const isLamp = kind === 'electricalCabinet';
    const material = new THREE.MeshBasicMaterial({
      name: `harbor-hero:${isLamp ? 'cabinet-lamp' : `${kind}-beacon`}`,
      color: 0xff5a2e,
      toneMapped: true,
      fog: true,
    });
    state = isCrane
      ? { material, rate: 0.62, phase: 0.35, style: 'double', floor: 0.28, hdr: [3.1, 0.48, 0.19] }
      : isLamp
        ? { material, rate: 0.58, phase: 1.2, style: 'breathe', floor: 0.32, hdr: [2.5, 0.78, 0.32] }
        : { material, rate: 0.46, phase: 0.8, style: 'double', floor: 0.2, hdr: [2.8, 0.46, 0.2] };
    material.color.setRGB(state.hdr[0] * 0.3, state.hdr[1] * 0.3, state.hdr[2] * 0.3);
    this.beacons.set(key, state);
    return material;
  }

  update(time: number): void {
    for (const state of this.beacons.values()) {
      const ang = time * state.rate * Math.PI * 2 + state.phase;
      let pulse: number;
      if (state.style === 'double') {
        const first = Math.pow(Math.max(0, Math.sin(ang)), 6);
        const second = 0.55 * Math.pow(Math.max(0, Math.sin(ang + 0.8)), 8);
        pulse = state.floor + (1 - state.floor) * Math.min(1, (first + second) * 1.08);
      } else {
        pulse = state.floor + (1 - state.floor) * (0.5 - 0.5 * Math.cos(ang));
      }
      state.material.color.setRGB(state.hdr[0] * pulse, state.hdr[1] * pulse, state.hdr[2] * pulse);
    }
  }

  dispose(): void {
    this.warm.dispose();
    for (const state of this.beacons.values()) state.material.dispose();
    this.beacons.clear();
  }
}

/**
 * Ladda en typ och plocka ut en mesh per material. GLB:ns authorade origin
 * behålls (foten i y=0 och centrum i x/z=0 för markprops; bommen längs +X för
 * kranen) så att ankar- och fyrpositionerna är förutsägbara.
 */
async function loadTemplate(kind: HarborHeroKind, emissive: EmissiveSet): Promise<Template | null> {
  const spec = HARBOR_HERO_SPECS[kind];
  assetStatus.set(spec.statusKey, 'pending');
  try {
    const gltf = await new GLTFLoader().loadAsync(assetUrl(spec.file));
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    if (box.isEmpty()) {
      assetStatus.set(spec.statusKey, 'failed');
      return null;
    }
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const parts: TemplatePart[] = [];
    model.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh !== true || Array.isArray(mesh.material)) return;
      const source = mesh.material;
      let material: THREE.Material = source;
      if (BEACON_RE.test(source.name)) {
        material = emissive.beacon(kind);
        source.dispose();
      } else if (WARM_RE.test(source.name)) {
        material = emissive.warm;
        source.dispose();
      } else if (LAMP_RE.test(source.name)) {
        material = emissive.beacon('electricalCabinet');
        source.dispose();
      } else {
        if (source instanceof THREE.MeshStandardMaterial) restyle(source);
        materials.add(source);
      }
      geometries.add(mesh.geometry);
      parts.push({ geometry: mesh.geometry, material, matrix: mesh.matrixWorld.clone() });
    });
    if (parts.length === 0) {
      assetStatus.set(spec.statusKey, 'failed');
      return null;
    }
    assetStatus.set(spec.statusKey, 'ready');
    return { parts, geometries, materials };
  } catch {
    assetStatus.set(spec.statusKey, 'failed');
    return null;
  }
}

/**
 * Skapa hero-lagret. Gruppen fylls på när GLB:erna anlänt; endast harbor-01
 * får lagret. Returnerar direkt så att renderingen kan börja utan att vänta.
 */
export function createHarborHeroProps(scene: THREE.Scene, map: MapDefinition): HarborHeroProps {
  const group = new THREE.Group();
  group.name = 'harbor-hero-props';
  if (map.id !== 'harbor-01') {
    return {
      group,
      instances: 0,
      drawCalls: 0,
      update(): void { /* inget hero-lager på denna karta */ },
      dispose(): void { group.clear(); },
    };
  }
  scene.add(group);
  const emissive = new EmissiveSet();
  let disposed = false;
  let drawCalls = 0;
  const templates = new Map<HarborHeroKind, Template>();
  const instanced: THREE.InstancedMesh[] = [];

  const build = (kind: HarborHeroKind, template: Template): void => {
    const placements = HARBOR_HERO_LAYOUT.filter((p) => p.kind === kind);
    if (placements.length === 0) return;
    const place = new THREE.Matrix4();
    const local = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const cast = kind === 'bollardRope' || kind === 'wornPallet' || kind === 'electricalCabinet';
    const receive = kind !== 'gantryCrane' && kind !== 'distantShip';
    for (const part of template.parts) {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, placements.length);
      mesh.name = `harbor-hero:${kind}:${part.material.name}`;
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      placements.forEach((p, i) => {
        position.set(p.x, p.y, p.z);
        quaternion.setFromAxisAngle(yAxis, p.yaw);
        scale.setScalar(p.scale);
        place.compose(position, quaternion, scale);
        local.copy(place).multiply(part.matrix);
        mesh.setMatrixAt(i, local);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      instanced.push(mesh);
      drawCalls += 1;
      group.add(mesh);
    }
  };

  const kinds = [...new Set(HARBOR_HERO_LAYOUT.map((p) => p.kind))];
  for (const kind of kinds) {
    void loadTemplate(kind, emissive).then((template) => {
      if (!template) return;
      if (disposed) {
        disposeTemplate(template);
        return;
      }
      templates.set(kind, template);
      build(kind, template);
    });
  }

  let lastPulse = -1;
  const update = (time: number): void => {
    if (disposed || Math.abs(time - lastPulse) < 1 / 120) return;
    lastPulse = time;
    emissive.update(time);
  };
  update(0);

  return {
    group,
    get instances(): number {
      return HARBOR_HERO_LAYOUT.length;
    },
    get drawCalls(): number {
      return drawCalls;
    },
    update,
    dispose(): void {
      disposed = true;
      group.removeFromParent();
      group.clear();
      for (const mesh of instanced) mesh.dispose();
      instanced.length = 0;
      drawCalls = 0;
      for (const template of templates.values()) disposeTemplate(template);
      templates.clear();
      emissive.dispose();
    },
  };
}

/** Statisk budget för tester/QA: antal instanser och högsta tillåtna draw calls. */
export const HARBOR_HERO_STATS = {
  instances: HARBOR_HERO_LAYOUT.length,
  counts: HARBOR_HERO_COUNTS,
  maxDrawCalls: HARBOR_HERO_MAX_DRAW_CALLS,
} as const;

/** Hjälptyp för tester: alla placeringar av en typ. */
export function heroPlacements(kind: HarborHeroKind): readonly HarborHeroPlacement[] {
  return HARBOR_HERO_LAYOUT.filter((p) => p.kind === kind);
}
