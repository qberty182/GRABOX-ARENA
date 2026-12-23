import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buntingAnchors, cableAnchors, type Vec3 } from '../data/maps/harbor-01/fx-anchors';

/**
 * Vimplar på slaka linor över torget, kajen och hotellfasaden samt hängande
 * kablar mellan taken. Vimplarna är en enda InstancedMesh (144 trianglar) som
 * svajar i update(time); linor och kablar är ihopmergeade tuber.
 */

export interface WorldBunting {
  update(time: number): void;
  dispose(): void;
}

function sagPoint(from: Vec3, to: Vec3, sag: number, t: number): THREE.Vector3 {
  return new THREE.Vector3(
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t),
    from[2] + (to[2] - from[2]) * t,
  );
}

export function createWorldBunting(scene: THREE.Scene): WorldBunting {
  const group = new THREE.Group();
  group.name = 'world-bunting';
  scene.add(group);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Vimplar: instansierade trianglar längs lite slak lina ------------------
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.13, 0, 0, 0.13, 0, 0, 0, -0.36, 0], 3));
  tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
  tri.setIndex([0, 1, 2]);
  track(tri);
  const buntTotal = buntingAnchors.reduce((s, b) => s + b.count, 0);
  const buntMat = track(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    roughness: 0.9,
    metalness: 0.0,
    vertexColors: false,
    envMapIntensity: 0.35,
  }));
  const bunting = new THREE.InstancedMesh(tri, buntMat, buntTotal);
  bunting.name = 'bunting';
  bunting.castShadow = false;
  bunting.receiveShadow = false;
  bunting.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  interface Pennant {
    anchor: (typeof buntingAnchors)[number];
    t: number;
    phase: number;
  }
  const pennants: Pennant[] = [];
  let pi = 0;
  for (const b of buntingAnchors) {
    for (let i = 0; i < b.count; i++) {
      const t = (i + 0.5) / b.count;
      pennants.push({ anchor: b, t, phase: i * 1.31 + b.count * 0.37 });
      const c = b.colors[i % b.colors.length]!;
      bunting.setColorAt(pi++, color.setHex(c).multiplyScalar(0.92));
    }
  }
  if (bunting.instanceColor) bunting.instanceColor.needsUpdate = true;
  group.add(bunting);

  // --- Linor och kablar (ihopmergeade tuber) ----------------------------------
  const ropeParts: THREE.BufferGeometry[] = [];
  const cableParts: THREE.BufferGeometry[] = [];
  for (const b of buntingAnchors) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) pts.push(sagPoint(b.from, b.to, b.sag, i / 18));
    ropeParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.013, 4, false));
  }
  for (const c of cableAnchors) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) pts.push(sagPoint(c.from, c.to, c.sag, i / 16));
    cableParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 26, 0.021, 4, false));
  }
  const ropeMat = track(new THREE.MeshStandardMaterial({ color: 0x3b3028, roughness: 0.88, metalness: 0.02 }));
  const cableMat = track(new THREE.MeshStandardMaterial({ color: 0x14181b, roughness: 0.62, metalness: 0.32 }));
  const ropeMerged = mergeGeometries(ropeParts, false);
  const cableMerged = mergeGeometries(cableParts, false);
  for (const g of ropeParts) g.dispose();
  for (const g of cableParts) g.dispose();
  if (ropeMerged) {
    track(ropeMerged);
    const mesh = new THREE.Mesh(ropeMerged, ropeMat);
    mesh.name = 'bunting-ropes';
    group.add(mesh);
  }
  if (cableMerged) {
    track(cableMerged);
    const mesh = new THREE.Mesh(cableMerged, cableMat);
    mesh.name = 'overhead-cables';
    mesh.castShadow = false;
    group.add(mesh);
  }

  const update = (time: number): void => {
    let idx = 0;
    for (const b of buntingAnchors) {
      for (let i = 0; i < b.count; i++) {
        const p = pennants[idx]!;
        const pt = sagPoint(b.from, b.to, b.sag, p.t);
        const sway = Math.sin(time * 1.9 + p.phase) * 0.16;
        dummy.position.set(pt.x + Math.sin(time * 0.8 + p.phase) * 0.03, pt.y - 0.012, pt.z + Math.cos(time * 0.9 + p.phase * 0.7) * 0.03);
        dummy.rotation.set(sway, Math.sin(time * 1.4 + p.phase * 1.2) * 0.28, Math.sin(time * 2.4 + p.phase) * 0.24);
        const sc = 0.95 + 0.12 * Math.sin(p.phase * 3.1);
        dummy.scale.set(sc, sc, 1);
        dummy.updateMatrix();
        bunting.setMatrixAt(idx++, dummy.matrix);
      }
    }
    bunting.instanceMatrix.needsUpdate = true;
  };
  update(0);

  return {
    update,
    dispose(): void {
      group.removeFromParent();
      group.clear();
      bunting.dispose();
      for (const item of disposables) item.dispose();
      disposables.length = 0;
    },
  };
}
