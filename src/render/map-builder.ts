import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapBox, MapDefinition } from '../data/types';
import { createAssetProps } from './asset-props';
import { createAtmosphere, type Atmosphere } from './atmosphere';
import { FINISH_TILE } from './finish-materials';
import { createHarborAuthoredProps } from './harbor-authored-props';
import { MaterialLibrary, SURFACE_TILE } from './materials';
import { createWorldLife } from './world-life';

/**
 * Builds the whole arena scene from MapDefinition: every solid box is rendered
 * as its exact AABB (no ramps, no invisible blockers), merged per material into
 * a handful of static meshes so the draw-call count stays low. Signs become
 * textured planes, and atmosphere.ts adds sky, lights, haze and beacon halos.
 */

export interface BuiltMap {
  readonly scene: THREE.Scene;
  update(time: number): void;
  /** Rebuilds the PMREM environment after a lost WebGL context is restored. */
  refreshEnvironment(renderer: THREE.WebGLRenderer): void;
  /** Releases the stale environment reference while the context is lost. */
  forgetEnvironment(): void;
  dispose(): void;
}

interface Batch {
  material: THREE.Material;
  cast: boolean;
  receive: boolean;
  geometries: THREE.BufferGeometry[];
}

interface BuiltBox {
  material: THREE.Material;
  /** Metres per texture tile, or 0 to keep BoxGeometry's unit UVs. */
  tile: number;
  cast: boolean;
  receive: boolean;
}

function chooseMaterial(lib: MaterialLibrary, box: MapBox): BuiltBox {
  const far = box.id.startsWith('skyline-');
  const solid = box.solid !== false;
  const role = box.role;
  let material: THREE.Material;
  let tile = 0;
  if (role === 'beacon') {
    material = box.surface === 'grate' ? lib.getWindow() : lib.getLamp();
  } else if (box.finish && box.finish !== 'crate') {
    material = lib.getFinish(box.finish, box.tone);
    tile = FINISH_TILE[box.finish] ?? 0;
  } else if (role === 'crate') {
    material = lib.getCrate(box.tone);
  } else if (box.finish === 'crate') {
    material = lib.getCrate(box.tone);
  } else {
    material = lib.get(box.surface, box.tone);
    tile = SURFACE_TILE[box.surface];
  }
  const noCast = role === 'floor' || role === 'beacon' || role === 'trim' || role === 'rail' ||
    role === 'awning' || role === 'flag' || role === 'water' || role === 'glass';
  const cast = !far && !noCast && (solid || role === 'tree');
  const receive = !far && role !== 'beacon';
  return { material, tile, cast, receive };
}

/**
 * Scale BoxGeometry UVs to world metres, then translate to the box centre.
 * BoxGeometry face order is +X, -X, +Y, -Y, +Z, -Z (4 vertices each).
 */
function boxGeometry(box: MapBox, tile: number): THREE.BoxGeometry {
  const [w, h, d] = box.size;
  const geo = new THREE.BoxGeometry(w, h, d);
  if (tile > 0) {
    const uv = geo.attributes.uv;
    if (uv) {
      const spans: readonly (readonly [number, number])[] = [
        [d, h],
        [d, h],
        [w, d],
        [w, d],
        [w, h],
        [w, h],
      ];
      for (let face = 0; face < 6; face++) {
        const [su, sv] = spans[face];
        for (let i = 0; i < 4; i++) {
          const idx = face * 4 + i;
          uv.setXY(idx, (uv.getX(idx) * su) / tile, (uv.getY(idx) * sv) / tile);
        }
      }
      uv.needsUpdate = true;
    }
  }
  geo.translate(box.position[0], box.position[1], box.position[2]);
  return geo;
}

export function buildMap(renderer: THREE.WebGLRenderer, map: MapDefinition): BuiltMap {
  const scene = new THREE.Scene();
  const lib = new MaterialLibrary(map.theme, renderer.capabilities.getMaxAnisotropy());
  const batches = new Map<string, Batch>();
  const mergedGeometries: THREE.BufferGeometry[] = [];

  for (const box of map.boxes) {
    if (box.invisible) continue;
    const choice = chooseMaterial(lib, box);
    const key = `${choice.material.uuid}|${choice.cast ? 'c' : '-'}${choice.receive ? 'r' : '-'}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { material: choice.material, cast: choice.cast, receive: choice.receive, geometries: [] };
      batches.set(key, batch);
    }
    batch.geometries.push(boxGeometry(box, choice.tile));
  }

  for (const batch of batches.values()) {
    const merged = mergeGeometries(batch.geometries, false);
    for (const geo of batch.geometries) geo.dispose();
    batch.geometries.length = 0;
    if (!merged) continue;
    merged.computeBoundingSphere();
    mergedGeometries.push(merged);
    const mesh = new THREE.Mesh(merged, batch.material);
    mesh.castShadow = batch.cast;
    mesh.receiveShadow = batch.receive;
    mesh.name = `batch:${batch.material.name}`;
    scene.add(mesh);
  }

  // Painted floor: a single decal plane 4 mm above the solid floor's top face.
  const floorBox = map.boxes.find((b) => b.role === 'floor');
  let floorGeo: THREE.PlaneGeometry | null = null;
  if (floorBox) {
    const [fx, fy, fz] = floorBox.position;
    const [fw, fh, fd] = floorBox.size;
    floorGeo = new THREE.PlaneGeometry(fw, fd);
    const floor = new THREE.Mesh(floorGeo, lib.getFloor(fx, fz, fw, fd, map.id));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(fx, fy + fh / 2 + 0.004, fz);
    floor.receiveShadow = true;
    floor.name = 'floor-decal';
    scene.add(floor);
  }

  // Sign plates, mounted a few centimetres in front of their backing surfaces.
  const signGeometries: THREE.BufferGeometry[] = [];
  for (const sign of map.signs ?? []) {
    const geo = new THREE.PlaneGeometry(sign.width, sign.height);
    signGeometries.push(geo);
    const mesh = new THREE.Mesh(geo, lib.createSignMaterial(sign));
    mesh.position.set(sign.position[0], sign.position[1], sign.position[2]);
    mesh.rotation.y = sign.rotationY;
    mesh.name = `sign:${sign.id}`;
    mesh.receiveShadow = false;
    scene.add(mesh);
  }

  const atmosphere: Atmosphere = createAtmosphere(renderer, scene, map);
  // Riktiga CC0-utomhusprops (palmer, containrar, barriärer, lådor, tunnor)
  // laddas asynkront och läggs till scenen när de anlänt; kollisionen orörd.
  const props = createAssetProps(map, scene);
  // Egna Blender-byggda hamnprops (barriär, låda, kabeltrumma, skrothög) –
  // fyra lätta GLB:er, asynkront laddade och instansierade per material.
  const authored = createHarborAuthoredProps(map, scene);
  // Levande värld: flaggor, vimplar, rök, gnistor, fåglar, blinkljus, glimmer
  // och kontaktskuggor. Tidsstyrt och helt fristående från simuleringen.
  const life = createWorldLife(scene, map);

  return {
    scene,
    update(time: number): void {
      atmosphere.update(time);
      life.update(time);
    },
    refreshEnvironment(r: THREE.WebGLRenderer): void {
      atmosphere.refreshEnvironment(r);
    },
    forgetEnvironment(): void {
      atmosphere.forgetEnvironment();
    },
    dispose(): void {
      props.dispose();
      authored.dispose();
      life.dispose();
      atmosphere.dispose();
      for (const geo of mergedGeometries) geo.dispose();
      mergedGeometries.length = 0;
      floorGeo?.dispose();
      for (const geo of signGeometries) geo.dispose();
      signGeometries.length = 0;
      lib.dispose();
      scene.clear();
    },
  };
}
