import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from '../core/asset-url';
import { assetStatus } from '../core/asset-status';
import type { WeaponId, WeaponViewModelAsset } from '../data/weapons';
import { addMuzzleFlash } from './viewmodel-fx';
import type { VMKit, WeaponRig } from './viewmodel-kit';

/**
 * GRÅBOX — riktiga förstapersonsvapen (CC0, Quaternius via Poly Pizza).
 *
 * Varje vapen i `src/data/weapons.ts` pekar på en GLB-fil och äger sin skala,
 * rotation, position samt höft-/ADS-pose. Den här modulen laddar filen
 * asynkront, centrerar den kring bounding boxen, roterar mynningen mot −Z och
 * bygger en `WeaponRig` som `viewmodel.ts` poserar med samma rekyl-, bob-,
 * sway-, omladdnings- och switch-mekanik som den procedurella reservmodellen.
 * Allt arbete sker i kamerarummets rigg: `group.position/rotation` sätts varje
 * bildruta av orkestreringen.
 */

/**
 * Färg-/ytjustering per materialnamn i Quaternius-modellerna. Originalen är
 * exporterade med mycket mörka linjära basfärger och enhetlig metall/roughness;
 * här får trä, stål och polymer läsvärden som matchar spelets varma eftermiddag.
 */
const MATERIAL_LOOK: Record<string, { color: number; roughness: number; metalness: number }> = {
  Wood: { color: 0x7a5434, roughness: 0.7, metalness: 0.04 },
  DarkWood: { color: 0x4f3624, roughness: 0.76, metalness: 0.04 },
  Black: { color: 0x26292d, roughness: 0.52, metalness: 0.38 },
  DarkMetal: { color: 0x3a4048, roughness: 0.46, metalness: 0.56 },
  Metal: { color: 0x7c838b, roughness: 0.36, metalness: 0.72 },
  Green: { color: 0x4f5c44, roughness: 0.68, metalness: 0.12 },
  Grey: { color: 0x6b737c, roughness: 0.48, metalness: 0.46 },
  Glass: { color: 0x162b3a, roughness: 0.08, metalness: 0.62 },
};

/** Samla ihop allt som GLB:n äger så att dispose frigör GPU-minnet. */
function disposeModel(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh !== true) return;
    geometries.add(mesh.geometry);
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      materials.add(material);
      const standard = material as THREE.MeshStandardMaterial;
      for (const texture of [
        standard.map,
        standard.normalMap,
        standard.roughnessMap,
        standard.metalnessMap,
        standard.emissiveMap,
        standard.aoMap,
      ]) {
        if (texture) textures.add(texture);
      }
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}

/** Bygg en rigg runt den laddade modellen; null om filen saknar renderbar geometri. */
export async function loadViewmodelAsset(
  id: WeaponId,
  asset: WeaponViewModelAsset,
  kit: VMKit,
): Promise<WeaponRig | null> {
  assetStatus.set(`model:viewmodel:${id}`, 'pending');
  const gltf = await new GLTFLoader().loadAsync(assetUrl(asset.model));
  const model = gltf.scene;

  // 1) Rotera och centrera i den riktning som konfigurationen anger.
  model.rotation.set(asset.rotation[0], asset.rotation[1], asset.rotation[2]);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  if (box.isEmpty()) {
    disposeModel(model);
    assetStatus.set(`model:viewmodel:${id}`, 'failed');
    return null;
  }
  const center = box.getCenter(new THREE.Vector3());
  model.position.sub(center);

  // 2) Skala till meter och lägg på vapnets efterjustering.
  const scaled = new THREE.Group();
  scaled.name = `vm-${id}-glb-model`;
  scaled.add(model);
  scaled.scale.setScalar(asset.scale);
  scaled.position.set(asset.position[0], asset.position[1], asset.position[2]);

  // 3) Materialpass: läsvänliga färger, lite våta metaller och ingen culling.
  const materials = new Set<THREE.Material>();
  model.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh !== true) return;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) materials.add(material);
  });
  for (const material of materials) {
    if (material instanceof THREE.MeshStandardMaterial) {
      const look = MATERIAL_LOOK[material.name];
      if (look) {
        material.color.setHex(look.color);
        material.roughness = look.roughness;
        material.metalness = look.metalness;
      }
      material.envMapIntensity = material.name === 'Glass' ? 1.8 : 1.15;
      material.needsUpdate = true;
    }
  }

  // 4) Rigg + mynningsflamma (samma eld/ljus som de procedurella vapnen).
  const group = new THREE.Group();
  group.name = `vm-${id}-glb`;
  group.add(scaled);
  const flash = addMuzzleFlash(kit, group, asset.muzzle, asset.flashScale);
  assetStatus.set(`model:viewmodel:${id}`, 'ready');

  return {
    id,
    group,
    magazine: null,
    magDrop: { offset: [0, 0, 0], rot: [0, 0, 0] },
    hipPos: asset.hipPos,
    hipRot: asset.hipRot,
    adsPos: asset.adsPos,
    adsRot: asset.adsRot,
    aim: [0, 0, 0],
    adsTarget: [0, 0, -0.3],
    flash,
    kick: asset.kick ?? 1,
    hideAtAds: asset.hideAtAds ?? null,
    dispose(): void {
      group.removeFromParent();
      group.clear();
      disposeModel(model);
      materials.clear();
    },
  };
}
