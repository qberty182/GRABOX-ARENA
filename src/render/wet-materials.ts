import * as THREE from 'three';
import type { FinishKind, SurfaceKind } from '../data/types';
import { ctx2d, makeCanvas, tileFbm } from './paint-kit';

/**
 * GRÅBOX — regnvåt övercast-materialpass: ytkartor och färggradering.
 *
 * Modulen äger:
 *  1. Tilebara "våt-roughness"-kartor (multiplikatorer: torrt ≈ 0,95–1,0,
 *     genomblött ≈ 0,28–0,42) så att betong, plåt, galler och fasader får
 *     tydliga blanka partier mot matta.
 *  2. En kall färggradering av Poly Havens varma CC0-diffusmappar så att den
 *     mulet nordiska tonen håller även efter att de laddats in.
 *  3. Sammanslagning av PH-roughness + våtmultiplikator i världsskala.
 *
 * Själva onBeforeCompile-lagret (fuktrand, grime, rost) bor i wet-weathering.ts
 * och re-exporteras härifrån så att materialbiblioteket har en enda ingång.
 */

export {
  applyWetWeathering,
  FINISH_WET_WEATHERING,
  SURFACE_WET_WEATHERING,
  type WetWeatheringOptions,
} from './wet-weathering';

export type WetRoughnessRole =
  | 'concrete'
  | 'dark'
  | 'metal'
  | 'grate'
  | 'hazard'
  | 'masonry'
  | 'wood'
  | 'paintedMetal'
  | 'crate';

export interface WetRoughnessOptions {
  seed: number;
  /** Multiplier i torra partier (≈ 0,95–1,0). */
  dry: number;
  /** Multiplier i genomblöta partier (≈ 0,28–0,45). */
  wet: number;
  /** Hur stor del av kakan som läses som våt (0–1). */
  coverage: number;
  /** 0 = runda pölar, 1 = långa vertikala ränder (regnvatten som rinner). */
  streak?: number;
  /** Kantlängd i pixlar för den målade kartan. */
  size?: number;
}

export const WET_ROUGHNESS_RECIPES: Record<WetRoughnessRole, WetRoughnessOptions> = {
  concrete: { seed: 811, dry: 0.98, wet: 0.34, coverage: 0.48, streak: 0.35 },
  dark: { seed: 823, dry: 0.96, wet: 0.3, coverage: 0.52, streak: 0.5 },
  metal: { seed: 837, dry: 0.95, wet: 0.28, coverage: 0.44, streak: 0.3 },
  grate: { seed: 849, dry: 0.97, wet: 0.34, coverage: 0.5, streak: 0.35 },
  hazard: { seed: 859, dry: 0.96, wet: 0.4, coverage: 0.42, streak: 0.25 },
  masonry: { seed: 877, dry: 0.99, wet: 0.42, coverage: 0.46, streak: 0.55 },
  wood: { seed: 887, dry: 0.96, wet: 0.38, coverage: 0.48, streak: 0.55 },
  paintedMetal: { seed: 907, dry: 0.94, wet: 0.3, coverage: 0.5, streak: 0.4 },
  crate: { seed: 919, dry: 0.95, wet: 0.38, coverage: 0.44, streak: 0.3 },
};

/** Antal världsmeter som en våt-kaka täcker (större = lugnare, mindre upprepning). */
export const WET_ROUGHNESS_SPAN: Record<WetRoughnessRole, number> = {
  concrete: 11,
  dark: 9,
  metal: 7,
  grate: 6,
  hazard: 5,
  masonry: 10,
  wood: 7,
  paintedMetal: 9,
  crate: 6,
};

export const SURFACE_WET_ROLE: Record<SurfaceKind, WetRoughnessRole> = {
  concrete: 'concrete',
  dark: 'dark',
  metal: 'metal',
  grate: 'grate',
  hazard: 'hazard',
};

export const FINISH_WET_ROLE: Partial<Record<FinishKind, WetRoughnessRole>> = {
  brick: 'masonry',
  plaster: 'masonry',
  stone: 'masonry',
  trimStone: 'masonry',
  white: 'masonry',
  teal: 'masonry',
  red: 'masonry',
  ochre: 'masonry',
  wood: 'wood',
  bark: 'wood',
  foliage: 'wood',
  slate: 'paintedMetal',
  tile: 'paintedMetal',
  roofMetal: 'paintedMetal',
  copper: 'paintedMetal',
  iron: 'paintedMetal',
  bronze: 'paintedMetal',
  containerRed: 'paintedMetal',
  containerTeal: 'paintedMetal',
  containerOchre: 'paintedMetal',
  containerBlue: 'paintedMetal',
};

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * Målar en tilebar gråskalekarta (multiplikator för roughnessMap). Torr yta
 * ligger nära vit, blöta partier är mörka (låg roughness = blankt). Våta
 * partier är långsträckta vertikalt så att de läser som regnstråk på väggar.
 */
export function paintWetRoughness(options: WetRoughnessOptions): HTMLCanvasElement {
  const size = options.size ?? 256;
  const canvas = makeCanvas(size, size);
  const ctx = ctx2d(canvas);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const streak = clamp01(options.streak ?? 0.3);
  const ax = 1 + Math.round(streak * 3);
  const ay = streak > 0.42 ? 2 : 1;
  const period = 3;
  const lo = 0.5 - options.coverage * 0.2;
  const hi = lo + 0.2 + options.coverage * 0.12;
  let k = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const broad = tileFbm(u, v, 2, 3, options.seed + 3);
      const streaky = tileFbm(u * ax, v * ay, period, 4, options.seed);
      const fine = tileFbm(u * 8, v * 8, 6, 2, options.seed + 17);
      const n = 0.42 * broad + 0.5 * streaky + 0.08 * fine;
      const t = smoothstep(lo, hi, n);
      const value = options.dry + (options.wet - options.dry) * t + (fine - 0.5) * 0.06;
      const g = Math.max(0, Math.min(255, Math.round(value * 255)));
      d[k++] = g;
      d[k++] = g;
      d[k++] = g;
      d[k++] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export interface ColdGrade {
  /** 0 = helt gråskala, 1 = originalets mättnad. */
  saturation?: number;
  /** Övergripande ljushetsfaktor. */
  gain?: number;
  /** Färgton (r, g, b) som multipliceras på efter avmättnaden. */
  tint?: readonly [number, number, number];
  /** Kontrast kring 128 (1 = oförändrad). */
  contrast?: number;
}

const DEFAULT_COLD_GRADE: Required<ColdGrade> = {
  saturation: 0.55,
  gain: 1,
  tint: [0.95, 1, 1.05],
  contrast: 1.04,
};

/**
 * Kall, rå färggradering av en inladdad diffusmapp (Poly Havens bilder är
 * varma/bruna i original). Returnerar en ny canvas så att originalet kan
 * användas till golvets asfaltsoverlägg utan att graderas två gånger.
 */
export function gradeColdDiffuse(
  source: HTMLImageElement | HTMLCanvasElement,
  grade: ColdGrade = {},
): HTMLCanvasElement {
  const opts = { ...DEFAULT_COLD_GRADE, ...grade };
  const iw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const ih = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const canvas = makeCanvas(iw, ih);
  const ctx = ctx2d(canvas);
  ctx.drawImage(source, 0, 0, iw, ih);
  const img = ctx.getImageData(0, 0, iw, ih);
  const d = img.data;
  const [tr, tg, tb] = opts.tint;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i]!;
    const g = d[i + 1]!;
    const b = d[i + 2]!;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const sat = opts.saturation;
    let rr = (lum + (r - lum) * sat - 128) * opts.contrast + 128;
    let gg = (lum + (g - lum) * sat - 128) * opts.contrast + 128;
    let bb = (lum + (b - lum) * sat - 128) * opts.contrast + 128;
    rr = rr * tr * opts.gain;
    gg = gg * tg * opts.gain;
    bb = bb * tb * opts.gain;
    d[i] = Math.max(0, Math.min(255, Math.round(rr)));
    d[i + 1] = Math.max(0, Math.min(255, Math.round(gg)));
    d[i + 2] = Math.max(0, Math.min(255, Math.round(bb)));
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export interface CompositeRoughnessOptions {
  anisotropy: number;
  /** Den inladdade (PH-)roughnessbilden. */
  base: HTMLImageElement | HTMLCanvasElement;
  /** Tilebar våtmultiplikator från paintWetRoughness. */
  wet: HTMLCanvasElement;
  /** Världsmeter som en kaka av basbilden täcker (t.ex. SURFACE_TEXTURE_TILE). */
  baseSpan: number;
  /** Världsmeter som en våt-kaka täcker. */
  wetSpan: number;
  /** Världsmeter per UV-enhet i materialet (surfacetile eller FINISH_TILE). */
  uvTile: number;
  size?: number;
}

/**
 * Kombinerar den riktiga roughnesskartan med våt-multiplikatorn i en enda
 * 1024-karta: basen upprepas i sin fysiska skala och våtlagret sträcker sig
 * över `wetSpan` meter. Texturen får `repeat = uvTile / wetSpan` så att
 * samplingen hamnar i världsskala oavsett materialets UV-kakel.
 */
export function compositeWetRoughnessTexture(options: CompositeRoughnessOptions): THREE.CanvasTexture {
  const size = options.size ?? 1024;
  const canvas = makeCanvas(size, size);
  const ctx = ctx2d(canvas);
  const base = options.base;
  const iw = base instanceof HTMLImageElement ? base.naturalWidth || base.width : base.width;
  const ih = base instanceof HTMLImageElement ? base.naturalHeight || base.height : base.height;
  ctx.fillStyle = 'rgb(148,148,148)';
  ctx.fillRect(0, 0, size, size);
  const tilePx = (size * options.baseSpan) / options.wetSpan;
  const pattern = iw > 0 && ih > 0 ? ctx.createPattern(base, 'repeat') : null;
  if (pattern) {
    if (typeof pattern.setTransform === 'function' && typeof DOMMatrix !== 'undefined') {
      pattern.setTransform(new DOMMatrix([tilePx / iw, 0, 0, tilePx / ih, 0, 0]));
    }
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, size, size);
  }
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(options.wet, 0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = options.anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  const repeat = options.uvTile / options.wetSpan;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

/** Kalla färggraderingar för de fyra Poly Haven-uppsättningarna (golvet har egen). */
export const COLD_DIFFUSE_GRADES: Record<'concrete' | 'dark' | 'metal' | 'grate', ColdGrade> = {
  concrete: { saturation: 0.58, gain: 1.02, tint: [0.95, 1.0, 1.06], contrast: 1.05 },
  dark: { saturation: 0.42, gain: 1.08, tint: [0.92, 0.99, 1.07], contrast: 1.06 },
  metal: { saturation: 0.44, gain: 1.6, tint: [0.9, 0.98, 1.08], contrast: 1.04 },
  grate: { saturation: 0.38, gain: 1.2, tint: [0.9, 0.99, 1.07], contrast: 1.05 },
};
