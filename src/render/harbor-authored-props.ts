import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from '../core/asset-url';
import { assetStatus } from '../core/asset-status';
import type { MapDefinition } from '../data/types';
import {
  HARBOR_AUTHORED_LAYOUT,
  HARBOR_AUTHORED_SPECS,
  type HarborPropKind,
  type HarborPropPlacement,
} from './harbor-authored-layout';

/**
 * GRÅBOX — egna, Blender-byggda hamnprops (original, CC0).
 *
 * Fyra lätta GLB:er (barriär, trälåda, kabeltrumma, skrothög) laddas asynkront
 * via GLTFLoader + assetUrl och rapporterar pending/ready/failed till
 * assetStatus under `model:harbor-prop:*`. Varje GLB har en mesh per material
 * (4 delar); alla kopior av en del ritas med en enda `InstancedMesh` – 16 draw
 * calls för hela uppsättningen, oavsett antal instanser. Placeringarna är
 * rena dekorationer i `harbor-authored-layout.ts`; kollisionen är orörd.
 */

export interface HarborAuthoredProps {
  readonly group: THREE.Group;
  /** Antal placerade instanser (alla typer). */
  readonly instances: number;
  /** Antal instansierade mesh-delar = draw calls för hela uppsättningen. */
  readonly drawCalls: number;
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

/** En liten, materialnamnsbaserad justering ovanpå GLB:ns authorade PBR-värden. */
const MATERIAL_LOOK: Record<string, { roughnessScale?: number; metalnessScale?: number; envMapIntensity: number }> = {
  HarborBarrierSteel: { envMapIntensity: 0.7 },
  HarborBarrierFrame: { envMapIntensity: 0.85 },
  HarborBarrierRust: { envMapIntensity: 0.55 },
  HarborBarrierHazard: { roughnessScale: 0.92, envMapIntensity: 0.7 },
  HarborCrateWood: { envMapIntensity: 0.5 },
  HarborCrateWoodDark: { envMapIntensity: 0.5 },
  HarborCrateMetal: { envMapIntensity: 0.9 },
  HarborCrateMark: { envMapIntensity: 0.5 },
  HarborDrumWood: { envMapIntensity: 0.5 },
  HarborDrumWoodDark: { envMapIntensity: 0.5 },
  HarborDrumSteel: { envMapIntensity: 0.9 },
  HarborDrumCable: { roughnessScale: 1.05, envMapIntensity: 0.6 },
  HarborScrapRust: { envMapIntensity: 0.55 },
  HarborScrapSheet: { envMapIntensity: 0.72 },
  HarborScrapIron: { envMapIntensity: 0.88 },
  HarborScrapWood: { envMapIntensity: 0.5 },
};

function restyle(root: THREE.Object3D): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh !== true) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const material = mesh.material;
    if (Array.isArray(material) || !(material instanceof THREE.MeshStandardMaterial)) return;
    const look = MATERIAL_LOOK[material.name];
    if (look) {
      if (look.roughnessScale !== undefined) material.roughness = Math.min(1, material.roughness * look.roughnessScale);
      if (look.metalnessScale !== undefined) material.metalness = Math.min(1, material.metalness * look.metalnessScale);
      material.envMapIntensity = look.envMapIntensity;
    }
    material.needsUpdate = true;
  });
}

function collectTemplate(group: THREE.Group): Template {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const parts: TemplatePart[] = [];
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh !== true) return;
    if (Array.isArray(mesh.material)) return;
    parts.push({ geometry: mesh.geometry, material: mesh.material, matrix: mesh.matrixWorld.clone() });
    geometries.add(mesh.geometry);
    materials.add(mesh.material);
  });
  return { parts, geometries, materials };
}

function disposeTemplate(template: Template): void {
  for (const geometry of template.geometries) geometry.dispose();
  for (const material of template.materials) material.dispose();
  template.geometries.clear();
  template.materials.clear();
  template.parts.length = 0;
}

/** Ladda en prop-typ och normalisera så foten står på y=0 och mitten i x/z=0. */
async function loadTemplate(kind: HarborPropKind): Promise<Template | null> {
  const spec = HARBOR_AUTHORED_SPECS[kind];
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
    const center = box.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= box.min.y;
    restyle(model);
    const group = new THREE.Group();
    group.name = `harbor-prop-template:${kind}`;
    group.add(model);
    assetStatus.set(spec.statusKey, 'ready');
    return collectTemplate(group);
  } catch {
    assetStatus.set(spec.statusKey, 'failed');
    return null;
  }
}

/**
 * Skapa och börja ladda de egna hamnpropsen. Returnerar direkt en tom grupp
 * som fylls på när GLB-filerna anlänt; endast harbor-01 får props.
 */
export function createHarborAuthoredProps(map: MapDefinition, scene: THREE.Scene): HarborAuthoredProps {
  const group = new THREE.Group();
  group.name = 'harbor-authored-props';
  if (map.id !== 'harbor-01') {
    return { group, instances: 0, drawCalls: 0, dispose(): void { group.clear(); } };
  }
  scene.add(group);
  let disposed = false;
  let drawCalls = 0;
  const templates = new Map<HarborPropKind, Template>();
  const instanced: THREE.InstancedMesh[] = [];
  const placementsByKind = new Map<HarborPropKind, HarborPropPlacement[]>();

  const build = (kind: HarborPropKind, template: Template): void => {
    const placements = HARBOR_AUTHORED_LAYOUT.filter((p) => p.kind === kind);
    if (placements.length === 0) return;
    placementsByKind.set(kind, placements);
    const place = new THREE.Matrix4();
    const local = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const yAxis = new THREE.Vector3(0, 1, 0);
    for (const part of template.parts) {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, placements.length);
      mesh.name = `harbor-prop:${kind}:${part.material.name}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      placements.forEach((p, i) => {
        position.set(p.x, p.y ?? 0, p.z);
        quaternion.setFromAxisAngle(yAxis, p.yaw);
        scale.setScalar(p.scale ?? 1);
        place.compose(position, quaternion, scale);
        place.multiply(part.matrix);
        local.copy(place);
        mesh.setMatrixAt(i, local);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      instanced.push(mesh);
      drawCalls += 1;
      group.add(mesh);
    }
  };

  const kinds = [...new Set(HARBOR_AUTHORED_LAYOUT.map((p) => p.kind))];
  for (const kind of kinds) {
    void loadTemplate(kind).then((template) => {
      if (!template) return;
      if (disposed) {
        disposeTemplate(template);
        return;
      }
      templates.set(kind, template);
      build(kind, template);
    });
  }

  return {
    group,
    get instances(): number {
      let count = 0;
      for (const placements of placementsByKind.values()) count += placements.length;
      return count;
    },
    get drawCalls(): number {
      return drawCalls;
    },
    dispose(): void {
      disposed = true;
      group.clear();
      for (const mesh of instanced) mesh.dispose();
      instanced.length = 0;
      drawCalls = 0;
      placementsByKind.clear();
      for (const template of templates.values()) disposeTemplate(template);
      templates.clear();
      group.removeFromParent();
    },
  };
}
