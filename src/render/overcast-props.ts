import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapDefinition } from '../data/types';
import {
  bollards,
  chainRails,
  conduitDrops,
  conduitRuns,
  dressingSigns,
  drums,
  electricalCabinets,
  hawserSpans,
  lifebuoys,
  overWallHawsers,
  palletStacks,
  ropeCoils,
} from '../data/maps/harbor-01/overcast-dressing-anchors';
import { buildBollards, buildCabinets, buildConduits, buildHawsers, createPropBatch, type PropBatch, type PropBatchKey } from './overcast-props-fixtures';
import { buildChainRails, buildDrums, buildLifebuoys, buildPalletStacks } from './overcast-props-quay';
import { paintSignAtlas, signAtlasCell } from './overcast-props-signs';
import { paintCabinetFace, paintLifebuoy, paintRope, paintWetWood } from './overcast-props-textures';

/**
 * Mulen nordisk hamndekor: gjutjärnspollare, tampar, elskåp, konduktörer,
 * varningsplåtar, lastpallar, tunnor, livbojar och kättingräcken. Allt byggs
 * procedurellt i en batch per material och slås ihop till ett fåtal meshes.
 * Ren dekoration – kollision, spawns och waypoints är orörda. Determinism:
 * inga slumptal utanför mulberry; inga externa assets eller base64.
 */

export interface OvercastProps {
  readonly group: THREE.Group;
  /** Antal ritade meshes (draw calls) för hela dekoren. */
  readonly drawCalls: number;
  update(time: number): void;
  dispose(): void;
}

function standard(aniso: number): (params: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial {
  return (params) => {
    const mat = new THREE.MeshStandardMaterial(params);
    for (const tex of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap]) {
      if (tex) tex.anisotropy = aniso;
    }
    return mat;
  };
}

export function createOvercastProps(scene: THREE.Scene, map: MapDefinition): OvercastProps {
  const group = new THREE.Group();
  group.name = 'overcast-props';
  if (map.id !== 'harbor-01') {
    return { group, drawCalls: 0, update(): void { /* inget dekorlager på denna karta */ }, dispose(): void { group.clear(); } };
  }

  const batch: PropBatch = createPropBatch();
  buildBollards(batch, bollards);
  buildHawsers(batch, hawserSpans, overWallHawsers, ropeCoils);
  buildCabinets(batch, electricalCabinets);
  buildConduits(batch, conduitRuns, conduitDrops);
  buildPalletStacks(batch, palletStacks);
  buildDrums(batch, drums);
  buildLifebuoys(batch, lifebuoys);
  buildChainRails(batch, chainRails);

  // --- Texturer (canvas, deterministiska) ------------------------------------
  const textures: THREE.Texture[] = [];
  const geoTextures: Record<'rope' | 'wood' | 'buoy', THREE.Texture> = {
    rope: new THREE.CanvasTexture(paintRope()),
    wood: new THREE.CanvasTexture(paintWetWood()),
    buoy: new THREE.CanvasTexture(paintLifebuoy()),
  };
  for (const key of ['rope', 'wood', 'buoy'] as const) {
    const tex = geoTextures[key];
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    textures.push(tex);
  }
  const atlas = new THREE.CanvasTexture(paintSignAtlas(dressingSigns));
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  textures.push(atlas);
  const cabinetTex = new THREE.CanvasTexture(paintCabinetFace());
  cabinetTex.colorSpace = THREE.SRGBColorSpace;
  cabinetTex.anisotropy = 4;
  textures.push(cabinetTex);

  // --- Delade material -------------------------------------------------------
  const std = standard(4);
  const materials: Record<PropBatchKey, THREE.Material> = {
    iron: std({ name: 'overcast-iron', color: 0x2a3135, roughness: 0.54, metalness: 0.62, envMapIntensity: 0.82 }),
    rust: std({ name: 'overcast-rust', color: 0x6d4631, roughness: 0.88, metalness: 0.16, envMapIntensity: 0.5 }),
    steel: std({ name: 'overcast-steel', color: 0x5b666c, roughness: 0.45, metalness: 0.58, envMapIntensity: 0.9 }),
    copper: std({ name: 'overcast-copper', color: 0x7b5b3d, roughness: 0.42, metalness: 0.82, envMapIntensity: 0.95 }),
    wood: std({ name: 'overcast-wet-wood', color: 0xffffff, map: geoTextures.wood, roughness: 0.7, metalness: 0.02, envMapIntensity: 0.45 }),
    tarp: std({ name: 'overcast-tarp', color: 0x35473f, roughness: 0.46, metalness: 0.06, envMapIntensity: 0.56 }),
    blue: std({ name: 'overcast-drum-blue', color: 0x35506a, roughness: 0.45, metalness: 0.52, envMapIntensity: 0.86 }),
    rope: std({ name: 'overcast-rope', color: 0xffffff, map: geoTextures.rope, roughness: 0.9, metalness: 0.02, envMapIntensity: 0.3 }),
    buoy: std({ name: 'overcast-lifebuoy', color: 0xffffff, map: geoTextures.buoy, roughness: 0.68, metalness: 0.05, envMapIntensity: 0.4 }),
    led: new THREE.MeshBasicMaterial({ name: 'overcast-led', color: 0xff5a3c, toneMapped: true, fog: true }),
  };
  const owned: { dispose(): void }[] = [...textures, ...Object.values(materials)];
  const cabinetMat = std({ name: 'overcast-cabinet-face', color: 0xffffff, map: cabinetTex, roughness: 0.55, metalness: 0.34, envMapIntensity: 0.65 });
  const signMat = new THREE.MeshBasicMaterial({ name: 'overcast-warning-signs', color: 0xffffff, map: atlas, toneMapped: true, fog: true, side: THREE.DoubleSide });
  owned.push(cabinetMat, signMat);

  // --- Slå ihop batchen per material och rita ---------------------------------
  const meshes: THREE.Mesh[] = [];
  let drawCalls = 0;
  const addMesh = (geo: THREE.BufferGeometry, material: THREE.Material, name: string, cast: boolean, receive: boolean): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    group.add(mesh);
    meshes.push(mesh);
    drawCalls += 1;
    return mesh;
  };
  for (const [key, list] of batch) {
    const merged = mergeGeometries(list, false);
    for (const geo of list) geo.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    addMesh(merged, materials[key], `overcast-props:${key}`, key !== 'led', key !== 'led');
  }
  batch.clear();

  // --- Elskåpens luckor (texturerade plan) ------------------------------------
  const faceGeos: THREE.BufferGeometry[] = [];
  for (const cab of electricalCabinets) {
    const face = new THREE.PlaneGeometry(cab.width - 0.045, cab.height - 0.045);
    const local = new THREE.Matrix4().makeTranslation(0, 0, cab.depth / 2 + 0.009);
    const root = new THREE.Matrix4().makeRotationY(cab.rotationY).setPosition(cab.x, cab.y, cab.z);
    face.applyMatrix4(root.multiply(local));
    faceGeos.push(face);
  }
  const faces = mergeGeometries(faceGeos, false);
  for (const geo of faceGeos) geo.dispose();
  if (faces) {
    faces.computeBoundingSphere();
    addMesh(faces, cabinetMat, 'overcast-props:cabinet-faces', false, false);
  }

  // --- Varningsplåtar ur atlasen (en enda draw call) --------------------------
  const plateGeos: THREE.BufferGeometry[] = [];
  dressingSigns.forEach((sign, i) => {
    const geo = new THREE.PlaneGeometry(sign.width, sign.height);
    const cell = signAtlasCell(i);
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) {
      uv.setXY(k, cell.u0 + uv.getX(k) * (cell.u1 - cell.u0), cell.v0 + uv.getY(k) * (cell.v1 - cell.v0));
    }
    uv.needsUpdate = true;
    geo.applyMatrix4(new THREE.Matrix4().makeRotationY(sign.rotationY).setPosition(sign.position[0], sign.position[1], sign.position[2]));
    plateGeos.push(geo);
  });
  const plates = mergeGeometries(plateGeos, false);
  for (const geo of plateGeos) geo.dispose();
  if (plates) {
    plates.computeBoundingSphere();
    const signMesh = addMesh(plates, signMat, 'overcast-props:warning-signs', false, false);
    signMesh.renderOrder = 1;
  }

  const ledMat = materials.led as THREE.MeshBasicMaterial;
  const update = (time: number): void => {
    // Elskåpens drift-LED andas svagt (0.55 Hz) – ingen ny ljuskälla.
    const k = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(time * 1.7 + 0.6));
    ledMat.color.setRGB(k, 0.3 * k, 0.2 * k);
  };
  update(0);

  scene.add(group);
  return {
    group,
    get drawCalls(): number {
      return drawCalls;
    },
    update,
    dispose(): void {
      group.removeFromParent();
      group.clear();
      for (const mesh of meshes) mesh.geometry.dispose();
      meshes.length = 0;
      for (const item of owned) item.dispose();
      owned.length = 0;
      drawCalls = 0;
    },
  };
}
