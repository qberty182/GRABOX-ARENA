import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapDefinition } from '../data/types';
import { puddleRipples } from '../data/maps/harbor-01/overcast-dressing-anchors';

/**
 * Mörkt, lätt krusat hav norr om kajen, en regnig fontändamm och diskreta pöl-ringar.
 * Tunna ShaderMaterial-plan med Three:s FogExp2-chunks – inga reflektionstargets, inga nya ljus.
 */

export interface OvercastWater {
  readonly group: THREE.Group;
  update(time: number): void;
  dispose(): void;
}

const WATER_VERT = [
  'varying vec3 vWorld;',
  'varying vec3 vView;',
  'varying vec2 vUv;',
  '#include <common>',
  '#include <fog_pars_vertex>',
  'void main() {',
  '  vec4 world = modelMatrix * vec4(position, 1.0);',
  '  vWorld = world.xyz;',
  '  vView = cameraPosition - world.xyz;',
  '  vUv = uv;',
  '  vec4 mvPosition = viewMatrix * world;',
  '  gl_Position = projectionMatrix * mvPosition;',
  '  #include <fog_vertex>',
  '}',
].join('\n');

const SEA_FRAG = [
  'uniform float uTime;',
  'uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSkyLow; uniform vec3 uSkyHigh; uniform vec3 uWarm; uniform vec3 uFoam;',
  'varying vec3 vWorld; varying vec3 vView;',
  '#include <common>',
  '#include <fog_pars_fragment>',
  'float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
  'float vnoise(vec2 p) {',
  '  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);',
  '}',
  'float fbm(vec2 p) {',
  '  float v = 0.0; float a = 0.5;',
  '  for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; }',
  '  return v;',
  '}',
  'float swell(vec2 p) {',
  '  float t = uTime;',
  '  float h = sin(dot(p, vec2(0.11, 0.07)) + t * 0.36) * 0.55;',
  '  h += sin(dot(p, vec2(-0.19, 0.16)) + t * 0.52 + 1.7) * 0.30;',
  '  h += (fbm(p * 0.34 + vec2(t * 0.045, t * 0.028)) - 0.5) * 1.15;',
  '  h += (fbm(p * 1.25 + vec2(-t * 0.09, t * 0.07)) - 0.5) * 0.42;',
  '  return h;',
  '}',
  'void main() {',
  '  vec2 p = vWorld.xz;',
  '  float eps = 0.35;',
  '  float h0 = swell(p);',
  '  float hx = swell(p + vec2(eps, 0.0));',
  '  float hz = swell(p + vec2(0.0, eps));',
  '  vec3 n = normalize(vec3(-(hx - h0) * 1.5, 1.0, -(hz - h0) * 1.5));',
  '  vec3 v = normalize(vView);',
  '  float fres = 0.025 + 0.975 * pow(clamp(1.0 - max(dot(n, v), 0.0), 0.0, 1.0), 5.0);',
  '  vec3 r = reflect(-v, n);',
  '  vec3 refl = mix(uSkyLow, uSkyHigh, smoothstep(0.02, 0.55, clamp(r.y, 0.0, 1.0)));',
  '  float patches = fbm(p * 0.075 + vec2(uTime * 0.012, 0.0));',
  '  vec3 deep = mix(uDeep, uShallow, smoothstep(0.35, 0.72, patches));',
  '  deep *= 0.82 + 0.36 * fbm(p * 0.42 - vec2(0.0, uTime * 0.03));',
  '  vec3 col = mix(deep, refl, clamp(fres * 0.86 + 0.06, 0.0, 0.86));',
  '  // Warm sodium reflection from the quay: a muted band with shimmering ripples.',
  '  float bandZ = smoothstep(-74.0, -51.0, vWorld.z);',
  '  float bandX = smoothstep(-34.0, -8.0, vWorld.x) * (1.0 - smoothstep(34.0, 52.0, vWorld.x));',
  '  float glint = pow(clamp(fbm(vec2(p.x * 0.9 + uTime * 0.1, p.y * 2.1 - uTime * 0.16)) * 1.5 - 0.28, 0.0, 1.0), 3.0);',
  '  float chop = pow(clamp(1.0 - abs(n.x) * 2.4 - abs(n.z) * 1.2, 0.0, 1.0), 2.0);',
  '  col += uWarm * bandZ * bandX * (0.1 + glint * 0.55) * (0.35 + chop * 0.65) * 0.6;',
  '  // Foam edge against the quay wall.',
  '  float shore = smoothstep(-51.7, -50.1, vWorld.z) * (0.65 + 0.35 * smoothstep(-30.0, 30.0, vWorld.x));',
  '  float foam = shore * smoothstep(0.42, 0.8, fbm(vec2(vWorld.x * 0.75 + uTime * 0.07, vWorld.z * 2.4 - uTime * 0.11)));',
  '  col = mix(col, uFoam, clamp(foam * 0.62, 0.0, 0.62));',
  '  gl_FragColor = vec4(col, 1.0);',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '  #include <fog_fragment>',
  '}',
].join('\n');

const PARK_FRAG = [
  'uniform float uTime;',
  'uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uRipple; uniform vec3 uWarm;',
  'varying vec3 vWorld; varying vec3 vView;',
  '#include <common>',
  '#include <fog_pars_fragment>',
  'float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
  'float vnoise(vec2 p) {',
  '  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);',
  '}',
  'float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 3; i++) { v += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 2.3; a *= 0.5; } return v; }',
  'float ripples(vec2 p, float t) {',
  '  float h = sin(p.x * 6.3 + t * 1.6) * 0.5 + sin(p.y * 7.1 - t * 1.3 + 1.2) * 0.4 + sin((p.x + p.y) * 9.0 + t * 2.1) * 0.25;',
  '  return h;',
  '}',
  'float raindrops(vec2 p, float t) {',
  '  float acc = 0.0;',
  '  for (int l = 0; l < 2; l++) {',
  '    vec2 q = p * (0.95 + float(l) * 0.85) + vec2(float(l) * 3.7, float(l) * 1.9);',
  '    vec2 c = floor(q); vec2 f = fract(q);',
  '    float h = hash21(c + float(l) * 7.1);',
  '    vec2 center = vec2(hash21(c + 1.3), hash21(c + 4.7)) * 0.6 + 0.2;',
  '    float phase = fract(t * (0.5 + 0.28 * h) + h * 5.0);',
  '    float r = phase * 0.46;',
  '    float d = length(f - center);',
  '    float ring = smoothstep(0.036, 0.0, abs(d - r)) + 0.42 * smoothstep(0.024, 0.0, abs(d - r * 0.58));',
  '    acc += ring * pow(1.0 - phase, 1.9);',
  '  }',
  '  return acc;',
  '}',
  'void main() {',
  '  vec2 p = vWorld.xz;',
  '  float e = 0.04;',
  '  float h0 = ripples(p, uTime);',
  '  vec3 n = normalize(vec3(-(ripples(p + vec2(e, 0.0), uTime) - h0) * 0.9, 1.0, -(ripples(p + vec2(0.0, e), uTime) - h0) * 0.9));',
  '  vec3 v = normalize(vView);',
  '  float fres = 0.03 + 0.97 * pow(clamp(1.0 - max(dot(n, v), 0.0), 0.0, 1.0), 4.0);',
  '  float cloudy = fbm(p * 0.55 + vec2(uTime * 0.03, 0.0));',
  '  vec3 deep = mix(uDeep, uShallow, 0.3 + 0.5 * cloudy);',
  '  vec3 col = mix(deep, uSky, clamp(fres * 0.3 + 0.02, 0.0, 0.24));',
  '  float rings = raindrops(p, uTime);',
  '  col += uRipple * rings * 0.1;',
  '  col += uWarm * (0.008 + 0.008 * cloudy) * (0.5 + 0.5 * fres);',
  '  gl_FragColor = vec4(col, 1.0);',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '  #include <fog_fragment>',
  '}',
].join('\n');

const PUDDLE_FRAG = [
  'uniform float uTime;',
  'uniform vec3 uSky; uniform vec3 uDark;',
  'varying vec2 vUv; varying vec3 vWorld; varying vec3 vView;',
  '#include <common>',
  '#include <fog_pars_fragment>',
  'float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
  'float vnoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y); }',
  'float raindrops(vec2 p, float t) {',
  '  float acc = 0.0;',
  '  for (int l = 0; l < 2; l++) {',
  '    vec2 q = p * (2.3 + float(l) * 1.5) + vec2(float(l) * 2.3, float(l) * 1.1);',
  '    vec2 c = floor(q); vec2 f = fract(q);',
  '    float h = hash21(c + float(l) * 5.3);',
  '    vec2 center = vec2(hash21(c + 1.7), hash21(c + 4.1)) * 0.6 + 0.2;',
  '    float phase = fract(t * (0.55 + 0.3 * h) + h * 5.0);',
  '    float r = phase * 0.46;',
  '    float d = length(f - center);',
  '    acc += (smoothstep(0.05, 0.0, abs(d - r)) + 0.5 * smoothstep(0.034, 0.0, abs(d - r * 0.58))) * pow(1.0 - phase, 1.8);',
  '  }',
  '  return acc;',
  '}',
  'void main() {',
  '  float r = length(vUv * 2.0 - 1.0);',
  '  float edge = 1.0 - smoothstep(0.5, 1.0, r);',
  '  if (edge <= 0.002) discard;',
  '  float n = vnoise(vWorld.xz * 1.6 + vec2(uTime * 0.1, 0.0));',
  '  float rip = raindrops(vWorld.xz, uTime);',
  '  vec3 col = mix(uDark, uSky, 0.3 + 0.24 * n) + vec3(0.72, 0.8, 0.85) * rip * 0.38;',
  '  float alpha = edge * (0.2 + 0.12 * n + rip * 0.32);',
  '  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.56));',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '  #include <fog_fragment>',
  '}',
].join('\n');

/** Delade fog-uniformer + tidsstyrning för en ShaderMaterial-plan. */
function shaderMaterial(fragmentShader: string, extra: Record<string, { value: unknown }>, transparent = false): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    { uTime: { value: 0 } },
    extra,
  ]) as Record<string, THREE.IUniform>;
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: WATER_VERT,
    fragmentShader,
    transparent,
    depthWrite: !transparent,
    fog: true,
    toneMapped: true,
  });
}

export function createOvercastWater(scene: THREE.Scene, map: MapDefinition): OvercastWater {
  const group = new THREE.Group();
  group.name = 'overcast-water';
  if (map.id !== 'harbor-01') {
    return { group, update(): void { /* inget vattenlager på denna karta */ }, dispose(): void { group.clear(); } };
  }
  const theme = map.theme;
  const water = new THREE.Color(theme.finishColors?.water ?? 0x22343c);
  const skyLow = new THREE.Color(theme.skyHorizon);
  const skyHigh = new THREE.Color(theme.skyTop);
  const warm = new THREE.Color(theme.accent);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.ShaderMaterial[] = [];
  // --- Havet: 360 × 170 m plan från z = −50 till −220, y = −0.6 --------------
  const seaGeo = new THREE.PlaneGeometry(360, 170);
  seaGeo.rotateX(-Math.PI / 2);
  seaGeo.translate(0, -0.6, -135);
  geometries.push(seaGeo);
  const seaMat = shaderMaterial(SEA_FRAG, {
    uDeep: { value: water.clone().multiplyScalar(0.62) },
    uShallow: { value: water.clone().lerp(new THREE.Color(0x4c6370), 0.42) },
    uSkyLow: { value: skyLow.clone().multiplyScalar(0.82) },
    uSkyHigh: { value: skyHigh.clone().multiplyScalar(0.8) },
    uWarm: { value: warm.clone() },
    uFoam: { value: new THREE.Color(0xb6c2c4) },
  });
  materials.push(seaMat);
  const sea = new THREE.Mesh(seaGeo, seaMat);
  sea.name = 'overcast-water:sea';
  sea.renderOrder = -2;
  sea.matrixAutoUpdate = false;
  group.add(sea);
  // --- Fontändammen: 5.18 m plan 6 mm över den statiska vattenytan -----------
  const poolGeo = new THREE.PlaneGeometry(5.18, 5.18);
  poolGeo.rotateX(-Math.PI / 2);
  poolGeo.translate(0, 0.656, 0);
  geometries.push(poolGeo);
  const poolMat = shaderMaterial(PARK_FRAG, {
    uDeep: { value: new THREE.Color(0x081016) },
    uShallow: { value: water.clone().lerp(new THREE.Color(0x2a4149), 0.3) },
    uSky: { value: skyLow.clone().multiplyScalar(0.3) },
    uRipple: { value: new THREE.Color(0xa9bdc5) },
    uWarm: { value: warm.clone() },
  });
  materials.push(poolMat);
  const pool = new THREE.Mesh(poolGeo, poolMat);
  pool.name = 'overcast-water:fountain';
  pool.receiveShadow = false;
  pool.renderOrder = 1;
  pool.matrixAutoUpdate = false;
  group.add(pool);
  // --- Diskreta regnrings-plan på tre stora våta partier ----------------------
  const puddleGeos: THREE.BufferGeometry[] = [];
  for (const p of puddleRipples) {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.scale(p.radiusX * 2, 1, p.radiusZ * 2);
    geo.translate(p.x, 0.012, p.z);
    puddleGeos.push(geo);
  }
  const puddleGeo = mergeGeometries(puddleGeos, false);
  for (const geo of puddleGeos) geo.dispose();
  if (puddleGeo) {
    puddleGeo.computeBoundingSphere();
    geometries.push(puddleGeo);
    const puddleMat = shaderMaterial(
      PUDDLE_FRAG,
      {
        uSky: { value: skyLow.clone().multiplyScalar(0.56) },
        uDark: { value: new THREE.Color(0x12181c) },
      },
      true,
    );
    puddleMat.depthWrite = false;
    puddleMat.blending = THREE.NormalBlending;
    materials.push(puddleMat);
    const puddles = new THREE.Mesh(puddleGeo, puddleMat);
    puddles.name = 'overcast-water:puddle-ripples';
    puddles.renderOrder = 1;
    puddles.matrixAutoUpdate = false;
    group.add(puddles);
  }

  scene.add(group);
  return {
    group,
    update(time: number): void {
      for (const mat of materials) {
        const uniform = mat.uniforms.uTime;
        if (uniform) uniform.value = time;
      }
    },
    dispose(): void {
      group.removeFromParent();
      group.clear();
      for (const geo of geometries) geo.dispose();
      geometries.length = 0;
      for (const mat of materials) mat.dispose();
      materials.length = 0;
    },
  };
}
