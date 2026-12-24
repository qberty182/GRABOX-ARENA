import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapDefinition } from '../data/types';
import { LOOKS, Parts, populateBackdrop } from './overcast-backdrop-structures';

/**
 * Fjärran hamnsilhuetter för det mulna nordiska temat: tre extra portalkranar,
 * tre lagerhus (sågtak, sadeltak, östligt magasin), en lastbåt, silor och
 * skorstenar. Allt ligger utanför |x| > 55 eller |z| > 55, är lågpoly och
 * mörkt nedtonat så att FogExp2 låter det smälta in i dimman. Inga skuggor,
 * inga ljus, inga kollisioner – bara kuliss.
 */

export interface OvercastBackdrop {
  readonly group: THREE.Group;
  readonly drawCalls: number;
  update(time: number): void;
  dispose(): void;
}

export function createOvercastBackdrop(scene: THREE.Scene, map: MapDefinition): OvercastBackdrop {
  const group = new THREE.Group();
  group.name = 'overcast-backdrop';
  if (map.id !== 'harbor-01') {
    return { group, drawCalls: 0, update(): void { /* ingen kuliss på denna karta */ }, dispose(): void { group.clear(); } };
  }
  const P = new Parts();
  populateBackdrop(P);

  const owned: { dispose(): void }[] = [];
  const materials = new Map<string, THREE.Material>();
  for (const [key, look] of Object.entries(LOOKS)) {
    const mat = new THREE.MeshStandardMaterial({ name: `overcast-backdrop:${key}`, ...look });
    materials.set(key, mat);
    owned.push(mat);
  }
  const windowMat = new THREE.MeshBasicMaterial({ name: 'overcast-backdrop:windows', vertexColors: true, color: 0xffffff, toneMapped: true, fog: true });
  const beaconMat = new THREE.MeshBasicMaterial({ name: 'overcast-backdrop:beacons', color: 0xff4a2c, toneMapped: true, fog: true });
  materials.set('window', windowMat);
  materials.set('beacon', beaconMat);
  owned.push(windowMat, beaconMat);

  let drawCalls = 0;
  for (const [key, list] of P.lists) {
    const merged = mergeGeometries(list, false);
    for (const geo of list) geo.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, materials.get(key));
    mesh.name = `overcast-backdrop:${key}`;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = true;
    group.add(mesh);
    owned.push(merged);
    drawCalls += 1;
  }
  P.lists.clear();
  group.name = 'overcast-backdrop';
  scene.add(group);
  return {
    group,
    get drawCalls(): number {
      return drawCalls;
    },
    update(time: number): void {
      // Långsam, dubbel andning på kranarnas och fartygets röda lanternor.
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(time * 1.05), 5.0);
      const k = 0.3 + 0.7 * pulse;
      beaconMat.color.setRGB(k, 0.26 * k, 0.15 * k);
    },
    dispose(): void {
      group.removeFromParent();
      group.clear();
      for (const item of owned) item.dispose();
      owned.length = 0;
      materials.clear();
      drawCalls = 0;
    },
  };
}
