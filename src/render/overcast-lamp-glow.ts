import * as THREE from 'three';
import {
  WARNING_RED,
  floodlightMasts,
  sodiumLamps,
  warningBeacons,
} from '../data/maps/harbor-01/overcast-lamp-anchors';

/**
 * Additiva glödbillboards för overcast-lamps: varma armaturhalos, mastlampor
 * och långsamt pulserande varningsfyrar i EN Points-draw call. Varje punkt bär
 * HDR-färg, storlek och pulsparametrar (frekvens, fas, stil, golv) som attribut;
 * puls, punktstorlek (perspektivkorrigerad via uPixelScale) och dimdämpning
 * räknas i shadern. Texturen är paintGlow från details.ts (ingen extern asset).
 * Byggaren äger geometri + material; overcast-lamps.ts städar dem i dispose().
 */

export interface OvercastGlowBatch {
  readonly points: THREE.Points;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.ShaderMaterial;
  readonly count: number;
  /** Sätt aktuell tid (sekunder) för pulserna. */
  setTime(time: number): void;
}

/** Antal glödpunkter: 10 armaturer + 9 strålkastare + 4 fyrar + 3 mastfyrar. */
export const OVERCAST_GLOW_COUNT = sodiumLamps.length
  + floodlightMasts.reduce((n, mast) => n + mast.heads.length, 0)
  + warningBeacons.length + floodlightMasts.length;

const GLOW_VERT = [
  'uniform float uTime;',
  'uniform float uPixelScale;',
  'uniform float uFogDensity;',
  'attribute vec3 aColor;',
  'attribute float aSize;',
  'attribute vec4 aPulse;', // rate (Hz), phase, style (0 hum, 1 double, 2 breathe), floor
  'varying vec3 vColor;',
  'varying float vFade;',
  'void main() {',
  '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
  '  gl_Position = projectionMatrix * mv;',
  '  float dist = max(-mv.z, 0.05);',
  '  float ang = uTime * aPulse.x * 6.2831853 + aPulse.y;',
  '  float pulse;',
  '  if (aPulse.z < 0.5) {',
  '    pulse = aPulse.w + (1.0 - aPulse.w) * (0.5 + 0.5 * sin(ang));',
  '  } else if (aPulse.z < 1.5) {',
  '    float first = pow(max(0.0, sin(ang)), 6.0);',
  '    float second = 0.55 * pow(max(0.0, sin(ang + 0.8)), 8.0);',
  '    pulse = aPulse.w + (1.0 - aPulse.w) * min(1.0, (first + second) * 1.08);',
  '  } else {',
  '    pulse = aPulse.w + (1.0 - aPulse.w) * (0.5 - 0.5 * cos(ang));',
  '  }',
  '  float px = aSize * uPixelScale / dist * (0.74 + 0.26 * pulse);',
  '  gl_PointSize = clamp(px, 1.0, 460.0);',
  '  float fogF = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);',
  '  vFade = (1.0 - 0.5 * fogF) * smoothstep(0.45, 1.7, dist);',
  '  vColor = aColor * pulse;',
  '}',
].join('\n');

const GLOW_FRAG = [
  'uniform sampler2D uMap;',
  'uniform float uOpacity;',
  'varying vec3 vColor;',
  'varying float vFade;',
  'void main() {',
  '  float a = texture2D(uMap, gl_PointCoord).a * uOpacity * vFade;',
  '  if (a < 0.004) discard;',
  '  gl_FragColor = vec4(vColor, a);',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

interface GlowSpec {
  position: readonly [number, number, number];
  color: number;
  /** HDR-skalning i linjär rymd (ACES tonar ned till varm vit kärna). */
  hdr: number;
  size: number;
  rate: number;
  phase: number;
  style: number;
  floor: number;
}

/** Härled glödpunkterna ur ankardatan: armaturer, strålkastare och blinkfyrar. */
function collectGlowSpecs(): GlowSpec[] {
  const specs: GlowSpec[] = [];
  let warmIndex = 0;
  for (const lamp of sodiumLamps) {
    if (lamp.kind === 'quay-marker') {
      // Låga amberlyktor på pollare: mjuk andning (style 2), inget eget ljus.
      specs.push({ position: lamp.position, color: lamp.color, hdr: 1.9, size: lamp.glow, rate: 0.38, phase: lamp.phase, style: 2, floor: 0.2 });
    } else {
      // Varma armaturer: långsam natriumbrum (style 0), samma frekvens som ljuset.
      specs.push({
        position: lamp.position, color: lamp.color, hdr: 2.35, size: lamp.glow,
        rate: 0.55 + (warmIndex % 4) * 0.16, phase: lamp.phase, style: 0, floor: 1 - lamp.hum * 1.25,
      });
      warmIndex++;
    }
  }
  // Mastarnas strålkastare: starkare HDR-halo och svagt brum.
  floodlightMasts.forEach((mast, mi) => {
    mast.heads.forEach((head, hi) => {
      specs.push({
        position: head.position, color: head.color, hdr: 3.1, size: head.glow,
        rate: 0.4 + mi * 0.09 + hi * 0.05, phase: 0.7 + mi * 1.9 + hi * 2.3, style: 0, floor: 0.955,
      });
    });
  });
  // Handplacerade fyrar (kran, fyr, Lotsutkiken) + röda flygfyrar på masttopparna.
  for (const beacon of warningBeacons) {
    const amber = beacon.color === 0xffa040;
    specs.push({
      position: beacon.position, color: beacon.color, hdr: amber ? 2.05 : 2.55, size: beacon.size,
      rate: beacon.rate, phase: beacon.phase, style: beacon.pulse === 'double' ? 1 : 2, floor: beacon.floor,
    });
  }
  for (const mast of floodlightMasts) {
    const b = mast.beacon;
    specs.push({
      position: [mast.base[0], mast.height + 0.68, mast.base[1]], color: WARNING_RED, hdr: 2.55, size: b.size,
      rate: b.rate, phase: b.phase, style: 1, floor: 0.06,
    });
  }
  return specs;
}

/** Bygg den enda Points-batchen (en draw call) inkl. perspektivkorrigering. */
export function buildOvercastGlow(glowTex: THREE.Texture, fogDensity: number): OvercastGlowBatch {
  const specs = collectGlowSpecs();
  const pos: number[] = [];
  const col: number[] = [];
  const size: number[] = [];
  const pulse: number[] = [];
  for (const spec of specs) {
    const c = new THREE.Color(spec.color);
    pos.push(spec.position[0], spec.position[1], spec.position[2]);
    col.push(c.r * spec.hdr, c.g * spec.hdr, c.b * spec.hdr);
    size.push(spec.size);
    pulse.push(spec.rate, spec.phase, spec.style, spec.floor);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
  geometry.setAttribute('aPulse', new THREE.Float32BufferAttribute(pulse, 4));
  geometry.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    name: 'overcast-lamp-glow',
    uniforms: {
      uMap: { value: glowTex },
      uTime: { value: 0 },
      uPixelScale: { value: 620 },
      uFogDensity: { value: fogDensity },
      uOpacity: { value: 0.72 },
    },
    vertexShader: GLOW_VERT,
    fragmentShader: GLOW_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'overcast-lamp-glow';
  points.frustumCulled = false;
  points.renderOrder = 10;
  // Perspektivkorrekt punktstorlek: px = världsstorlek · (bufferhöjd / (2·tan(fov/2))) / djup.
  const bufferSize = new THREE.Vector2();
  points.onBeforeRender = (renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.Camera): void => {
    renderer.getDrawingBufferSize(bufferSize);
    const perspective = camera as THREE.PerspectiveCamera;
    const fov = perspective.isPerspectiveCamera ? perspective.fov : 50;
    material.uniforms.uPixelScale!.value = bufferSize.y / (2 * Math.tan(THREE.MathUtils.degToRad(fov) * 0.5));
  };
  return {
    points,
    geometry,
    material,
    count: specs.length,
    setTime(time: number): void {
      material.uniforms.uTime!.value = time;
    },
  };
}
