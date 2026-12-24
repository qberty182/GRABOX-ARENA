import * as THREE from 'three';
import type { MapDefinition } from '../data/types';
import {
  floodlightMasts,
  sodiumLamps,
  warningBeacons,
  type SodiumLampAnchor,
} from '../data/maps/harbor-01/overcast-lamp-anchors';
import { paintGlow } from './details';
import { buildOvercastFixtureGeometry } from './overcast-lamp-fixtures';
import { OVERCAST_GLOW_COUNT, buildOvercastGlow } from './overcast-lamp-glow';

/**
 * Varm natrium-/amberbelysning för den mulna nordiska hamnen: 8 armaturer med
 * lokal PointLight (kajmur, stadsportsgata, hotellfasad), 2 låga amberlyktor på
 * pollare, 3 floodlightmastar med 9 strålkastare samt långsamt blinkande
 * varningsfyrar på kran, fyr, master och Lotsutkiken. Övrigt: emissive linser,
 * glödbillboards (paintGlow, se overcast-lamp-glow.ts), ljuskoner och natriumbrum.
 * 5 draw calls, 8 punktljus, inga skuggor/kollisioner; deterministiskt, städat i dispose().
 */

export interface OvercastLamps {
  update(time: number): void;
  dispose(): void;
}

export interface OvercastLampStats {
  readonly fixtures: number;
  readonly pointLights: number;
  readonly floodlightMasts: number;
  readonly floodlightHeads: number;
  readonly warningBeacons: number;
  readonly cones: number;
  readonly glowBillboards: number;
  readonly drawCalls: number;
}

const fixturesWithLight = sodiumLamps.filter((lamp) => lamp.intensity > 0 && lamp.distance > 0);

/** Statisk budget för tester och browser-QA (härledd ur ankardatan). */
export const OVERCAST_LAMP_STATS: OvercastLampStats = {
  fixtures: sodiumLamps.length,
  pointLights: fixturesWithLight.length,
  floodlightMasts: floodlightMasts.length,
  floodlightHeads: floodlightMasts.reduce((n, mast) => n + mast.heads.length, 0),
  warningBeacons: warningBeacons.length + floodlightMasts.length,
  cones: sodiumLamps.filter((lamp) => lamp.cone > 0).length
    + floodlightMasts.reduce((n, mast) => n + mast.heads.length, 0),
  glowBillboards: OVERCAST_GLOW_COUNT,
  drawCalls: 5,
};

// Ljuskoner: lågalfa-additiva, en enda merge:ad geometri (egen shader, ingen textur).

const CONE_VERT = [
  'attribute vec3 aColor; attribute float aAlpha; attribute float aT; attribute float aFall;',
  'varying vec3 vColor; varying float vAlpha; varying float vT; varying float vFall; varying float vDist;',
  'void main() {',
  '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
  '  gl_Position = projectionMatrix * mv;',
  '  vColor = aColor; vAlpha = aAlpha; vT = aT; vFall = aFall; vDist = max(-mv.z, 0.0);',
  '}',
].join('\n');

const CONE_FRAG = [
  'uniform float uFogDensity;',
  'varying vec3 vColor; varying float vAlpha; varying float vT; varying float vFall; varying float vDist;',
  'void main() {',
  '  float fogF = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);',
  '  float a = vAlpha * pow(clamp(vT, 0.0, 1.0), vFall) * (1.0 - 0.65 * fogF);',
  '  if (a < 0.002) discard;',
  '  gl_FragColor = vec4(vColor, a);',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

interface ConeSpec {
  apex: readonly [number, number, number];
  base: readonly [number, number, number];
  radius: number;
  color: number;
  alpha: number;
  falloff: number;
}

/** En öppen kon (apex → cirkel) med mjuk alfa längs höjden; ingen textur. */
function pushCone(
  out: { pos: number[]; color: number[]; alpha: number[]; t: number[]; fall: number[]; index: number[] },
  spec: ConeSpec,
): void {
  const SEG = 20;
  const color = new THREE.Color(spec.color);
  const apex = new THREE.Vector3(...spec.apex);
  const base = new THREE.Vector3(...spec.base);
  const axis = base.clone().sub(apex);
  const length = axis.length() || 1;
  axis.multiplyScalar(1 / length);
  const ref = Math.abs(axis.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(axis, ref).normalize();
  const v = new THREE.Vector3().crossVectors(axis, u).normalize();
  const start = out.pos.length / 3;
  out.pos.push(apex.x, apex.y, apex.z);
  out.color.push(color.r, color.g, color.b);
  out.alpha.push(spec.alpha);
  out.t.push(1);
  out.fall.push(spec.falloff);
  for (let i = 0; i < SEG; i++) {
    const ang = (i / SEG) * Math.PI * 2;
    const c = Math.cos(ang) * spec.radius;
    const s = Math.sin(ang) * spec.radius;
    out.pos.push(base.x + u.x * c + v.x * s, base.y + u.y * c + v.y * s, base.z + u.z * c + v.z * s);
    out.color.push(color.r, color.g, color.b);
    out.alpha.push(spec.alpha);
    out.t.push(0);
    out.fall.push(spec.falloff);
  }
  for (let i = 0; i < SEG; i++) {
    out.index.push(start, start + 1 + i, start + 1 + ((i + 1) % SEG));
  }
}

function finishCones(out: { pos: number[]; color: number[]; alpha: number[]; t: number[]; fall: number[]; index: number[] }): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(out.color, 3));
  geo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(out.alpha, 1));
  geo.setAttribute('aT', new THREE.Float32BufferAttribute(out.t, 1));
  geo.setAttribute('aFall', new THREE.Float32BufferAttribute(out.fall, 1));
  geo.setIndex(out.index);
  geo.computeBoundingSphere();
  return geo;
}

/** Punktljuset sitter en bit ut från fasaden så väggen får en mjuk varm pool. */
function lampLightPosition(lamp: SodiumLampAnchor): [number, number, number] {
  const len = Math.hypot(lamp.outward[0], lamp.outward[1]) || 1;
  const outDist = lamp.kind === 'street-post' ? 0.5 : lamp.kind === 'facade-lantern' ? 0.95 : 1.05;
  const drop = lamp.kind === 'street-post' ? 0.34 : 0.3;
  return [
    lamp.position[0] + (lamp.outward[0] / len) * outDist,
    lamp.position[1] - drop,
    lamp.position[2] + (lamp.outward[1] / len) * outDist,
  ];
}

export function createOvercastLamps(scene: THREE.Scene, map: MapDefinition): OvercastLamps {
  const group = new THREE.Group();
  group.name = 'overcast-lamps';
  scene.add(group);

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const glowTex = track(new THREE.CanvasTexture(paintGlow()));
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const fogDensity = map.theme.fogDensity;

  // --- 1. Armaturer, master, linser: tre delade batcher ----------------------
  const fixtureGeo = buildOvercastFixtureGeometry(sodiumLamps, floodlightMasts);
  const ironGeo = track(fixtureGeo.iron);
  const enamelGeo = track(fixtureGeo.enamel);
  const lensGeo = track(fixtureGeo.lens);
  const ironMat = track(new THREE.MeshStandardMaterial({
    name: 'overcast-lamp-iron', color: 0x2b343a, roughness: 0.58, metalness: 0.55, envMapIntensity: 0.9,
  }));
  const enamelMat = track(new THREE.MeshStandardMaterial({
    name: 'overcast-lamp-enamel', color: 0x2e4a46, roughness: 0.38, metalness: 0.32,
    envMapIntensity: 1.05, side: THREE.DoubleSide,
  }));
  const lensMat = track(new THREE.MeshBasicMaterial({
    name: 'overcast-lamp-lens', color: 0xffffff, vertexColors: true, toneMapped: true, fog: true,
  }));
  const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  addMesh(ironGeo, ironMat, 'overcast-lamp-iron');
  addMesh(enamelGeo, enamelMat, 'overcast-lamp-enamel');
  addMesh(lensGeo, lensMat, 'overcast-lamp-lenses');

  // --- 2. Åtta lokala natriumpunktljus med lätt brum --------------------------
  const hummers: { light: THREE.PointLight; base: number; rate: number; phase: number; amp: number }[] = [];
  let humIndex = 0;
  for (const lamp of fixturesWithLight) {
    const [lx, ly, lz] = lampLightPosition(lamp);
    const light = new THREE.PointLight(lamp.color, lamp.intensity, lamp.distance, 2);
    light.position.set(lx, ly, lz);
    light.name = `overcast-light:${lamp.id}`;
    light.castShadow = false;
    group.add(light);
    hummers.push({ light, base: lamp.intensity, rate: 0.55 + (humIndex % 4) * 0.16, phase: lamp.phase, amp: lamp.hum });
    humIndex++;
  }

  // --- 3. Glödbillboards: varma lampor, mastlampor och blinkfyrar i en batch --
  // Additiv Points-batch med paintGlow-textur; puls, storlek och dimdämpning
  // sker i shadern – se overcast-lamp-glow.ts.
  const glow = buildOvercastGlow(glowTex, fogDensity);
  track(glow.geometry);
  track(glow.material);
  group.add(glow.points);

  // --- 4. Ljuskoner: armaturernas nedåtkäglor + mastarnas långa strålar -------
  const coneOut = {
    pos: [] as number[], color: [] as number[], alpha: [] as number[],
    t: [] as number[], fall: [] as number[], index: [] as number[],
  };
  for (const lamp of sodiumLamps) {
    if (lamp.cone <= 0) continue;
    const apex: [number, number, number] = [lamp.position[0], lamp.position[1] - 0.14, lamp.position[2]];
    const height = apex[1] - 0.04;
    if (height <= 0.5) continue;
    pushCone(coneOut, {
      apex,
      base: [lamp.position[0], 0.04, lamp.position[2]],
      radius: height * 0.52,
      color: lamp.color,
      alpha: 0.09 * lamp.cone,
      falloff: 1.8,
    });
  }
  for (const mast of floodlightMasts) {
    for (const head of mast.heads) {
      if (head.beam <= 0) continue;
      pushCone(coneOut, {
        apex: head.position,
        base: head.target,
        radius: 3.8,
        color: head.color,
        alpha: 0.8 * head.beam,
        falloff: 1.25,
      });
    }
  }
  const coneGeo = track(finishCones(coneOut));
  const coneMat = track(new THREE.ShaderMaterial({
    name: 'overcast-lamp-cone',
    uniforms: { uFogDensity: { value: fogDensity } },
    vertexShader: CONE_VERT,
    fragmentShader: CONE_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  }));
  const cones = new THREE.Mesh(coneGeo, coneMat);
  cones.name = 'overcast-lamp-cones';
  cones.frustumCulled = false;
  cones.renderOrder = 8;
  group.add(cones);

  // --- 5. Update: långsam natriumbrum (ljusstyrka) + glödtid ------------------
  let lastTime = -1;
  let disposed = false;
  const update = (time: number): void => {
    if (disposed || Math.abs(time - lastTime) < 1 / 120) return;
    lastTime = time;
    glow.setTime(time);
    for (const h of hummers) {
      const pulse = 1 - h.amp + h.amp * (0.5 + 0.5 * Math.sin(time * h.rate * Math.PI * 2 + h.phase));
      h.light.intensity = h.base * pulse;
    }
  };
  update(0);

  return {
    update,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      group.clear();
      for (const item of disposables) item.dispose();
      disposables.length = 0;
      hummers.length = 0;
    },
  };
}
