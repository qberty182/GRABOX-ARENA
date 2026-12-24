import * as THREE from 'three';
import type { ArenaTheme } from '../data/types';
import { smokeAnchors } from '../data/maps/harbor-01/fx-anchors';
import { ctx2d, makeCanvas, mulberry } from './paint-kit';

/**
 * GPU-animerad rök från skorstenar, utbrända bilar, eldtunnan, kajkiosken
 * och en gatubrunn. Alla plymer delar en enda ShaderMaterial och ett enda
 * mesh (en draw call); livscykel, vind, virvling och färg sker i vertex-shadern
 * utifrån enhetlig tid. Ägs av world-life.
 */

export interface WorldSmoke {
  update(time: number): void;
  dispose(): void;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Mjuk, lätt oregelbunden rökmolnstextur (alfakanal, vit färg). */
function paintSmoke(): HTMLCanvasElement {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = ctx2d(c);
  const rnd = mulberry(917);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const r = rnd() * 26;
    const x = S / 2 + Math.cos(a) * r;
    const y = S / 2 + Math.sin(a) * r * 0.85;
    const rad = 22 + rnd() * 28;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(255,255,255,${(0.13 + rnd() * 0.16).toFixed(3)})`);
    g.addColorStop(0.6, `rgba(255,255,255,${(0.05 + rnd() * 0.07).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(S / 2, S / 2, S * 0.08, S / 2, S / 2, S * 0.5);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.72, 'rgba(0,0,0,0.85)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

const SMOKE_VERT = [
  'attribute vec2 aCorner;',
  'attribute vec4 aInfo;', // fas, hastighet, storlek, stighöjd
  'attribute vec4 aTint;', // linjär färg + alfa
  'attribute vec2 aExtra;', // vinddrift, frö
  'uniform float uTime;',
  'varying vec2 vUv;',
  'varying vec3 vColor;',
  'varying float vAlpha;',
  'varying float vDepth;',
  'void main() {',
  '  float life = fract(aInfo.x + uTime * aInfo.y);',
  '  vec3 center = position;',
  '  center.y += aInfo.w * pow(life, 0.86);',
  '  center.x += aExtra.x * pow(life, 1.35) + sin(aExtra.y * 9.0 + life * 5.0) * aInfo.z * 0.55 * life;',
  '  center.z += aExtra.x * 0.55 * pow(life, 1.35) + cos(aExtra.y * 7.0 + life * 4.0) * aInfo.z * 0.5 * life;',
  '  float size = aInfo.z * (0.55 + 2.5 * pow(life, 0.7));',
  '  float ang = aExtra.y * 6.2831 + life * 2.2;',
  '  float cs = cos(ang); float sn = sin(ang);',
  '  vec2 corner = vec2(aCorner.x * cs - aCorner.y * sn, aCorner.x * sn + aCorner.y * cs);',
  '  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);',
  '  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);',
  '  vec3 world = center + right * (corner.x * size) + up * (corner.y * size);',
  '  vec4 mv = viewMatrix * vec4(world, 1.0);',
  '  gl_Position = projectionMatrix * mv;',
  '  vDepth = -mv.z;',
  '  vUv = aCorner + 0.5;',
  '  vColor = aTint.rgb;',
  '  float fade = smoothstep(0.0, 0.14, life) * (1.0 - smoothstep(0.4, 1.0, life));',
  '  vAlpha = aTint.a * fade;',
  '}',
].join('\n');

const SMOKE_FRAG = [
  'uniform sampler2D uMap;',
  'uniform vec3 uFogColor;',
  'uniform float uFogDensity;',
  'varying vec2 vUv;',
  'varying vec3 vColor;',
  'varying float vAlpha;',
  'varying float vDepth;',
  'void main() {',
  '  float a = texture2D(uMap, vUv).a * vAlpha;',
  '  if (a < 0.004) discard;',
  '  float fogF = 1.0 - exp(-uFogDensity * uFogDensity * vDepth * vDepth);',
  '  vec3 col = mix(vColor, uFogColor, fogF);',
  '  gl_FragColor = vec4(col, a * (1.0 - fogF * 0.35));',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

const TINT: Record<string, readonly [number, number, number, number]> = {
  light: [0.44, 0.47, 0.5, 0.82],
  dark: [0.025, 0.028, 0.034, 1.05],
  steam: [0.68, 0.72, 0.76, 0.5],
  fire: [0.2, 0.16, 0.12, 0.85],
};

export function createWorldSmoke(scene: THREE.Scene, theme: ArenaTheme): WorldSmoke {
  const group = new THREE.Group();
  group.name = 'world-smoke';
  scene.add(group);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const smokeTex = track(new THREE.CanvasTexture(paintSmoke()));
  smokeTex.wrapS = THREE.ClampToEdgeWrapping;
  smokeTex.wrapT = THREE.ClampToEdgeWrapping;

  interface Puff {
    phase: number;
    speed: number;
    size: number;
    rise: number;
    drift: number;
    seed: number;
  }
  const puffs: Puff[] = [];
  for (const a of smokeAnchors) {
    const rnd = mulberry(hash(a.id));
    for (let i = 0; i < a.puffs; i++) {
      puffs.push({
        phase: i / a.puffs + (rnd() - 0.5) * 0.08,
        speed: 0.07 + rnd() * 0.055,
        size: a.size * (0.66 + rnd() * 0.55),
        rise: a.rise * (0.82 + rnd() * 0.36),
        drift: a.drift * (0.7 + rnd() * 0.6),
        seed: rnd(),
      });
    }
  }
  const sPos = new Float32Array(puffs.length * 4 * 3);
  const sCorner = new Float32Array(puffs.length * 4 * 2);
  const sInfo = new Float32Array(puffs.length * 4 * 4);
  const sTint = new Float32Array(puffs.length * 4 * 4);
  const sExtra = new Float32Array(puffs.length * 4 * 2);
  const sIndex: number[] = [];
  const corners: readonly (readonly [number, number])[] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  let vi = 0;
  let puff = 0;
  for (const a of smokeAnchors) {
    const tint = TINT[a.kind] ?? TINT.light!;
    const al = tint[3] * a.density;
    for (let i = 0; i < a.puffs; i++) {
      const p = puffs[puff++]!;
      for (let k = 0; k < 4; k++) {
        sPos.set(a.position, vi * 3);
        sCorner[vi * 2] = corners[k]![0];
        sCorner[vi * 2 + 1] = corners[k]![1];
        sInfo.set([p.phase, p.speed, p.size, p.rise], vi * 4);
        sTint.set([tint[0], tint[1], tint[2], al], vi * 4);
        sExtra.set([p.drift, p.seed], vi * 2);
        vi++;
      }
      const b = vi - 4;
      sIndex.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const smokeGeo = track(new THREE.BufferGeometry());
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  smokeGeo.setAttribute('aCorner', new THREE.BufferAttribute(sCorner, 2));
  smokeGeo.setAttribute('aInfo', new THREE.BufferAttribute(sInfo, 4));
  smokeGeo.setAttribute('aTint', new THREE.BufferAttribute(sTint, 4));
  smokeGeo.setAttribute('aExtra', new THREE.BufferAttribute(sExtra, 2));
  smokeGeo.setIndex(sIndex);
  const smokeMat = track(new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMap: { value: smokeTex },
      uFogColor: { value: new THREE.Color(theme.fog) },
      uFogDensity: { value: theme.fogDensity },
    },
    vertexShader: SMOKE_VERT,
    fragmentShader: SMOKE_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    toneMapped: true,
  }));
  const smoke = new THREE.Mesh(smokeGeo, smokeMat);
  smoke.frustumCulled = false;
  smoke.renderOrder = 6;
  smoke.name = 'world-smoke-mesh';
  group.add(smoke);

  return {
    update(time: number): void {
      smokeMat.uniforms.uTime!.value = time;
    },
    dispose(): void {
      group.removeFromParent();
      group.clear();
      for (const item of disposables) item.dispose();
      disposables.length = 0;
    },
  };
}
