import * as THREE from 'three';
import type { ArenaTheme, FinishKind, SurfaceKind } from '../data/types';
import { FINISH_TILE } from './finish-materials';
import {
  FINISH_WET_ROLE,
  WET_ROUGHNESS_RECIPES,
  WET_ROUGHNESS_SPAN,
  paintWetRoughness,
  type WetRoughnessRole,
} from './wet-materials';

/**
 * GRÅBOX — hjälpare till MaterialLibrary för det regnvåta övercast-passet:
 *  - `WetMapCache` delar våt-roughnesskartor (canvas + textur med rätt
 *    world-repeat) mellan alla material med samma yttyp,
 *  - `finishPalette` / `finishBaseColor` / `finishMaterialParams` bygger
 *    fasad- och propmaterialens parametrar (kall palett, våt-roughness,
 *    grund-roughness/metalness, envMapIntensity),
 *  - `surfaceMaterialParams` bygger de fem grundytorna (betong, mörk plåt,
 *    metall, galler, varningsrand).
 * OnBeforeCompile-vädret appliceras av MaterialLibrary via wet-materials.
 */

/** Cache för våt-roughness: en canvas per roll, en CanvasTexture per (roll, UV-kakel). */
export class WetMapCache {
  private readonly anisotropy: number;
  private readonly canvases = new Map<WetRoughnessRole, HTMLCanvasElement>();
  private readonly textures = new Map<string, THREE.CanvasTexture>();
  private readonly owned: THREE.CanvasTexture[] = [];

  constructor(anisotropy: number) {
    this.anisotropy = anisotropy;
  }

  /** Delad våt-roughnesskarta (multiplikator) för en materialgrupp. */
  canvas(role: WetRoughnessRole): HTMLCanvasElement {
    const cached = this.canvases.get(role);
    if (cached) return cached;
    const canvas = paintWetRoughness(WET_ROUGHNESS_RECIPES[role]);
    this.canvases.set(role, canvas);
    return canvas;
  }

  /**
   * Våt-roughness som roughnessMap (används innan Poly Haven laddats och för
   * de målade finisherna). `repeat = uvTile / WET_ROUGHNESS_SPAN[role]` gör
   * att fläckarna får världsskala i stället för att upprepa sig varje kakel.
   */
  texture(role: WetRoughnessRole, uvTile: number): THREE.CanvasTexture {
    const key = `${role}|${uvTile.toFixed(2)}`;
    const cached = this.textures.get(key);
    if (cached) return cached;
    const tex = new THREE.CanvasTexture(this.canvas(role));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = this.anisotropy;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    const repeat = uvTile / WET_ROUGHNESS_SPAN[role];
    tex.repeat.set(repeat, repeat);
    tex.needsUpdate = true;
    this.textures.set(key, tex);
    this.owned.push(tex);
    return tex;
  }

  dispose(): void {
    for (const tex of this.owned) tex.dispose();
    this.owned.length = 0;
    this.textures.clear();
    this.canvases.clear();
  }
}

/** De fem grundytornas parametrar (kalla, halvblanka; våt-roughness styr glansen). */
export function surfaceMaterialParams(
  surface: SurfaceKind,
  color: THREE.Color,
  map: THREE.Texture,
  wetMap: THREE.Texture,
): THREE.MeshStandardMaterialParameters {
  if (surface === 'concrete') {
    return { map, bumpMap: map, bumpScale: 0.9, roughnessMap: wetMap, roughness: 0.94, metalness: 0, envMapIntensity: 1.25, color };
  }
  if (surface === 'dark') {
    return { map, bumpMap: map, bumpScale: 0.7, roughnessMap: wetMap, roughness: 0.82, metalness: 0.42, envMapIntensity: 1.35, color };
  }
  if (surface === 'metal') {
    return { map, bumpMap: map, bumpScale: 0.5, roughnessMap: wetMap, roughness: 0.62, metalness: 0.72, envMapIntensity: 1.5, color };
  }
  if (surface === 'grate') {
    return { map, bumpMap: map, bumpScale: 1.2, roughnessMap: wetMap, roughness: 0.72, metalness: 0.62, envMapIntensity: 1.4, color };
  }
  return { map, bumpMap: map, bumpScale: 0.35, roughnessMap: wetMap, roughness: 0.78, metalness: 0.08, envMapIntensity: 1.2, color };
}

/** Kalla reservfärger (samma som det mulna temat) om en karta saknar nyckel. */
export function finishPalette(theme: ArenaTheme): Partial<Record<FinishKind, number>> {
  return {
    plaster: 0x9d9a92, brick: 0x7a4a41, stone: 0x8b8d86, trimStone: 0x7f817c,
    wood: 0x6e5a45, slate: 0x39424a, roofMetal: 0x4d565b, copper: 0x4f6e66,
    tile: 0x6e4039, iron: 0x2c3439, bronze: 0x5f5340, glass: 0x6b8592,
    bark: 0x4a4138, foliage: 0x3f5440, awningRed: 0x7a3c36, awningTeal: 0x35595c,
    awningOchre: 0x8d7441, containerRed: 0x8a3f34, containerTeal: 0x2c5658,
    containerOchre: 0x9a7a3c, containerBlue: 0x364f66, water: 0x22343c,
    white: 0xb9bbb7, teal: 0x3a5c5f, red: 0x8e3c32, ochre: 0xa08345, flag: 0xb99a4a,
    ...theme.finishColors,
  };
}

/** Tonad färg för en finish; löv och bark lyfts mot vitt så de inte blir för mörka. */
export function finishBaseColor(finish: FinishKind, raw: number, factor: number): THREE.Color {
  let color = new THREE.Color(raw).multiplyScalar(factor);
  if (finish === 'foliage') color = new THREE.Color(raw).lerp(new THREE.Color(0xffffff), 0.6).multiplyScalar(factor);
  if (finish === 'bark') color = new THREE.Color(raw).lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(factor);
  return color;
}

/** Parametrar för en fasad-/propfinish inkl. våt-roughness (där sådan finns). */
export function finishMaterialParams(
  finish: FinishKind,
  color: THREE.Color,
  map: THREE.Texture | null,
  wet: WetMapCache,
): THREE.MeshStandardMaterialParameters {
  const params: THREE.MeshStandardMaterialParameters = {
    color,
    roughness: 0.9,
    metalness: 0,
    envMapIntensity: 1.05,
  };
  if (map) {
    params.map = map;
    params.bumpMap = map;
    params.bumpScale = 0.55;
  }
  if (finish === 'wood' || finish === 'bark') {
    params.roughness = 0.86;
    params.bumpScale = 0.6;
  } else if (finish === 'brick' || finish === 'stone' || finish === 'trimStone' || finish === 'plaster') {
    params.roughness = 0.94;
    params.bumpScale = 0.65;
  } else if (finish === 'slate' || finish === 'tile') {
    params.roughness = 0.82;
    params.metalness = 0.06;
  } else if (finish === 'roofMetal' || finish === 'containerRed' || finish === 'containerTeal' || finish === 'containerOchre' || finish === 'containerBlue') {
    params.roughness = 0.68;
    params.metalness = 0.32;
    params.envMapIntensity = 1.35;
  } else if (finish === 'copper') {
    params.roughness = 0.56;
    params.metalness = 0.58;
    params.envMapIntensity = 1.4;
  } else if (finish === 'iron' || finish === 'bronze') {
    params.roughness = finish === 'bronze' ? 0.44 : 0.56;
    params.metalness = finish === 'bronze' ? 0.72 : 0.6;
    params.envMapIntensity = 1.4;
  } else if (finish === 'foliage') {
    params.roughness = 0.98;
    params.bumpScale = 0.8;
  } else if (finish === 'awningRed' || finish === 'awningTeal' || finish === 'awningOchre') {
    params.roughness = 0.88;
    params.side = THREE.DoubleSide;
  } else if (finish === 'flag') {
    params.roughness = 0.82;
    params.side = THREE.DoubleSide;
  } else if (finish === 'glass') {
    params.roughness = 0.1;
    params.metalness = 0.35;
    params.transparent = true;
    params.opacity = 0.58;
    params.depthWrite = false;
    params.envMapIntensity = 1.7;
  } else if (finish === 'water') {
    params.roughness = 0.1;
    params.metalness = 0.55;
    params.envMapIntensity = 1.8;
  } else if (finish === 'white' || finish === 'teal' || finish === 'red' || finish === 'ochre') {
    params.roughness = 0.82;
    params.metalness = 0.04;
  }
  // Texturerade ytor får våt-roughness som multiplicerar grundvärdet ovan.
  const wetRole = FINISH_WET_ROLE[finish];
  const wetTile = FINISH_TILE[finish] ?? 0;
  if (wetRole && wetTile > 0 && finish !== 'glass' && finish !== 'water' && finish !== 'flag') {
    params.roughnessMap = wet.texture(wetRole, wetTile);
  }
  return params;
}
