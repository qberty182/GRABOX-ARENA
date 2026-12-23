import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flagAnchors } from '../data/maps/harbor-01/fx-anchors';
import { flagTexture } from './world-flag-paint';

/**
 * Flaggstänger och vajande flaggor (Sverige, GRÅBOX, hamnens egen flagga).
 * Stängerna slås ihop till två meshar; varje flagga är en liten PlaneGeometry
 * vars hörn vajar i update(time). Ägs av world-life.
 */

export interface WorldFlags {
  update(time: number): void;
  dispose(): void;
}

export function createWorldFlags(scene: THREE.Scene): WorldFlags {
  const group = new THREE.Group();
  group.name = 'world-flags';
  scene.add(group);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Stänger (ihopmergeade per material) -----------------------------------
  const ironParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  for (const f of flagAnchors) {
    const [x, baseY, z] = f.position;
    const pole = new THREE.CylinderGeometry(0.045, 0.07, f.height, 7);
    pole.translate(x, baseY + f.height / 2, z);
    ironParts.push(pole);
    const knob = new THREE.SphereGeometry(0.085, 8, 6);
    knob.translate(x, baseY + f.height + 0.06, z);
    goldParts.push(knob);
    const ring = new THREE.CylinderGeometry(0.09, 0.09, 0.1, 8);
    ring.translate(x, baseY + f.height - f.flagHeight - 0.12, z);
    goldParts.push(ring);
    if (baseY < 0.05) {
      const foot = new THREE.CylinderGeometry(0.16, 0.22, 0.34, 10);
      foot.translate(x, 0.17, z);
      ironParts.push(foot);
      const collar = new THREE.CylinderGeometry(0.11, 0.16, 0.12, 8);
      collar.translate(x, 0.4, z);
      goldParts.push(collar);
    }
  }
  const ironMat = track(new THREE.MeshStandardMaterial({ color: 0x2e363c, roughness: 0.48, metalness: 0.62, envMapIntensity: 1.0 }));
  const goldMat = track(new THREE.MeshStandardMaterial({ color: 0xc9984c, roughness: 0.34, metalness: 0.82, envMapIntensity: 1.25 }));
  const ironMerged = mergeGeometries(ironParts, false);
  const goldMerged = mergeGeometries(goldParts, false);
  for (const g of ironParts) g.dispose();
  for (const g of goldParts) g.dispose();
  if (ironMerged) {
    track(ironMerged);
    const mesh = new THREE.Mesh(ironMerged, ironMat);
    mesh.castShadow = true;
    mesh.name = 'flag-poles';
    group.add(mesh);
  }
  if (goldMerged) {
    track(goldMerged);
    const mesh = new THREE.Mesh(goldMerged, goldMat);
    mesh.castShadow = true;
    mesh.name = 'flag-pole-tops';
    group.add(mesh);
  }

  // --- Flaggor ----------------------------------------------------------------
  const textures = new Map<string, THREE.CanvasTexture>();
  interface Flag {
    geo: THREE.BufferGeometry;
    base: Float32Array;
    width: number;
    phase: number;
  }
  const flags: Flag[] = [];
  for (const f of flagAnchors) {
    let tex = textures.get(f.kind);
    if (!tex) {
      tex = track(flagTexture(f.kind));
      textures.set(f.kind, tex);
    }
    const geo = track(new THREE.PlaneGeometry(f.width, f.flagHeight, 15, 8));
    geo.translate(f.width / 2 + 0.03, 0, 0);
    const base = (geo.attributes.position as THREE.BufferAttribute).array.slice() as Float32Array;
    const mat = track(new THREE.MeshStandardMaterial({
      map: tex,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0.0,
      alphaTest: f.kind === 'gox' ? 0.45 : 0,
      transparent: false,
      envMapIntensity: 0.4,
      color: new THREE.Color(0.96, 0.94, 0.9),
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(f.position[0], f.position[1] + f.height - f.flagHeight / 2 - 0.16, f.position[2]);
    mesh.rotation.y = f.yaw;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.name = `flag:${f.kind}`;
    group.add(mesh);
    flags.push({ geo, base, width: f.width, phase: (f.position[0] * 0.37 + f.position[2] * 0.19) % 6.28 });
  }

  const update = (time: number): void => {
    for (const f of flags) {
      const pos = f.geo.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const x = f.base[i]!;
        const y = f.base[i + 1]!;
        const k = Math.max(0, x / f.width);
        const wave = Math.sin(x * 3.2 - time * 4.4 + y * 1.5 + f.phase) * 0.15
          + Math.sin(x * 1.7 - time * 2.9 + f.phase * 1.7) * 0.08;
        arr[i + 2] = (wave * Math.pow(k, 1.05)) - k * k * 0.14;
        arr[i] = x - 0.02 * k * k;
        arr[i + 1] = y + Math.sin(x * 2.3 - time * 3.6 + f.phase) * 0.035 * k;
      }
      pos.needsUpdate = true;
      f.geo.computeVertexNormals();
    }
  };
  update(0);

  return {
    update,
    dispose(): void {
      group.removeFromParent();
      group.clear();
      for (const item of disposables) item.dispose();
      disposables.length = 0;
    },
  };
}
