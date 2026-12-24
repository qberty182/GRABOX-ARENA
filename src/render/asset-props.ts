import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from '../core/asset-url';
import { assetStatus } from '../core/asset-status';
import type { MapDefinition } from '../data/types';
import { HARBOR_PROP_PLACEMENTS, PROP_LOOK, PROP_SPECS, type PropKind } from './asset-prop-layout';

/**
 * GRÅBOX — riktiga CC0-utomhusprops på Hamnfront 01 (Quaternius via Poly Pizza).
 *
 * Fem GLB-typer laddas asynkront och placeras som rena dekorationer längs
 * kajmurar, gator, containrar och torgkanter – utanför botarnas waypoint-nät
 * och utan att ändra den solida kartkollisionen. Palmen är ersatt av de
 * procedurella nordiska träden i `overcast-trees.ts`; `palm-tree.glb` ligger
 * kvar på disk som dokumenterad reserv. Varje typ ritas som
 * `InstancedMesh` per delmaterial (en draw call per mesh/material i stället för
 * en per kopia), vilket håller nere draw calls trots ett tätt gatuliv.
 * Placeringarna ligger i `asset-prop-layout.ts`.
 */

export { HARBOR_PROP_PLACEMENTS } from './asset-prop-layout';

export interface AssetProps {
  readonly group: THREE.Group;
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
  textures: Set<THREE.Texture>;
}

function restyle(root: THREE.Object3D): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh !== true) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue;
      const look = PROP_LOOK[material.name];
      if (look) {
        material.color.setHex(look.color);
        material.roughness = look.roughness;
        material.metalness = look.metalness;
      }
      if (material.name === 'Atlas') {
        material.roughness = 0.9;
        material.metalness = 0.02;
        material.envMapIntensity = 0.6;
      } else if (material.name === 'Atlas.047') {
        material.roughness = 0.68;
        material.metalness = 0.12;
        material.envMapIntensity = 0.63;
      } else if (material.name === 'Texture_Fence') {
        material.roughness = 0.72;
        material.metalness = 0.1;
        material.side = THREE.DoubleSide;
        material.envMapIntensity = 0.6;
      } else if (!material.map) {
        material.envMapIntensity = 0.72;
      }
      material.needsUpdate = true;
    }
  });
}

function collectTemplate(group: THREE.Group): Template {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const parts: TemplatePart[] = [];
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh !== true) return;
    if (Array.isArray(mesh.material)) return; // delade atlaser: första materialet räcker för propsen
    const material = mesh.material;
    parts.push({ geometry: mesh.geometry, material, matrix: mesh.matrixWorld.clone() });
    geometries.add(mesh.geometry);
    materials.add(material);
    const standard = material as THREE.MeshStandardMaterial;
    for (const texture of [standard.map, standard.normalMap, standard.roughnessMap, standard.metalnessMap]) {
      if (texture) textures.add(texture);
    }
  });
  return { parts, geometries, materials, textures };
}

function disposeTemplate(template: Template): void {
  for (const geometry of template.geometries) geometry.dispose();
  for (const material of template.materials) material.dispose();
  for (const texture of template.textures) texture.dispose();
  template.geometries.clear();
  template.materials.clear();
  template.textures.clear();
  template.parts.length = 0;
}

/** Ladda en prop-typ, normalisera så fötterna står på y=0 och mitten i x/z=0. */
async function loadTemplate(kind: PropKind): Promise<Template | null> {
  const spec = PROP_SPECS[kind];
  assetStatus.set(`model:prop:${kind}`, 'pending');
  try {
    const gltf = await new GLTFLoader().loadAsync(assetUrl(spec.file));
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    if (box.isEmpty()) {
      assetStatus.set(`model:prop:${kind}`, 'failed');
      return null;
    }
    const center = box.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= box.min.y;
    restyle(model);
    const group = new THREE.Group();
    group.name = `prop-template:${kind}`;
    group.add(model);
    group.scale.setScalar(spec.scale);
    assetStatus.set(`model:prop:${kind}`, 'ready');
    return collectTemplate(group);
  } catch {
    assetStatus.set(`model:prop:${kind}`, 'failed');
    return null;
  }
}

/**
 * Skapa och börja ladda de riktiga utomhuspropsen. Returnerar direkt en tom
 * grupp som fylls på när GLB-filerna anlänt; endast harbor-01 får props.
 */
export function createAssetProps(map: MapDefinition, scene: THREE.Scene): AssetProps {
  const group = new THREE.Group();
  group.name = 'asset-props';
  if (map.id !== 'harbor-01') {
    return { group, dispose(): void { group.clear(); } };
  }
  scene.add(group);
  let disposed = false;
  const templates = new Map<PropKind, Template>();
  const instanced: THREE.InstancedMesh[] = [];

  const build = (kind: PropKind, template: Template): void => {
    const placements = HARBOR_PROP_PLACEMENTS.filter((p) => p.kind === kind);
    if (placements.length === 0) return;
    const place = new THREE.Matrix4();
    const rot = new THREE.Matrix4();
    for (const part of template.parts) {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, placements.length);
      mesh.name = `prop:${kind}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      placements.forEach((p, i) => {
        rot.makeRotationY(p.yaw);
        place.copy(rot).setPosition(p.x, 0, p.z);
        place.multiply(part.matrix);
        mesh.setMatrixAt(i, place);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      instanced.push(mesh);
      group.add(mesh);
    }
  };

  const kinds = [...new Set(HARBOR_PROP_PLACEMENTS.map((p) => p.kind))];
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
    dispose(): void {
      disposed = true;
      group.clear();
      for (const mesh of instanced) mesh.dispose();
      instanced.length = 0;
      for (const template of templates.values()) disposeTemplate(template);
      templates.clear();
      group.removeFromParent();
    },
  };
}
