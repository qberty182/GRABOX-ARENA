import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from '../core/asset-url';
import { assetStatus } from '../core/asset-status';
import type { VMKit } from './viewmodel-kit';

/**
 * GRÅBOX — Blender-byggda sikten för förstapersonsriggen.
 *
 * `tools/blender_weapon_sights.py` exporterar tre fasade GLB:er till
 * `public/models/weapons/` (1 enhet = 1 m, Y upp, mynningen mot −Z):
 *
 *   vk72-rear-sight.glb   origin = ghost-ringens öppningscentrum (siktlinjen)
 *   vk72-front-sight.glb  origin = den självlysande kornprickens centrum
 *   rx7-scope.glb         origin = optiska axelns mitt; fäste till y = −44 mm
 *
 * Modulerna laddas asynkront via GLTFLoader + assetUrl och rapporterar
 * `pending`/`ready`/`failed` till assetStatus under
 * `model:viewmodel-sight:<filnamn utan .glb>`. Skulle en fil saknas (eller
 * tidsgränsen passera) byggs en liten procedurell reserv i samma monteringspunkt
 * och spelet fortsätter utan undantag. Reservegeometrin ligger i kit.geoms och
 * frigörs tillsammans med riggen; GLB:ns egna geometrier/material/texturer
 * frigörs i `dispose()`. Inga 404:or i normal drift eftersom filerna finns i
 * public/.
 */

export type SightAssetId = 'vk72-rear-sight' | 'vk72-front-sight' | 'rx7-scope';
export type SightState = 'pending' | 'ready' | 'fallback';

/** Statisk sökväg (relativ till public/) för varje sikte. */
export const SIGHT_FILES: Record<SightAssetId, string> = {
  'vk72-rear-sight': 'models/weapons/vk72-rear-sight.glb',
  'vk72-front-sight': 'models/weapons/vk72-front-sight.glb',
  'rx7-scope': 'models/weapons/rx7-scope.glb',
};

/** Nyckel i assetStatus (samma mönster som övriga viewmodel-tillgångar). */
export const sightStatusKey = (id: SightAssetId): string => `model:viewmodel-sight:${id}`;

const LOAD_TIMEOUT_MS = 8000;

const ENV_BOOST: Record<string, number> = {
  SightSteel: 1.35,
  SightEdge: 1.5,
  SightBore: 0.5,
  SightAccent: 1.15,
  SightGlow: 1.0,
  ScopeBody: 1.2,
  ScopeEdge: 1.5,
  ScopeBore: 0.5,
  ScopeRubber: 0.55,
  ScopeLens: 1.9,
  ScopeCoating: 1.9,
  ScopeAccent: 1.15,
};

export interface SightHandle {
  readonly id: SightAssetId;
  /** Nyckeln som rapporteras till assetStatus. */
  readonly key: string;
  /** 'pending' medan filen laddas, 'ready' när GLB:n sitter, 'fallback' vid fel. */
  readonly state: SightState;
  dispose(): void;
}

function eachMaterial(root: THREE.Object3D, visit: (material: THREE.Material) => void): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh !== true) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) visit(material);
  });
}

/** GPU-städning för allt som GLB:n äger (geometri, material, texturer). */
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
      for (const texture of [standard.map, standard.normalMap, standard.roughnessMap, standard.metalnessMap, standard.emissiveMap, standard.aoMap]) {
        if (texture) textures.add(texture);
      }
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}

/** Anpassa GLB-materialen till viewmodel-scenens varma miljö och PMREM-ljus. */
function adoptModel(root: THREE.Object3D): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh !== true) return;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
  });
  eachMaterial(root, (material) => {
    if (material instanceof THREE.MeshStandardMaterial) {
      material.envMapIntensity = ENV_BOOST[material.name] ?? 1.2;
      material.needsUpdate = true;
    }
  });
}

const registry = new Map<SightAssetId, SightHandle>();

/** Status för alla sikten som just nu är laddade (till debug-API:t). */
export function sightStates(): Record<string, SightState> {
  const out: Record<string, SightState> = {};
  for (const handle of registry.values()) out[handle.key] = handle.state;
  return out;
}

/**
 * Montera ett sikte i `mount` (en grupp i vapnets lokala rum, placerad på
 * siktlinjen). Returnerar ett handtag vars `dispose()` släpper både GLB-resurser
 * och eventuell reservgeometri. Reserven byggs bara om GLB:n inte kan laddas.
 */
export function attachSight(id: SightAssetId, mount: THREE.Object3D, kit: VMKit): SightHandle {
  const key = sightStatusKey(id);
  assetStatus.set(key, 'pending');
  const root = new THREE.Group();
  root.name = `vm-sight-${id}`;
  root.visible = true;
  mount.add(root);

  let state: SightState = 'pending';
  let disposed = false;
  let model: THREE.Object3D | null = null;
  let settled = false;

  const handle: SightHandle = {
    id,
    key,
    get state(): SightState {
      return state;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      settled = true;
      root.removeFromParent();
      if (model) {
        disposeModel(model);
        model = null;
      }
      root.clear();
      if (registry.get(id) === handle) registry.delete(id);
    },
  };
  registry.set(id, handle);

  const fallback = (): void => {
    if (disposed || state !== 'pending') return;
    state = 'fallback';
    assetStatus.set(key, 'failed');
    try {
      buildSightFallback(kit, id, root);
    } catch (error) {
      console.warn(`[GRÅBOX] Could not build the fallback sight for ${id}.`, error);
    }
  };

  const timer = setTimeout(() => {
    if (settled || disposed) return;
    settled = true;
    console.warn(`[GRÅBOX] Sight ${id} took too long; using the procedural fallback.`);
    fallback();
  }, LOAD_TIMEOUT_MS);

  new GLTFLoader().load(
    assetUrl(SIGHT_FILES[id]),
    (gltf) => {
      if (settled || disposed) {
        disposeModel(gltf.scene);
        return;
      }
      settled = true;
      clearTimeout(timer);
      // Sent svar efter timeout: byt ut reserven mot den riktiga modellen.
      if (state === 'fallback') {
        root.clear();
        state = 'pending';
      }
      adoptModel(gltf.scene);
      model = gltf.scene;
      root.add(model);
      state = 'ready';
      assetStatus.set(key, 'ready');
    },
    undefined,
    (error: unknown) => {
      if (settled || disposed) return;
      settled = true;
      clearTimeout(timer);
      console.warn(`[GRÅBOX] Sight ${id} could not be loaded (${SIGHT_FILES[id]}); using the procedural fallback.`, error);
      fallback();
    },
  );

  return handle;
}

/**
 * Lågpoly-reserv om en siktes-GLB saknas. Samma monteringspunkt/origo som GLB:n,
 * så siktbilden (korn, ring, kikare) blir densamma men enklare. Byggs bara i
 * felvägen — i normal drift ritas uteslutande Blender-modellerna.
 */
export function buildSightFallback(kit: VMKit, id: SightAssetId, parent: THREE.Object3D): void {
  const m = kit.mat;
  if (id === 'vk72-rear-sight') {
    kit.rbox(parent, m.steelDark, [0.046, 0.006, 0.044], [0, -0.0415, 0.004], { r: 0.002, seg: 1 });
    kit.rbox(parent, m.steelDark, [0.022, 0.026, 0.030], [0, -0.031, 0.002], { r: 0.004, seg: 1 });
    kit.torus(parent, m.steelDark, 0.0186, 0.0020, [0, 0, 0], { seg: 8, tubular: 24 });
    for (const s of [-1, 1]) {
      kit.rbox(parent, m.steelDark, [0.0055, 0.036, 0.018], [s * 0.0245, 0.004, 0.002], { r: 0.002, seg: 1, rot: [0, 0, s * 0.08] });
    }
    kit.cyl(parent, m.steelMid, 0.006, 0.006, 0.008, [0.029, -0.034, 0.004], { axis: 'x', seg: 12 });
    kit.cyl(parent, m.accent, 0.0032, 0.0032, 0.003, [0.0338, -0.034, 0.004], { axis: 'x', seg: 10 });
    return;
  }
  if (id === 'vk72-front-sight') {
    kit.cyl(parent, m.steelDark, 0.0180, 0.0180, 0.026, [0, -0.092, 0], { axis: 'z', seg: 20 });
    kit.rbox(parent, m.steelDark, [0.012, 0.064, 0.014], [0, -0.052, 0], { r: 0.004, seg: 1 });
    kit.torus(parent, m.steelDark, 0.0166, 0.0022, [0, 0, 0], { arc: Math.PI, seg: 8, tubular: 20 });
    kit.box(parent, m.steelDark, [0.0036, 0.022, 0.0036], [0, -0.011, 0]);
    kit.sphere(parent, m.accentGlow, 0.0028, [0, 0.0004, 0.001], { seg: 10 });
    return;
  }
  // rx7-scope: enkel tub + klockor + linser + torn + två byglar på bas.
  kit.cyl(parent, m.steelDark, 0.0150, 0.0150, 0.200, [0, 0, -0.005], { axis: 'z', seg: 22 });
  kit.cyl(parent, m.steelDark, 0.0155, 0.0335, 0.070, [0, 0, -0.130], { axis: 'z', seg: 22 });
  kit.cyl(parent, m.steelDark, 0.0340, 0.0340, 0.060, [0, 0, -0.195], { axis: 'z', seg: 22 });
  kit.cyl(parent, m.steelDark, 0.0345, 0.0345, 0.050, [0, 0, -0.250], { axis: 'z', seg: 22, open: true });
  kit.disc(parent, m.lens, 0.0300, [0, 0, -0.226], { rot: [0, Math.PI, 0], seg: 24 });
  kit.cyl(parent, m.steelDark, 0.0300, 0.0155, 0.070, [0, 0, 0.130], { axis: 'z', seg: 22 });
  kit.cyl(parent, m.steelDark, 0.0310, 0.0310, 0.030, [0, 0, 0.175], { axis: 'z', seg: 22 });
  kit.disc(parent, m.lens, 0.0265, [0, 0, 0.1915], { seg: 24 });
  kit.torus(parent, m.rubber, 0.0300, 0.0055, [0, 0, 0.190], { seg: 8, tubular: 20 });
  kit.cyl(parent, m.steelDark, 0.0135, 0.0135, 0.022, [0, 0.030, -0.020], { axis: 'y', seg: 16 });
  kit.cyl(parent, m.steelDark, 0.0135, 0.0135, 0.022, [0.030, 0, -0.020], { axis: 'x', seg: 16 });
  kit.cyl(parent, m.steelMid, 0.0100, 0.0100, 0.008, [0, 0.044, -0.020], { axis: 'y', seg: 14 });
  kit.cyl(parent, m.steelMid, 0.0100, 0.0100, 0.008, [0.044, 0, -0.020], { axis: 'x', seg: 14 });
  kit.box(parent, m.steelDark, [0.038, 0.014, 0.180], [0, -0.037, -0.002]);
  for (const z of [-0.070, 0.060]) {
    kit.torus(parent, m.steelDark, 0.0190, 0.0040, [0, 0, z], { seg: 8, tubular: 20 });
    kit.box(parent, m.steelDark, [0.030, 0.028, 0.030], [0, -0.024, z]);
  }
}
