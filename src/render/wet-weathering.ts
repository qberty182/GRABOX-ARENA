import * as THREE from 'three';
import type { FinishKind, SurfaceKind } from '../data/types';

/**
 * GRÅBOX — regnvåt övercast: litet onBeforeCompile-lager på världsmaterialen.
 *
 * Allt arbetar i världskoordinater eftersom map-builder bakar in positionerna
 * i den mergerade geometrin. Lagret ger:
 *  - en mörk, blank fuktrand nära marken (y < ~1,4–1,7 m) med ojämn, brusig kant
 *    och tunna regnränder som klättrar högre upp,
 *  - en DISTINKT lägre kontaktzon (~0.8–1.0 m) längst ned vid väggar, containrar
 *    och props: kallt, mörkt tidvattenband med brusig kant, rivuleter och
 *    stänkfläckar, starkast för container*-finisherna,
 *  - kallt damm/alg-grå som rinner nedför väggar och samlas i fogar,
 *  - subtil rost på metall, containrar och målade ytor (rostfärg + matt,
 *    icke-metallisk yta), mest nära marken.
 *
 * Patchade chunkar: `common` (vertex + fragment), `begin_vertex`,
 * `map_fragment`, `roughnessmap_fragment` och `metalnessmap_fragment`.
 * Programcachen delas mellan alla material; värdena skickas som
 * per-material-uniforms (uWetDamp, uWetDampHeight, uWetRust, uWetGrime,
 * uWetSeed, uWetContact, uWetContactHeight) via onBeforeCompile.
 */

export interface WetWeatheringOptions {
  /** Styrka på den mörka, blanka fuktranden nära marken (0–1). */
  damp?: number;
  /** Hur högt fuktranden når i världsmeter. */
  dampHeight?: number;
  /** Mängd rostfläckar/ränder (endast metall, containrar, målade ytor). */
  rust?: number;
  /** Kallt damm/alg-grå-nyans som rinner nedför väggar och samlas i fogar. */
  grime?: number;
  /** Fasförskjutning så att intilliggande material inte får samma fläckar. */
  seed?: number;
  /** Styrka på den lägre, mörka kontakt-/stänkzonen (0–1). Standard: samma som damp. */
  contact?: number;
  /** Kontaktzonens höjd i världsmeter (≈0.8–1.0). Standard: 0.95. */
  contactHeight?: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/**
 * Kalibrerade kontakt-/fuktvärden (v2). Den kalla kontaktzonen längst ned
 * multiplicerar diffusfärgen med `dampTint * contactTint` (via respektive
 * styrka): för containrar (damp 1, contact 1) blir slutresultatet ungefär
 * (0.30, 0.36, 0.42) – en tydlig, kall, blöt fot. `contactRoughness` håller
 * zonen blank (0.2–0.3) så att den mulna himlen speglas i basen.
 */
export const WET_CONTACT_TUNING = {
  /** Kall färg för den allmänna fuktranden (multipliceras in). */
  dampTint: [0.53, 0.58, 0.63],
  /** Kall färg för den lägre kontakt-/stänkzonen (multipliceras in). */
  contactTint: [0.51, 0.57, 0.62],
  dampStrength: 0.92,
  contactStrength: 0.95,
  /** Standardhöjd för kontaktzonen i meter (0.8–1.0). */
  contactHeight: 0.95,
  /** Roughness i den blöta kontaktzonen (0.2–0.3). */
  contactRoughness: 0.24,
  /** Roughness i den allmänna fuktranden. */
  dampRoughness: 0.28,
} as const;

const glslVec3 = (c: readonly [number, number, number]): string => `vec3(${c[0].toFixed(2)}, ${c[1].toFixed(2)}, ${c[2].toFixed(2)})`;

/**
 * Rader som injiceras i MeshStandardMaterials fragment-shader. Alla värden är
 * världskoordinater; fuktranden följer marknivån (y ≈ 0) och blir blank i låg
 * roughness så att den mulna himlen speglas i basen av väggar och lådor.
 */
const WET_FRAGMENT_PARS = /* glsl */ `
varying vec3 vWetWorld;
uniform float uWetDamp;
uniform float uWetDampHeight;
uniform float uWetRust;
uniform float uWetGrime;
uniform float uWetSeed;
uniform float uWetContact;
uniform float uWetContactHeight;

float wetHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float wetNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = wetHash(i);
  float n100 = wetHash(i + vec3(1.0, 0.0, 0.0));
  float n010 = wetHash(i + vec3(0.0, 1.0, 0.0));
  float n110 = wetHash(i + vec3(1.0, 1.0, 0.0));
  float n001 = wetHash(i + vec3(0.0, 0.0, 1.0));
  float n101 = wetHash(i + vec3(1.0, 0.0, 1.0));
  float n011 = wetHash(i + vec3(0.0, 1.0, 1.0));
  float n111 = wetHash(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float wetFbm(vec3 p) {
  float v = wetNoise(p) * 0.56;
  v += wetNoise(p * 2.07 + vec3(5.3, 1.9, 8.1)) * 0.29;
  v += wetNoise(p * 4.11 + vec3(1.3, 7.7, 3.1)) * 0.15;
  return v;
}
`;

/** Räknar ut fukt/rost/grime och applicerar på diffuseColor (efter map_fragment). */
const WET_COLOR = /* glsl */ `
vec3 wetPos = vWetWorld;
float wetBandNoise = wetFbm(vec3(wetPos.x * 0.85, wetPos.y * 0.55, wetPos.z * 0.85) + vec3(1.7, 4.3, 9.1));
float wetBand = 1.0 - smoothstep(0.02, uWetDampHeight, wetPos.y + (wetBandNoise - 0.5) * 0.75);
float wetDripNoise = wetNoise(vec3(wetPos.x * 2.7, wetPos.y * 0.3, wetPos.z * 2.7) + vec3(3.1, 0.0, 7.7));
float wetDrip = smoothstep(0.55, 0.86, wetDripNoise) * (1.0 - smoothstep(0.5, uWetDampHeight * 2.6 + 1.0, wetPos.y)) * 0.6;
float wetDamp = clamp(wetBand + wetDrip, 0.0, 1.0) * uWetDamp;
// Distinct lower contact/splash zone: a cold, dark tide line at the foot of
// walls and containers, with a noisy edge, rivulets and spatter speckles.
float wetContactNoise = wetFbm(vec3(wetPos.x * 0.92, wetPos.y * 0.6, wetPos.z * 0.92) + vec3(6.3, 2.4, 8.7));
float wetTide = wetPos.y + (wetContactNoise - 0.5) * 0.62;
float wetContactBand = 1.0 - smoothstep(0.02, uWetContactHeight, wetTide);
float wetSplashNoise = wetNoise(vec3(wetPos.x * 5.4, wetPos.y * 4.4, wetPos.z * 5.4) + vec3(1.9, 0.7, 4.3));
float wetSplash = smoothstep(0.6, 0.88, wetSplashNoise) * (1.0 - smoothstep(uWetContactHeight * 0.85, uWetContactHeight * 1.8, wetPos.y)) * 0.55;
float wetContactRun = smoothstep(0.56, 0.86, wetDripNoise) * (1.0 - smoothstep(0.35, uWetContactHeight * 1.6, wetPos.y)) * 0.45;
float wetContact = clamp(wetContactBand + wetSplash + wetContactRun, 0.0, 1.0) * uWetContact;
float wetGrimeNoise = wetFbm(vec3(wetPos.x * 0.62, wetPos.y * 0.3, wetPos.z * 0.62) + vec3(11.3, 2.7, 5.9));
float wetGrimeRun = wetNoise(vec3(wetPos.x * 2.1, wetPos.y * 0.24, wetPos.z * 2.1) + vec3(7.3, 1.1, 2.9));
float wetGrime = clamp(
  smoothstep(0.46, 0.78, wetGrimeNoise) * 0.72 +
  smoothstep(0.6, 0.9, wetGrimeRun) * 0.5 * (1.0 - smoothstep(0.4, 4.4, wetPos.y)),
  0.0, 1.0
) * uWetGrime;
float wetRustNoise = wetFbm(vec3(wetPos.x * 1.45, wetPos.y * 0.9, wetPos.z * 1.45) + vec3(uWetSeed, 4.2, 7.9));
float wetRustRun = wetNoise(vec3(wetPos.x * 4.2, wetPos.y * 0.32, wetPos.z * 4.2) + vec3(2.3, 5.1, 8.7));
float wetRust = smoothstep(0.55, 0.84, wetRustNoise + 0.14 * wetBand + 0.08 * wetDrip) * uWetRust;
wetRust = clamp(wetRust + smoothstep(0.7, 0.9, wetRustRun) * (1.0 - smoothstep(0.2, 2.4, wetPos.y)) * uWetRust * 0.45, 0.0, 1.0);
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.67, 0.69), wetGrime * 0.75);
vec3 wetRustTint = mix(vec3(0.21, 0.082, 0.034), vec3(0.36, 0.16, 0.06), wetNoise(wetPos * 5.3 + vec3(0.7, 3.1, 5.9)));
diffuseColor.rgb = mix(diffuseColor.rgb, wetRustTint, wetRust * 0.78);
diffuseColor.rgb *= mix(vec3(1.0), ${glslVec3(WET_CONTACT_TUNING.dampTint)}, wetDamp * ${WET_CONTACT_TUNING.dampStrength.toFixed(2)});
diffuseColor.rgb *= mix(vec3(1.0), ${glslVec3(WET_CONTACT_TUNING.contactTint)}, wetContact * ${WET_CONTACT_TUNING.contactStrength.toFixed(2)});
`;

/** Blöta partier (fuktrand + kontaktzon) blir blanka; rost är matt dielectric. */
const WET_ROUGHNESS = /* glsl */ `
roughnessFactor = mix(roughnessFactor, min(roughnessFactor, ${WET_CONTACT_TUNING.dampRoughness.toFixed(2)}), wetDamp * 0.85);
roughnessFactor = mix(roughnessFactor, min(roughnessFactor, ${WET_CONTACT_TUNING.contactRoughness.toFixed(2)}), wetContact * 0.92);
roughnessFactor = mix(roughnessFactor, 0.86, wetRust * 0.85);
roughnessFactor = clamp(roughnessFactor, 0.04, 1.0);
`;

/** Rost leder inte längre; metallglansen tonas ned där den biter. */
const WET_METALNESS = /* glsl */ `
metalnessFactor = mix(metalnessFactor, 0.08, wetRust * 0.9);
`;

/**
 * Patchar ett MeshStandardMaterial med fuktrand, kontaktzon, grime och rost.
 * Använder onBeforeCompile och patchar chunkarna `common` (vertex + fragment),
 * `begin_vertex`, `map_fragment`, `roughnessmap_fragment` och
 * `metalnessmap_fragment`. Programcachen delas mellan alla material; värdena
 * skickas som per-material-uniforms.
 */
export function applyWetWeathering(material: THREE.MeshStandardMaterial, options: WetWeatheringOptions = {}): void {
  const damp = clamp01(options.damp ?? 0);
  const rust = clamp01(options.rust ?? 0);
  const grime = clamp01(options.grime ?? 0);
  const contact = clamp01(options.contact ?? damp);
  if (damp <= 0 && rust <= 0 && grime <= 0 && contact <= 0) return;
  const values = {
    uWetDamp: { value: damp },
    uWetDampHeight: { value: Math.max(0.25, options.dampHeight ?? 1.4) },
    uWetRust: { value: rust },
    uWetGrime: { value: grime },
    uWetSeed: { value: options.seed ?? 0 },
    uWetContact: { value: contact },
    uWetContactHeight: { value: Math.max(0.25, options.contactHeight ?? WET_CONTACT_TUNING.contactHeight) },
  };
  material.onBeforeCompile = (shader) => {
    if (
      !shader.vertexShader.includes('#include <begin_vertex>') ||
      !shader.fragmentShader.includes('#include <map_fragment>') ||
      !shader.fragmentShader.includes('#include <roughnessmap_fragment>')
    ) {
      return;
    }
    Object.assign(shader.uniforms, values);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWetWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvWetWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${WET_FRAGMENT_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${WET_COLOR}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${WET_ROUGHNESS}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${WET_METALNESS}`);
  };
  material.customProgramCacheKey = () => 'grabox-wet-weathering-v2';
  material.needsUpdate = true;
}

/** Fuktrand/kontaktzon/rost/grime per surface-typ (världsmaterialen i MaterialLibrary). */
export const SURFACE_WET_WEATHERING: Record<SurfaceKind, WetWeatheringOptions> = {
  concrete: { damp: 0.96, dampHeight: 1.7, contact: 0.88, contactHeight: 0.92, grime: 0.66, seed: 1.3 },
  dark: { damp: 0.96, dampHeight: 1.45, contact: 0.92, contactHeight: 0.95, rust: 0.42, grime: 0.48, seed: 4.1 },
  metal: { damp: 0.86, dampHeight: 1.35, contact: 0.82, contactHeight: 0.9, rust: 0.36, grime: 0.32, seed: 7.7 },
  grate: { damp: 1.0, dampHeight: 1.2, contact: 0.95, contactHeight: 0.88, rust: 0.55, grime: 0.4, seed: 2.9 },
  hazard: { damp: 0.9, dampHeight: 1.15, contact: 0.86, contactHeight: 0.88, rust: 0.24, grime: 0.44, seed: 6.3 },
};

/** Fuktrand/kontaktzon/rost/grime per finish-typ. Glas, vatten, flaggor och markiser lämnas orörda. */
export const FINISH_WET_WEATHERING: Partial<Record<FinishKind, WetWeatheringOptions>> = {
  brick: { damp: 0.96, dampHeight: 1.7, contact: 0.84, contactHeight: 0.94, grime: 0.66, seed: 2.2 },
  plaster: { damp: 0.96, dampHeight: 1.7, contact: 0.88, contactHeight: 0.96, grime: 0.72, seed: 5.4 },
  stone: { damp: 0.96, dampHeight: 1.6, contact: 0.84, contactHeight: 0.92, grime: 0.58, seed: 8.8 },
  trimStone: { damp: 0.95, dampHeight: 1.5, contact: 0.82, contactHeight: 0.92, grime: 0.54, seed: 3.6 },
  white: { damp: 0.9, dampHeight: 1.5, contact: 0.84, contactHeight: 0.94, rust: 0.14, grime: 0.56, seed: 9.2 },
  teal: { damp: 0.9, dampHeight: 1.5, contact: 0.84, contactHeight: 0.94, rust: 0.2, grime: 0.54, seed: 1.9 },
  red: { damp: 0.9, dampHeight: 1.5, contact: 0.84, contactHeight: 0.94, rust: 0.22, grime: 0.54, seed: 6.8 },
  ochre: { damp: 0.9, dampHeight: 1.5, contact: 0.84, contactHeight: 0.94, rust: 0.18, grime: 0.54, seed: 4.4 },
  wood: { damp: 0.95, dampHeight: 1.45, contact: 0.84, contactHeight: 0.9, grime: 0.56, seed: 7.1 },
  bark: { damp: 0.85, dampHeight: 1.25, contact: 0.6, contactHeight: 0.8, grime: 0.45, seed: 2.6 },
  slate: { damp: 0.8, dampHeight: 2.4, contact: 0.55, contactHeight: 0.85, rust: 0.18, grime: 0.48, seed: 5.9 },
  tile: { damp: 0.8, dampHeight: 2.2, contact: 0.5, contactHeight: 0.85, rust: 0.16, grime: 0.46, seed: 8.1 },
  roofMetal: { damp: 0.4, dampHeight: 1.5, contact: 0.28, contactHeight: 0.8, rust: 0.48, grime: 0.42, seed: 3.3 },
  copper: { damp: 0.72, dampHeight: 1.45, contact: 0.62, contactHeight: 0.88, rust: 0.14, grime: 0.5, seed: 9.6 },
  iron: { damp: 0.9, dampHeight: 1.4, contact: 0.86, contactHeight: 0.92, rust: 0.62, grime: 0.42, seed: 4.8 },
  bronze: { damp: 0.86, dampHeight: 1.4, contact: 0.82, contactHeight: 0.9, rust: 0.46, grime: 0.46, seed: 7.4 },
  containerRed: { damp: 1.0, dampHeight: 1.0, contact: 1.0, contactHeight: 0.95, rust: 0.64, grime: 0.72, seed: 1.5 },
  containerTeal: { damp: 1.0, dampHeight: 1.0, contact: 1.0, contactHeight: 0.95, rust: 0.58, grime: 0.72, seed: 5.2 },
  containerOchre: { damp: 1.0, dampHeight: 1.0, contact: 1.0, contactHeight: 0.95, rust: 0.62, grime: 0.72, seed: 8.4 },
  containerBlue: { damp: 1.0, dampHeight: 1.0, contact: 1.0, contactHeight: 0.95, rust: 0.56, grime: 0.72, seed: 2.8 },
  foliage: { damp: 0, rust: 0, grime: 0.35, seed: 6.1 },
};
