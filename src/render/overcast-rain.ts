import * as THREE from 'three';
import { paintGlow } from './details';
import { mulberry } from './paint-kit';

/**
 * Subtil småregn och långsamt drivande fukt/dis för den mulna nordiska
 * hamnen. Regnet är 340 korta, kalla sträck i en 26 × 13 × 26 m volym som
 * följer kameran (fångas i onBeforeRender – ingen kamerareferens behövs) och
 * ritas i en enda LineSegments-draw call med additiv blandning och mycket låg
 * alfa. Därefter ett tjugotal stora, nästan osynliga dimslöjor (en Points-draw
 * call) som driver långsamt över torget. Regn inuti byggnaderna maskas bort i
 * shadern så att man inte ser det inomhus. Deterministiskt, inga assets,
 * inget ljud, ingen kollision – allt städas i dispose().
 */

export interface OvercastRain {
  update(time: number): void;
  dispose(): void;
}

export interface OvercastRainStats {
  readonly streaks: number;
  readonly mistPuffs: number;
  readonly drawCalls: number;
}

const STREAKS = 340;
const MIST = 26;
const BOX_X = 26;
const BOX_Y = 13;
const BOX_Z = 26;

export const OVERCAST_RAIN_STATS: OvercastRainStats = { streaks: STREAKS, mistPuffs: MIST, drawCalls: 2 };

const RAIN_VERT = [
  'uniform float uTime;',
  'uniform vec3 uCenter;',
  'uniform vec2 uWind;',
  'attribute float aEnd;',
  'attribute vec3 aParam;', // fallhastighet (m/s), sträcklängd (m), ljusstyrka
  'varying float vAlpha;',
  'float indoorMask(vec2 p, float y) {',
  '  float m = 0.0;',
  '  m += step(-39.2, p.x) * step(p.x, -19.8) * step(-38.2, p.y) * step(p.y, -22.8) * step(y, 6.3);',
  '  m += step(19.8, p.x) * step(p.x, 41.2) * step(-39.2, p.y) * step(p.y, -21.8) * step(y, 6.7);',
  '  m += step(-38.2, p.x) * step(p.x, -21.8) * step(22.8, p.y) * step(p.y, 37.2) * step(y, 5.9);',
  '  m += step(23.8, p.x) * step(p.x, 38.2) * step(23.8, p.y) * step(p.y, 38.2) * step(y, 7.1);',
  '  return clamp(m, 0.0, 1.0);',
  '}',
  'void main() {',
  '  float speed = aParam.x;',
  '  float len = aParam.y;',
  '  // X/Z wrap around the camera; Y falls to the ground and restarts at the top.',
  '  vec2 rel = position.xz + uWind * uTime - uCenter.xz;',
  '  rel = mod(rel + vec2(13.0, 13.0), vec2(26.0, 26.0)) - vec2(13.0, 13.0);',
  '  float y = mod(position.y - speed * uTime, 13.0);',
  '  vec3 head = vec3(uCenter.x + rel.x, y, uCenter.z + rel.y);',
  '  vec3 world = head + aEnd * vec3(-uWind.x * 0.05, len, -uWind.y * 0.05);',
  '  vec4 mv = viewMatrix * vec4(world, 1.0);',
  '  gl_Position = projectionMatrix * mv;',
  '  float dist = -mv.z;',
  '  float fade = smoothstep(0.0, 0.75, y) * (1.0 - smoothstep(10.5, 13.0, y));',
  '  fade *= smoothstep(1.3, 3.2, dist) * (1.0 - smoothstep(8.5, 12.0, dist));',
  '  fade *= 1.0 - indoorMask(head.xz, y);',
  '  vAlpha = aParam.z * fade;',
  '}',
].join('\n');

const RAIN_FRAG = [
  'uniform vec3 uColor;',
  'uniform float uOpacity;',
  'varying float vAlpha;',
  'void main() {',
  '  float a = vAlpha * uOpacity;',
  '  if (a < 0.003) discard;',
  '  gl_FragColor = vec4(uColor, a);',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

/** Byggnadsfotavtryck (samma mått som regnmasken i shadern) för dimslöjorna. */
function insideBuilding(x: number, z: number): boolean {
  return (
    (x > -39.2 && x < -19.8 && z > -38.2 && z < -22.8) ||
    (x > 19.8 && x < 41.2 && z > -39.2 && z < -21.8) ||
    (x > -38.2 && x < -21.8 && z > 22.8 && z < 37.2) ||
    (x > 23.8 && x < 38.2 && z > 23.8 && z < 38.2)
  );
}

function wrapped(a: number, lo: number, hi: number): number {
  const span = hi - lo;
  return ((a - lo) % span + span) % span + lo;
}

export function createOvercastRain(scene: THREE.Scene): OvercastRain {
  const group = new THREE.Group();
  group.name = 'overcast-rain';
  scene.add(group);

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const glowTex = track(new THREE.CanvasTexture(paintGlow()));
  glowTex.colorSpace = THREE.SRGBColorSpace;
  let rainMat: THREE.ShaderMaterial | null = null;

  // --- Småregn: korta linjesegment i en volym som följer kameran ---------------
  {
    const rnd = mulberry(90210);
    const pos = new Float32Array(STREAKS * 2 * 3);
    const end = new Float32Array(STREAKS * 2);
    const param = new Float32Array(STREAKS * 2 * 3);
    for (let i = 0; i < STREAKS; i++) {
      const x = rnd() * BOX_X;
      const y = rnd() * BOX_Y;
      const z = rnd() * BOX_Z;
      const speed = 5.4 + rnd() * 2.0;
      const len = 0.22 + rnd() * 0.3;
      const brightness = 0.62 + rnd() * 0.38;
      for (let k = 0; k < 2; k++) {
        const v = i * 2 + k;
        pos.set([x, y, z], v * 3);
        end[v] = k;
        param.set([speed, len, brightness], v * 3);
      }
    }
    const geo = track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    geo.setAttribute('aParam', new THREE.BufferAttribute(param, 3));
    const mat = track(new THREE.ShaderMaterial({
      name: 'overcast-rain-streaks',
      uniforms: {
        uTime: { value: 0 },
        uCenter: { value: new THREE.Vector3(0, 1.6, 0) },
        uWind: { value: new THREE.Vector2(0.85, 0.32) },
        uColor: { value: new THREE.Color(0xc3ced6) },
        uOpacity: { value: 0.125 },
      },
      vertexShader: RAIN_VERT,
      fragmentShader: RAIN_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      toneMapped: true,
    }));
    rainMat = mat;
    const lines = new THREE.LineSegments(geo, mat);
    lines.name = 'overcast-rain-streaks';
    lines.frustumCulled = false;
    lines.renderOrder = 11;
    // Kamerapositionen fångas precis före draw; ingen kamerareferens i API:t.
    const center = new THREE.Vector3();
    lines.onBeforeRender = (_renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.Camera): void => {
      camera.getWorldPosition(center);
      mat.uniforms.uCenter!.value.copy(center);
    };
    group.add(lines);
  }

  // --- Drivande fukt/dis: stora mjuka slöjor över torget och kajen -------------
  const mistBase = new Float32Array(MIST * 3);
  const mistPos = new Float32Array(MIST * 3);
  const mistSpeed = new Float32Array(MIST);
  const mistPhase = new Float32Array(MIST);
  {
    const rnd = mulberry(7319);
    for (let i = 0; i < MIST; i++) {
      let x = 0;
      let z = 0;
      // Undvik byggnadsfotavtrycken så dimman ligger i gator, torg och kaj.
      for (let tries = 0; tries < 12; tries++) {
        x = -43 + rnd() * 86;
        z = -45 + rnd() * 87;
        if (!insideBuilding(x, z)) break;
      }
      mistBase[i * 3] = x;
      mistBase[i * 3 + 1] = 0.9 + rnd() * 2.9;
      mistBase[i * 3 + 2] = z;
      mistSpeed[i] = 0.16 + rnd() * 0.3;
      mistPhase[i] = rnd() * Math.PI * 2;
    }
    mistPos.set(mistBase);
  }
  const mistGeo = track(new THREE.BufferGeometry());
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3).setUsage(THREE.DynamicDrawUsage));
  const mistMat = track(new THREE.PointsMaterial({
    name: 'overcast-mist',
    map: glowTex,
    color: 0xbcc8cf,
    size: 10.5,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.052,
    depthWrite: false,
    blending: THREE.NormalBlending,
    fog: true,
    toneMapped: true,
  }));
  const mist = new THREE.Points(mistGeo, mistMat);
  mist.name = 'overcast-mist';
  mist.frustumCulled = false;
  mist.renderOrder = 6;
  group.add(mist);

  const updateMist = (time: number): void => {
    for (let i = 0; i < MIST; i++) {
      const speed = mistSpeed[i]!;
      mistPos[i * 3] = wrapped(mistBase[i * 3]! + time * speed * 0.9, -44, 44);
      mistPos[i * 3 + 1] = mistBase[i * 3 + 1]! + Math.sin(time * 0.08 + mistPhase[i]!) * 0.55;
      mistPos[i * 3 + 2] = wrapped(mistBase[i * 3 + 2]! + time * speed * 0.38, -46, 42);
    }
    mistGeo.attributes.position!.needsUpdate = true;
  };
  updateMist(0);

  let lastTime = -1;
  let lastMist = -1;
  let disposed = false;
  const update = (time: number): void => {
    if (disposed) return;
    if (Math.abs(time - lastTime) >= 1 / 120) {
      lastTime = time;
      if (rainMat) rainMat.uniforms.uTime!.value = time;
    }
    if (Math.abs(time - lastMist) >= 1 / 24) {
      lastMist = time;
      updateMist(time);
    }
  };

  return {
    update,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      group.clear();
      for (const item of disposables) item.dispose();
      disposables.length = 0;
    },
  };
}
