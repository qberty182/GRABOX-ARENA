import * as THREE from 'three';
import { HARBOR_AUTHORED_LAYOUT, HARBOR_AUTHORED_SPECS } from './harbor-authored-layout';
import { ctx2d, makeCanvas, tileFbm } from './paint-kit';

/**
 * Mjuka kontaktskuggor för Hamnfront 01: ett tätt, mörkt kärnlager under
 * fordon, möbler och de nya Blender-propsen, plus ett bredare och mycket
 * ljusare penumbra-/patinalager som binder ihop kompassrosen med marken.
 *
 * Skuggorna är organiska alpha-blobbar (brusförskjuten radial falloff, inga
 * hårda cirklar) och ritas med två `InstancedMesh` – alltså två draw calls
 * oavsett antal blobs. Solen står i sydväst, så kärnorna förskjuts lätt mot
 * nordost. Inga ljus eller skuggkartor tillkommer.
 */

export interface HarborContactShadows {
  group: THREE.Group;
  /** Antal kärnskuggor respektive mjuka penumbrablobbar. */
  coreCount: number;
  softCount: number;
  dispose(): void;
}

type Blob = readonly [x: number, z: number, w: number, d: number, yaw?: number];

/** [x, z, bredd, djup] för fordon, kiosker, planteringar, bänkar m.m. */
const OBJECT_BLOBS: readonly Blob[] = [
  // Fordon
  [-15.6, 44.75, 5.2, 2.5], [8.6, 44.75, 5.2, 2.5], [21.4, 44.75, 5.2, 2.5],
  [45.8, -6.4, 2.4, 5.2], [40.35, 1.2, 2.4, 5.2], [39.55, 31.0, 2.4, 5.2],
  [-45.85, 5.4, 2.4, 5.2], [-26.4, -42.6, 2.4, 5.2],
  [14.2, 44.7, 5.8, 2.8], [-18.0, 1.8, 2.8, 6.0],
  // Kiosker, sandlådor, dumpstrar, eldtunna
  [-17.8, 33.3, 3.9, 3.0], [12.6, -42.0, 3.9, 3.0],
  [-16.6, 25.8, 4.2, 3.2], [12.6, 25.0, 4.2, 3.2],
  [-18.25, -25.6, 1.7, 2.7], [-41.7, -40.8, 2.7, 1.8], [-24.0, 41.5, 2.7, 1.8],
  [-40.4, -43.9, 1.4, 1.4],
  // Trädplanteringar och buskar
  [-11.5, 42.2, 3.5, 1.6], [11.6, 42.2, 3.5, 1.6], [18.8, 36.5, 3.5, 1.6], [-35.8, 37.95, 3.5, 1.6],
  [-19.5, -41.2, 3.5, 1.6], [19.5, -41.2, 3.5, 1.6],
  [47.0, 18.5, 2.0, 2.0], [47.0, -14.6, 2.0, 2.0], [-47.0, 12.0, 2.0, 2.0], [-47.0, 28.9, 2.0, 2.0], [-31.5, -41.6, 2.0, 2.0],
  // Bänkar och uteserveringar
  [-13.4, 35.6, 2.5, 1.2], [13.4, 35.5, 2.5, 1.2], [-15.0, -43.6, 2.5, 1.2], [15.6, -43.6, 2.5, 1.2],
  [47.08, 10.2, 1.3, 2.5], [-47.08, 23.6, 1.3, 2.5], [-12.9, 25.8, 1.3, 2.5], [-36.6, -40.2, 2.5, 1.3],
  [-14.6, 30.3, 2.0, 2.0], [-12.9, 32.4, 2.0, 2.0], [17.0, 27.8, 2.0, 2.0], [18.3, 29.6, 2.0, 2.0],
  // Palmer (CC0-asset)
  [-21.8, 12.2, 2.4, 2.4], [21.6, 12.0, 2.4, 2.4], [-31.0, 46.0, 2.4, 2.4], [12.5, 46.0, 2.4, 2.4],
  [-14.0, -46.0, 2.4, 2.4], [40.0, -46.0, 2.4, 2.4], [-46.0, 26.0, 2.4, 2.4], [46.0, -33.0, 2.4, 2.4],
];

/** Solen i sydväst → skuggan sträcker sig mot nordost (+X, −Z). */
const SUN_SHIFT_X = 0.2;
const SUN_SHIFT_Z = -0.11;

interface ShadowSpec {
  core: Blob[];
  soft: Blob[];
}

function propShadows(): ShadowSpec {
  const core: Blob[] = [];
  const soft: Blob[] = [];
  for (const p of HARBOR_AUTHORED_LAYOUT) {
    if ((p.y ?? 0) > 0.05) continue; // staplade lådor vilar på sin baslåda
    const spec = HARBOR_AUTHORED_SPECS[p.kind];
    const s = p.scale ?? 1;
    const [sw, sd] = spec.shadow;
    core.push([p.x + SUN_SHIFT_X * s, p.z + SUN_SHIFT_Z * s, sw * s * 1.08, sd * s * 1.08, p.yaw + 0.08]);
    // Bred, mycket svag penumbra som smälter in i marken runt klungan.
    soft.push([p.x + SUN_SHIFT_X * 1.7 * s, p.z + SUN_SHIFT_Z * 1.7 * s, sw * s * 1.62, sd * s * 1.55, p.yaw + 0.2]);
  }
  return { core, soft };
}

/** Mjuk, mycket låg patina kring kompassrosen (bryter upp den släta ytan). */
const COMPASS_SOFT: readonly Blob[] = [
  [-0.9, 33.3, 5.8, 3.5, 0.35], [1.2, 31.5, 5.2, 3.2, -0.3],
  [-2.7, 31.0, 3.4, 2.6, 0.6], [2.9, 33.6, 3.9, 2.8, -0.5],
  [0.0, 35.5, 4.4, 2.2, 0.1], [0.1, 29.6, 3.5, 2.0, 0.2],
];

/** Organisk alpha-blob: brusförskjuten falloff, aldrig en hård cirkel. */
function paintBlobTexture(seed: number, power: number): HTMLCanvasElement {
  const S = 128;
  const canvas = makeCanvas(S, S);
  const ctx = ctx2d(canvas);
  const img = ctx.createImageData(S, S);
  const data = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S;
      const v = (y + 0.5) / S;
      const nx = u * 2 - 1;
      const ny = v * 2 - 1;
      const r = Math.sqrt(nx * nx + ny * ny);
      // Lågfrekvent brus gör kanten ojämn (som mjuk mossa/grus, inte en cirkel).
      const warp = (tileFbm(u * 0.9 + 0.11, v * 0.9 + 0.27, 3, 3, seed) - 0.5) * 0.42
        + (tileFbm(u * 2.4, v * 2.4, 5, 2, seed + 17) - 0.5) * 0.16;
      const edge = r + warp * Math.min(1, r * 2.2);
      const body = Math.max(0, 1 - Math.max(0, edge));
      let a = Math.pow(body, power) * 0.86;
      a *= 0.76 + 0.24 * tileFbm(u * 3.1, v * 3.1, 6, 2, seed + 41);
      a = Math.min(1, a);
      const i = (y * S + x) * 4;
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      data[i + 3] = a < 0.004 ? 0 : Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function instancedBlobs(blobs: readonly Blob[], material: THREE.Material, geometry: THREE.BufferGeometry, name: string, y: number, order: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, blobs.length);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  const dummy = new THREE.Object3D();
  blobs.forEach(([x, z, w, d, yaw], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(-Math.PI / 2, yaw ?? 0, 0, 'YXZ');
    dummy.scale.set(w, d, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

export function createHarborContactShadows(): HarborContactShadows {
  const group = new THREE.Group();
  group.name = 'contact-shadows';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const geo = new THREE.PlaneGeometry(1, 1);
  geometries.push(geo);

  const paint = (seed: number, power: number): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(paintBlobTexture(seed, power));
    textures.push(tex);
    return tex;
  };

  const coreMat = new THREE.MeshBasicMaterial({
    map: paint(19, 2.1),
    color: 0x15100c,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    toneMapped: false,
  });
  const softMat = new THREE.MeshBasicMaterial({
    map: paint(57, 1.35),
    color: 0x1d1711,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    toneMapped: false,
  });
  materials.push(coreMat, softMat);

  // Kärnskuggor: befintliga objekt + nya props. Ett draw call.
  const props = propShadows();
  const coreBlobs: Blob[] = [...OBJECT_BLOBS, ...props.core];
  const core = instancedBlobs(coreBlobs, coreMat, geo, 'contact-shadows:core', 0.106, 2);

  // Penumbra/patina: kompassrosen + en mjuk aura under varje propklunga. Ett draw call.
  const softBlobs: Blob[] = [...COMPASS_SOFT, ...props.soft];
  const soft = instancedBlobs(softBlobs, softMat, geo, 'contact-shadows:soft', 0.102, 1);

  group.add(soft, core);

  return {
    group,
    coreCount: coreBlobs.length,
    softCount: softBlobs.length,
    dispose(): void {
      group.removeFromParent();
      group.clear();
      core.dispose();
      soft.dispose();
      for (const item of [...geometries, ...materials, ...textures]) item.dispose();
      geometries.length = 0;
      materials.length = 0;
      textures.length = 0;
    },
  };
}
