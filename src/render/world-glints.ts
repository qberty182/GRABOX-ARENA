import * as THREE from 'three';
import { glintAnchors } from '../data/maps/harbor-01/fx-anchors';

/**
 * Kallt, blekt himmelsglimmer i fönsterglasen: additiva punkter med korsformad
 * glans som långsamt andas och då och då blossar upp. En enda draw call, helt
 * shaderdriven, placerad strax framför fönstren i fx-anchors. I mulen dager är
 * glansen dämpad och vitblå i stället för solgul.
 */

export interface WorldGlints {
  update(time: number): void;
  dispose(): void;
}

const GLINT_VERT = [
  'attribute float aSize;',
  'attribute float aPhase;',
  'attribute float aPower;',
  'uniform float uTime;',
  'varying float vTw;',
  'varying float vPower;',
  'void main() {',
  '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
  '  float slow = 0.5 + 0.5 * sin(uTime * 0.55 + aPhase * 3.0);',
  '  float spark = pow(max(0.0, sin(uTime * 1.15 + aPhase * 2.3)), 14.0);',
  '  float k = 0.24 + 0.42 * slow + 0.95 * spark;',
  '  gl_PointSize = min(110.0, aSize * k * (projectionMatrix[1][1] * 120.0) / max(1.0, -mv.z));',
  '  gl_Position = projectionMatrix * mv;',
  '  vTw = k;',
  '  vPower = aPower;',
  '}',
].join('\n');

const GLINT_FRAG = [
  'varying float vTw;',
  'varying float vPower;',
  'void main() {',
  '  vec2 p = gl_PointCoord - 0.5;',
  '  float halo = pow(smoothstep(0.5, 0.0, length(p)), 4.0);',
  '  float streak = max(0.0, 1.0 - abs(p.y) * 26.0) * max(0.0, 1.0 - abs(p.x) * 2.4)',
  '    + max(0.0, 1.0 - abs(p.x) * 26.0) * max(0.0, 1.0 - abs(p.y) * 2.4);',
  '  float a = (halo * 0.34 + streak * 0.38) * (0.15 + vTw * 0.34) * vPower;',
  '  if (a < 0.002) discard;',
  '  gl_FragColor = vec4(vec3(0.8, 0.88, 0.96), a);',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

export function createWorldGlints(scene: THREE.Scene): WorldGlints {
  const glintPos = new Float32Array(glintAnchors.length * 3);
  const glintSize = new Float32Array(glintAnchors.length);
  const glintPhase = new Float32Array(glintAnchors.length);
  const glintPower = new Float32Array(glintAnchors.length);
  glintAnchors.forEach((g, i) => {
    glintPos.set(g.position, i * 3);
    glintSize[i] = g.size;
    glintPhase[i] = i * 1.73 + ((i * 37) % 7);
    glintPower[i] = g.power;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(glintPos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(glintSize, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(glintPhase, 1));
  geo.setAttribute('aPower', new THREE.BufferAttribute(glintPower, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: GLINT_VERT,
    fragmentShader: GLINT_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 7;
  points.name = 'world-glints';
  scene.add(points);
  return {
    update(time: number): void {
      mat.uniforms.uTime!.value = time;
    },
    dispose(): void {
      points.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}
