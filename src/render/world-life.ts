import * as THREE from 'three';
import type { MapDefinition } from '../data/types';
import { createHarborContactShadows } from './harbor-authored-shadows';
import { createHarborHeroProps } from './harbor-hero-props';
import { createOvercastBackdrop } from './overcast-backdrop';
import { createOvercastLamps } from './overcast-lamps';
import { createOvercastProps } from './overcast-props';
import { createOvercastRain } from './overcast-rain';
import { createNordicTrees } from './overcast-trees';
import { createOvercastWater } from './overcast-water';
import { mulberry } from './paint-kit';
import { createWorldBunting } from './world-bunting';
import { createWorldFlags } from './world-flags';
import { createWorldGlints } from './world-glints';
import { createWorldSmoke } from './world-smoke';
import { createWorldSparks } from './world-sparks';

/**
 * Levande värld i Hamnfront 01: fågelflockar över hamnen, mjuka kontaktskuggor
 * under fordon och möbler, vajande textilier, rök, glöd, aska och glimtande
 * fönster. Sedan overcast-passet även natrium-/amberbelysning, hamndekor,
 * regndis, krusat hav/fontändamm och nordiska träd. Helt fristående från
 * simuleringen – allt drivs av update(time).
 */

export interface WorldLife {
  update(time: number): void;
  dispose(): void;
}

function noopLife(): WorldLife {
  return { update(): void { /* inget levande lager på denna karta */ }, dispose(): void { /* inget att städa */ } };
}

interface Bird {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  h: number;
  speed: number;
  phase: number;
  bank: number;
  scale: number;
  flap: number;
  flapPhase: number;
}

function birdGeometry(): THREE.BufferGeometry {
  // Enkel svala sedd underifrån: två svepta vingar och en liten kropp.
  const v = [
    0, 0, 0.1, -0.86, 0.2, -0.22, 0, 0, -0.2,
    0, 0, 0.1, 0.86, 0.2, -0.22, 0, 0, -0.2,
    0, 0, 0.3, -0.07, 0, 0.04, 0.07, 0, 0.04,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createWorldLife(scene: THREE.Scene, map: MapDefinition): WorldLife {
  if (map.id !== 'harbor-01') return noopLife();
  const group = new THREE.Group();
  group.name = 'world-life';
  scene.add(group);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Underlager: textilier, rök, glöd, aska, blinkljus och glimmer ---------
  const flags = createWorldFlags(scene);
  const bunting = createWorldBunting(scene);
  const smoke = createWorldSmoke(scene, map.theme);
  const sparks = createWorldSparks(scene);
  const glints = createWorldGlints(scene);
  // --- Mulen nordisk hamn: varm natriumkontrast, regn, hamndekor och vatten --
  const overcastLamps = createOvercastLamps(scene, map);
  const overcastRain = createOvercastRain(scene);
  const overcastProps = createOvercastProps(scene, map);
  const overcastWater = createOvercastWater(scene, map);
  const overcastTrees = createNordicTrees(scene, map);
  const overcastBackdrop = createOvercastBackdrop(scene, map);
  const harborHero = createHarborHeroProps(scene, map);

  // --- Kontaktskuggor: kärna + mjuk penumbra/patina, två instansierade lager --
  // (befintliga fordon/möbler + nya Blenderprops + patina kring kompassrosen).
  const shadows = createHarborContactShadows();
  group.add(shadows.group);

  // --- Fåglar: instansierade svalor som kretsar över hamnen -------------------
  const BIRDS = 16;
  const birdMat = track(new THREE.MeshBasicMaterial({ color: 0x343a43, side: THREE.DoubleSide, fog: true, toneMapped: true }));
  const birds = new THREE.InstancedMesh(track(birdGeometry()), birdMat, BIRDS);
  birds.name = 'birds';
  birds.frustumCulled = false;
  birds.castShadow = false;
  const flock: Bird[] = [];
  {
    const rnd = mulberry(808);
    for (let i = 0; i < BIRDS; i++) {
      const near = i < 10;
      const rx = near ? 26 + rnd() * 12 : 34 + rnd() * 13;
      const rz = rx * (0.65 + rnd() * 0.45);
      flock.push({
        cx: (rnd() - 0.5) * 12,
        cz: -10 + (rnd() - 0.5) * 14,
        rx,
        rz,
        h: near ? 21 + rnd() * 9 : 28 + rnd() * 10,
        speed: (0.055 + rnd() * 0.045) * (rnd() < 0.5 ? 1 : -1),
        phase: rnd() * Math.PI * 2,
        bank: 0.2 + rnd() * 0.16,
        scale: near ? 0.7 + rnd() * 0.38 : 0.92 + rnd() * 0.45,
        flap: 4.2 + rnd() * 2.6,
        flapPhase: rnd() * Math.PI * 2,
      });
    }
  }
  group.add(birds);
  const birdDummy = new THREE.Object3D();
  const updateBirds = (time: number): void => {
    for (let i = 0; i < BIRDS; i++) {
      const b = flock[i]!;
      const a = b.phase + time * b.speed;
      const x = b.cx + Math.cos(a) * b.rx + Math.sin(a * 2.3 + b.phase) * 2.2;
      const z = b.cz + Math.sin(a) * b.rz + Math.cos(a * 1.7 + b.phase) * 1.8;
      const y = b.h + Math.sin(a * 2.0 + b.phase) * 1.1;
      const dx = -Math.sin(a) * b.rx * Math.sign(b.speed);
      const dz = Math.cos(a) * b.rz * Math.sign(b.speed);
      const yaw = Math.atan2(dx, dz);
      const flap = 0.52 + 0.72 * Math.abs(Math.sin(time * b.flap + b.flapPhase));
      birdDummy.position.set(x, y, z);
      birdDummy.rotation.set(-0.14, yaw, b.bank * Math.sign(b.speed), 'YXZ');
      birdDummy.scale.set(b.scale, b.scale * flap, b.scale);
      birdDummy.updateMatrix();
      birds.setMatrixAt(i, birdDummy.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;
  };
  updateBirds(0);

  let lastBirdTime = -1;
  const update = (time: number): void => {
    flags.update(time);
    bunting.update(time);
    smoke.update(time);
    sparks.update(time);
    glints.update(time);
    overcastLamps.update(time);
    overcastRain.update(time);
    overcastProps.update(time);
    overcastWater.update(time);
    overcastTrees.update(time);
    overcastBackdrop.update(time);
    harborHero.update(time);
    if (Math.abs(time - lastBirdTime) >= 1 / 60) {
      lastBirdTime = time;
      updateBirds(time);
    }
  };
  update(0);

  return {
    update,
    dispose(): void {
      flags.dispose();
      bunting.dispose();
      smoke.dispose();
      sparks.dispose();
      glints.dispose();
      overcastLamps.dispose();
      overcastRain.dispose();
      overcastProps.dispose();
      overcastWater.dispose();
      overcastTrees.dispose();
      overcastBackdrop.dispose();
      harborHero.dispose();
      group.removeFromParent();
      group.clear();
      shadows.dispose();
      birds.dispose();
      for (const item of disposables) item.dispose();
      disposables.length = 0;
    },
  };
}
