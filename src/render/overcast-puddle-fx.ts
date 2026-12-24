/**
 * GRÅBOX — pölarnas våta glans och regnringar (overcast).
 *
 * Egen liten modul så att overcast-water.ts håller sig under 300 rader.
 * PUDDLE_FRAG ritar en mörk, kall vattenkropp med:
 *  - himmelsreflex som blir starkare i betraktningsvinkel (fresnel-liknande),
 *  - mjuka, ljusa regnringar från samma räknare som förut,
 *  - diskreta varma natriumglittar och en mjuk, mörk kant mot asfalten.
 * Planen är transparent, tonmappad och dimmad med Three:s FogExp2-chunks.
 */

/** Kalibrerade glansvärden för pöl-överlägget (delas av shadern och testerna). */
export const PUDDLE_GLOSS = {
  /** Högsta alfa i pölens mitt (var 0.56). */
  peakAlpha: 0.78,
  /** Grundalfa i vattenkroppen (var 0.2). */
  baseAlpha: 0.26,
  /** Tak för hur mycket himmelsreflexen får dominera (var ~0.54). */
  skyMixMax: 0.82,
  /** Vikt för regnringarna (var 0.32). */
  rippleGain: 0.38,
  /** Vikt för de varma natriumglittarna. */
  warmGlintGain: 0.5,
} as const;

export const PUDDLE_FRAG = [
  'uniform float uTime;',
  'uniform vec3 uSky; uniform vec3 uDark; uniform vec3 uWarm;',
  'varying vec2 vUv; varying vec3 vWorld; varying vec3 vView;',
  '#include <common>',
  '#include <fog_pars_fragment>',
  'float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
  'float vnoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y); }',
  'float puddleFbm(vec2 p) {',
  '  float v = 0.0; float a = 0.5;',
  '  for (int i = 0; i < 3; i++) { v += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 2.3; a *= 0.5; }',
  '  return v;',
  '}',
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
  '  vec3 viewDir = normalize(vView);',
  '  float graze = pow(clamp(1.0 - viewDir.y, 0.0, 1.0), 1.6);',
  '  float n = vnoise(vWorld.xz * 1.6 + vec2(uTime * 0.1, 0.0));',
  '  float swell = puddleFbm(vWorld.xz * 0.8 + vec2(uTime * 0.06, 0.0));',
  '  float rip = raindrops(vWorld.xz, uTime);',
  '  vec3 body = uDark * (0.82 + 0.42 * n);',
  `  float skyMix = clamp(0.16 + 0.26 * n + 0.44 * graze + 0.12 * swell, 0.0, ${PUDDLE_GLOSS.skyMixMax.toFixed(2)});`,
  '  vec3 col = mix(body, uSky, skyMix);',
  '  col += uSky * (0.05 + 0.12 * graze) * swell;',
  '  // Soft dark rim that seats the water in the wet asphalt.',
  '  float rim = smoothstep(0.6, 0.98, r);',
  '  col = mix(col, uDark * 0.55, rim * 0.8);',
  '  // Cool rain rings, then small warm sodium glints on the ripple crests.',
  '  col += vec3(0.72, 0.8, 0.85) * rip * (0.34 + 0.16 * graze);',
  '  float glintNoise = puddleFbm(vWorld.xz * 4.4 + vec2(-uTime * 0.17, uTime * 0.09));',
  '  float glint = pow(clamp(glintNoise * 1.7 - 0.74, 0.0, 1.0), 2.0) * (0.35 + 0.65 * graze);',
  `  col += uWarm * glint * ${PUDDLE_GLOSS.warmGlintGain.toFixed(2)};`,
  '  col += uWarm * rip * 0.05;',
  `  float alpha = edge * (${PUDDLE_GLOSS.baseAlpha.toFixed(2)} + 0.14 * n + rip * ${PUDDLE_GLOSS.rippleGain.toFixed(2)} + 0.1 * graze + 0.08 * rim);`,
  `  gl_FragColor = vec4(col, clamp(alpha, 0.0, ${PUDDLE_GLOSS.peakAlpha.toFixed(2)}));`,
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '  #include <fog_fragment>',
  '}',
].join('\n');
