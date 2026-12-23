import * as THREE from 'three';
import { emberAnchors, warningAnchors } from '../data/maps/harbor-01/fx-anchors';
import { paintDust, paintGlow } from './details';
import { mulberry } from './paint-kit';

/**
 * Glödande gnistor från utbrända motorrum, eldtunnan och svetsbågen, ljusa
 * askflingor som driver över torget samt hårt blinkande varningsljus vid
 * vägspärrar och vrak. En Points-batch för gnistor, en för aska och en liten
 * uppsättning sprites för blinkljusen. Ägs av world-life.
 */

export interface WorldSparks {
  update(time: number): void;
  dispose(): void;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function createWorldSparks(scene: THREE.Scene): WorldSparks {
  const group = new THREE.Group();
  group.name = 'world-sparks';
  scene.add(group);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const glowTex = track(new THREE.CanvasTexture(paintGlow()));
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const dustTex = track(new THREE.CanvasTexture(paintDust()));
  dustTex.colorSpace = THREE.SRGBColorSpace;

  // --- Glöd/gnistor: additiva punkter med dynamiska färger -------------------
  interface Ember {
    x: number;
    y: number;
    z: number;
    spread: number;
    height: number;
    phase: number;
    speed: number;
    angle: number;
    swirl: number;
    hot: number;
  }
  const embers: Ember[] = [];
  for (const a of emberAnchors) {
    const rnd = mulberry(hash(`ember:${a.position.join(',')}`));
    for (let i = 0; i < a.count; i++) {
      embers.push({
        x: a.position[0] + (rnd() - 0.5) * 0.5,
        y: a.position[1],
        z: a.position[2] + (rnd() - 0.5) * 0.5,
        spread: a.spread * (0.4 + rnd() * 0.8),
        height: a.height * (0.55 + rnd() * 0.7),
        phase: rnd(),
        speed: 0.18 + rnd() * 0.22,
        angle: rnd() * Math.PI * 2,
        swirl: 2.0 + rnd() * 3.0,
        hot: a.hot * (0.6 + rnd() * 0.5),
      });
    }
  }
  const emberPos = new Float32Array(embers.length * 3);
  const emberCol = new Float32Array(embers.length * 3);
  const emberGeo = track(new THREE.BufferGeometry());
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3).setUsage(THREE.DynamicDrawUsage));
  emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCol, 3).setUsage(THREE.DynamicDrawUsage));
  const emberMat = track(new THREE.PointsMaterial({
    map: glowTex,
    color: 0xffffff,
    vertexColors: true,
    size: 0.085,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
    toneMapped: true,
  }));
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  emberPoints.renderOrder = 7;
  emberPoints.name = 'world-embers';
  group.add(emberPoints);

  // --- Aska och damm: långsamt drivande ljusa flingor -------------------------
  const ASH = 130;
  const ashBase = new Float32Array(ASH * 3);
  const ashPhase = new Float32Array(ASH);
  const ashPos = new Float32Array(ASH * 3);
  {
    const rnd = mulberry(5150);
    for (let i = 0; i < ASH; i++) {
      ashBase[i * 3] = rnd() * 80;
      ashBase[i * 3 + 1] = 0.3 + rnd() * 9.5;
      ashBase[i * 3 + 2] = rnd() * 80;
      ashPhase[i] = rnd() * Math.PI * 2;
    }
  }
  const ashGeo = track(new THREE.BufferGeometry());
  ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3).setUsage(THREE.DynamicDrawUsage));
  const ashMat = track(new THREE.PointsMaterial({
    map: dustTex,
    color: 0xffe8cf,
    size: 0.1,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.NormalBlending,
    fog: true,
    toneMapped: true,
  }));
  const ash = new THREE.Points(ashGeo, ashMat);
  ash.frustumCulled = false;
  ash.renderOrder = 5;
  ash.name = 'world-ash';
  group.add(ash);

  // --- Blinkande varningsljus -------------------------------------------------
  interface Blink {
    sprite: THREE.Sprite;
    base: number;
    rate: number;
    phase: number;
    material: THREE.SpriteMaterial;
  }
  const blinks: Blink[] = [];
  for (const w of warningAnchors) {
    const mat = track(new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(w.color).multiplyScalar(1.6),
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: true,
    }));
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(w.position[0], w.position[1], w.position[2]);
    sprite.scale.set(w.size, w.size, 1);
    sprite.renderOrder = 8;
    group.add(sprite);
    blinks.push({ sprite, base: w.size, rate: w.rate, phase: w.phase, material: mat });
  }

  let lastTime = -1;
  const update = (time: number): void => {
    if (Math.abs(time - lastTime) < 1 / 240) return;
    lastTime = time;
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i]!;
      const life = (time * e.speed + e.phase) % 1;
      const r = e.spread * (0.35 + 0.65 * life);
      const ang = e.angle + life * e.swirl;
      emberPos[i * 3] = e.x + Math.cos(ang) * r;
      emberPos[i * 3 + 1] = e.y + e.height * Math.pow(life, 1.15);
      emberPos[i * 3 + 2] = e.z + Math.sin(ang) * r;
      const fade = Math.pow(Math.sin(Math.PI * life), 0.7) * e.hot;
      emberCol[i * 3] = 1.0 * fade;
      emberCol[i * 3 + 1] = (0.42 + 0.22 * fade) * fade;
      emberCol[i * 3 + 2] = 0.12 * fade;
    }
    emberGeo.attributes.position!.needsUpdate = true;
    emberGeo.attributes.color!.needsUpdate = true;

    for (const b of blinks) {
      const pulse = Math.pow(Math.max(0, Math.sin(time * b.rate * 6.2831 + b.phase)), 5);
      b.material.opacity = 0.1 + 0.9 * pulse;
      const s = b.base * (0.72 + 0.6 * pulse);
      b.sprite.scale.set(s, s, 1);
    }

    for (let i = 0; i < ASH; i++) {
      const ph = ashPhase[i]!;
      const bx = ashBase[i * 3]!;
      const by = ashBase[i * 3 + 1]!;
      const bz = ashBase[i * 3 + 2]!;
      // Vind mot nordost + långsam cirkulation, omslutet till 80 × 80 m.
      const x = ((bx + time * 0.34 + 80) % 80) - 40 + Math.sin(time * 0.33 + ph) * 0.9;
      const z = ((bz + time * 0.12 + 80) % 80) - 40 + Math.cos(time * 0.27 + ph * 1.3) * 0.9;
      const y = 0.3 + ((by + Math.sin(time * 0.24 + ph * 2.1) * 1.3 + 9.5) % 9.5);
      ashPos[i * 3] = x;
      ashPos[i * 3 + 1] = y;
      ashPos[i * 3 + 2] = z;
    }
    ashGeo.attributes.position!.needsUpdate = true;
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
