import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from '../core/asset-url';
import { assetStatus } from '../core/asset-status';

/**
 * Riktiga CC0-botresurser (Quaternius via Poly Pizza, se `public/CREDITS.md`):
 *   - `swat.glb` — riggad SWAT-soldat (1,82 m, 24 animationer: Idle_Gun,
 *     Idle_Gun_Pointing, Walk, Run, Run_Shoot, Gun_Shoot, Death m.fl.).
 *   - `pistol.glb` — Quaternius pistol, liten nog för den ena handens
 *     skytteanimationer i SWAT-riggen.
 *
 * SWAT-modellen är authorad med fronten mot +Z och fötterna kring y=0. Botarnas
 * lokala framåtrikting är −Z, så mallen roteras ett halvt varv och skalas till
 * ca 1,89 m. Allt laddas en gång; varje bot klonar skelettet med SkeletonUtils.
 */

const SWAT_FILE = 'models/characters/swat.glb';
const PISTOL_FILE = 'models/characters/pistol.glb';
const BOT_SCALE = 1.04;
const PISTOL_LENGTH = 0.24;

export interface BotAssets {
  template: THREE.Group;
  animations: readonly THREE.AnimationClip[];
  pistol: THREE.Group | null;
}

const PISTOL_LOOK: Record<string, { color: number; roughness: number; metalness: number }> = {
  DarkWood: { color: 0x5a3d29, roughness: 0.7, metalness: 0.08 },
  Wood: { color: 0x6b4a30, roughness: 0.7, metalness: 0.06 },
  Metal: { color: 0x7a8188, roughness: 0.4, metalness: 0.7 },
  Black: { color: 0x26292e, roughness: 0.55, metalness: 0.35 },
  DarkMetal: { color: 0x3a4048, roughness: 0.48, metalness: 0.55 },
  Black2: { color: 0x1c1f23, roughness: 0.6, metalness: 0.3 },
};

/** Ladda och normalisera pistolen: mynningen mot −Z, bbox-centrum i origo, ~24 cm lång. */
async function loadPistol(): Promise<THREE.Group> {
  const gltf = await new GLTFLoader().loadAsync(assetUrl(PISTOL_FILE));
  const root = gltf.scene;
  root.rotation.set(0, Math.PI / 2, 0);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  root.position.sub(center);
  const normalized = new THREE.Group();
  normalized.name = 'bot-pistol-template';
  normalized.add(root);
  normalized.scale.setScalar(PISTOL_LENGTH / Math.max(0.001, size.z));
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh !== true) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue;
      const look = PISTOL_LOOK[material.name];
      if (look) {
        material.color.setHex(look.color);
        material.roughness = look.roughness;
        material.metalness = look.metalness;
      }
      material.envMapIntensity = 0.9;
      material.needsUpdate = true;
    }
  });
  return normalized;
}

let pending: Promise<BotAssets | null> | null = null;

/** Ladda SWAT + pistol en gång. Returnerar null om SWAT saknas (→ procedurell fallback). */
export function loadBotAssets(): Promise<BotAssets | null> {
  if (pending) return pending;
  pending = (async (): Promise<BotAssets | null> => {
    assetStatus.set('model:bot:swat', 'pending');
    assetStatus.set('model:bot:pistol', 'pending');
    try {
      const gltf = await new GLTFLoader().loadAsync(assetUrl(SWAT_FILE));
      const template = gltf.scene;
      template.rotation.y = Math.PI;
      template.scale.setScalar(BOT_SCALE);
      template.updateMatrixWorld(true);
      assetStatus.set('model:bot:swat', 'ready');
      let pistol: THREE.Group | null = null;
      try {
        pistol = await loadPistol();
        assetStatus.set('model:bot:pistol', 'ready');
      } catch {
        assetStatus.set('model:bot:pistol', 'failed');
      }
      return { template, animations: gltf.animations, pistol };
    } catch {
      assetStatus.set('model:bot:swat', 'failed');
      assetStatus.set('model:bot:pistol', 'failed');
      return null;
    }
  })();
  return pending;
}

/** Frigör den delade SWAT-/pistolgeometrin när hela botpoolen stängs. */
export function disposeBotAssets(assets: BotAssets | null): void {
  if (!assets) return;
  // Tillåt en senare GameRenderer (t.ex. efter en omstart av appen) att ladda om
  // färska kopior i stället för den redan frigjorda mallen.
  pending = null;
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const roots: THREE.Object3D[] = [assets.template];
  if (assets.pistol) roots.push(assets.pistol);
  for (const root of roots) {
    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh !== true) return;
      geometries.add(mesh.geometry);
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list) {
        materials.add(material);
        const standard = material as THREE.MeshStandardMaterial;
        for (const texture of [standard.map, standard.normalMap, standard.roughnessMap, standard.metalnessMap]) {
          if (texture) textures.add(texture);
        }
      }
    });
  }
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}
