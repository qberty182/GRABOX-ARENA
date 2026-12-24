import * as THREE from 'three';
import type { ArenaTheme, FinishKind, MapSign, SurfaceKind } from '../data/types';
import { paintCrate, paintWindow } from './details';
import { finishPattern, paintFinishPattern, type FinishPattern } from './finish-materials';
import { paintFloor, type FloorArt } from './floor-art';
import { paintHarborFloor } from './harbor-floor';
import { paintSign } from './signs';
import { SurfaceTextureUpgrade } from './material-texture-upgrade';
import { SURFACE_TEXTURE_TILE } from './surface-textures';
import { paintConcrete, paintDarkPanels, paintGrate, paintHazard, paintMetal } from './textures';
import {
  WetMapCache,
  finishBaseColor,
  finishMaterialParams,
  finishPalette,
  surfaceMaterialParams,
} from './wet-material-maps';
import {
  FINISH_WET_WEATHERING,
  SURFACE_WET_ROLE,
  SURFACE_WET_WEATHERING,
  WET_ROUGHNESS_SPAN,
  applyWetWeathering,
} from './wet-materials';

/** World metres covered by one texture tile, per surface (matches the CC0 maps). */
export const SURFACE_TILE: Record<SurfaceKind, number> = {
  concrete: SURFACE_TEXTURE_TILE.concrete,
  dark: SURFACE_TEXTURE_TILE.dark,
  metal: SURFACE_TEXTURE_TILE.metal,
  grate: SURFACE_TEXTURE_TILE.grate,
  hazard: 1.0,
};

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Four tone buckets keep the number of merged static meshes small. */
export function toneBucket(tone: number | undefined): number {
  return Math.round(clamp01(tone ?? 0.5) * 4) / 4;
}

/**
 * Owns every GPU material and procedural texture. Materials are keyed by
 * surface + tone bucket so the map builder can merge all boxes that share a
 * material into a single draw call.
 *
 * Övercast: varje världsmaterial får en våt-roughnesskarta (blanka partier
 * mot matta) och patchas med fuktrand/grime/rost via wet-materials. Fasadernas
 * parametrar bor i wet-material-maps.ts så att den här filen förblir en tunn
 * fabrik.
 */
export class MaterialLibrary {
  private readonly theme: ArenaTheme;
  private readonly aniso: number;
  private readonly textures: THREE.CanvasTexture[] = [];
  private readonly materials = new Map<string, THREE.Material>();
  private readonly owned: THREE.Material[] = [];
  private floorArt: FloorArt | null = null;
  private readonly concrete: THREE.CanvasTexture;
  private readonly dark: THREE.CanvasTexture;
  private readonly metal: THREE.CanvasTexture;
  private readonly grate: THREE.CanvasTexture;
  private readonly hazard: THREE.CanvasTexture;
  private readonly crate: THREE.CanvasTexture;
  private readonly window: THREE.CanvasTexture;
  private readonly finishCanvases = new Map<FinishPattern, HTMLCanvasElement>();
  private readonly finishMaps = new Map<FinishPattern, THREE.CanvasTexture>();
  private readonly wet: WetMapCache;
  private readonly upgrade: SurfaceTextureUpgrade;

  constructor(theme: ArenaTheme, maxAnisotropy: number) {
    this.theme = theme;
    this.aniso = Math.max(1, Math.min(8, Math.round(maxAnisotropy) || 1));
    this.concrete = this.tile(paintConcrete(), true);
    this.dark = this.tile(paintDarkPanels(), true);
    this.metal = this.tile(paintMetal(), true);
    this.grate = this.tile(paintGrate(), true);
    this.hazard = this.tile(paintHazard(), true);
    this.crate = this.tile(paintCrate(), false);
    this.window = this.tile(paintWindow(), false);
    this.wet = new WetMapCache(this.aniso);
    // Riktiga CC0-ytkartor laddas asynkront av uppgraderingsmodulen; de målade
    // reservtexturerna ovan används under första bildrutorna och vid laddfel.
    this.upgrade = new SurfaceTextureUpgrade(this.aniso, () => this.owned, (role) => this.wet.canvas(role));
  }

  private tile(canvas: HTMLCanvasElement, repeat: boolean): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.aniso;
    tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.needsUpdate = true;
    this.textures.push(tex);
    return tex;
  }

  private remember<T extends THREE.Material>(key: string, material: T): T {
    this.materials.set(key, material);
    this.owned.push(material);
    return material;
  }

  private tint(hex: number, factor: number): THREE.Color {
    return new THREE.Color(hex).multiplyScalar(factor);
  }

  /** Standard opaque material for a surface and tone (cached per bucket). */
  get(surface: SurfaceKind, tone: number | undefined): THREE.MeshStandardMaterial {
    const bucket = toneBucket(tone);
    const key = `${surface}|${bucket}`;
    const cached = this.materials.get(key);
    if (cached) return cached as THREE.MeshStandardMaterial;
    const factor = 0.74 + bucket * 0.52;
    const map = surface === 'concrete' ? this.concrete
      : surface === 'dark' ? this.dark
        : surface === 'metal' ? this.metal
          : surface === 'grate' ? this.grate
            : this.hazard;
    const wetMap = this.wet.texture(SURFACE_WET_ROLE[surface], SURFACE_TILE[surface]);
    const mat = new THREE.MeshStandardMaterial(
      surfaceMaterialParams(surface, this.tint(this.theme.surfaces[surface], factor), map, wetMap),
    );
    mat.name = `surface:${key}`;
    mat.userData.surface = surface;
    applyWetWeathering(mat, SURFACE_WET_WEATHERING[surface]);
    return this.remember(key, mat);
  }

  /** Full-colour printed crate steel, tinted per tone bucket. */
  getCrate(tone: number | undefined): THREE.MeshStandardMaterial {
    const bucket = toneBucket(tone);
    const key = `crate|${bucket}`;
    const cached = this.materials.get(key);
    if (cached) return cached as THREE.MeshStandardMaterial;
    const factor = 0.82 + bucket * 0.36;
    const mat = new THREE.MeshStandardMaterial({
      map: this.crate,
      bumpMap: this.crate,
      bumpScale: 0.6,
      roughnessMap: this.wet.texture('crate', WET_ROUGHNESS_SPAN.crate),
      roughness: 0.72,
      metalness: 0.28,
      envMapIntensity: 1.2,
      color: this.tint(0xffffff, factor),
    });
    mat.name = `crate:${bucket}`;
    applyWetWeathering(mat, { damp: 0.86, dampHeight: 1.1, rust: 0.24, grime: 0.42, seed: 5.6 });
    return this.remember(key, mat);
  }

  /** Emissive orange lamp bars (unlit, tone-mapped so they glow softly). */
  getLamp(): THREE.MeshBasicMaterial {
    const cached = this.materials.get('lamp');
    if (cached) return cached as THREE.MeshBasicMaterial;
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(this.theme.accent).multiplyScalar(1.45), toneMapped: true });
    mat.name = 'lamp';
    return this.remember('lamp', mat);
  }

  private finishTexture(kind: FinishPattern): THREE.CanvasTexture {
    const cached = this.finishMaps.get(kind);
    if (cached) return cached;
    let canvas = this.finishCanvases.get(kind);
    if (!canvas) {
      canvas = paintFinishPattern(kind);
      this.finishCanvases.set(kind, canvas);
    }
    const tex = this.tile(canvas, true);
    this.finishMaps.set(kind, tex);
    return tex;
  }

  /**
   * Rikare byggnads-/propfinish (puts, tegel, trä, koppar, markis m.m.).
   * Färgen kommer från temats finishColors; mönstret är en ljus tintbar textur.
   */
  getFinish(finish: FinishKind, tone: number | undefined): THREE.Material {
    if (finish === 'crate') return this.getCrate(tone);
    const bucket = toneBucket(tone);
    const key = `finish|${finish}|${bucket}`;
    const cached = this.materials.get(key);
    if (cached) return cached;
    const palette = finishPalette(this.theme);
    const raw = palette[finish] ?? 0xd8cfc0;
    const factor = 0.86 + bucket * 0.3;
    const color = finishBaseColor(finish, raw, factor);
    const pattern = finishPattern(finish);
    const map = pattern ? this.finishTexture(pattern) : null;
    const mat = new THREE.MeshStandardMaterial(finishMaterialParams(finish, color, map, this.wet));
    mat.name = `finish:${key}`;
    mat.userData.finish = finish;
    if (finish === 'roofMetal') mat.userData.realTint = factor;
    const weathering = FINISH_WET_WEATHERING[finish];
    if (weathering) applyWetWeathering(mat, weathering);
    return this.remember(key, mat);
  }

  /** Warm lit gate panes and cabin windows (amber glow against the cold grey). */
  getWindow(): THREE.MeshBasicMaterial {
    const cached = this.materials.get('window');
    if (cached) return cached as THREE.MeshBasicMaterial;
    const mat = new THREE.MeshBasicMaterial({ map: this.window, color: new THREE.Color(1.25, 1.2, 1.12), toneMapped: true });
    mat.name = 'window';
    return this.remember('window', mat);
  }

  /** Painted ground: cold wet asphalt/stone art + puddle roughness map. */
  getFloor(centerX: number, centerZ: number, width: number, depth: number, mapId = ''): THREE.MeshStandardMaterial {
    const cached = this.materials.get('floor');
    if (cached) return cached as THREE.MeshStandardMaterial;
    this.floorArt = mapId === 'harbor-01'
      ? paintHarborFloor(this.theme, centerX, centerZ, width, depth)
      : paintFloor(this.theme, centerX, centerZ, width, depth);
    const map = this.tile(this.floorArt.color, false);
    map.wrapS = THREE.ClampToEdgeWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    const rough = new THREE.CanvasTexture(this.floorArt.roughness);
    rough.wrapS = THREE.ClampToEdgeWrapping;
    rough.wrapT = THREE.ClampToEdgeWrapping;
    rough.anisotropy = this.aniso;
    rough.generateMipmaps = true;
    rough.minFilter = THREE.LinearMipmapLinearFilter;
    rough.needsUpdate = true;
    this.textures.push(rough);
    const mat = new THREE.MeshStandardMaterial({
      map,
      roughnessMap: rough,
      roughness: 1.0,
      metalness: 0.06,
      // Kall, lätt nedtonad yta: marken är redan målad i kall asfalt/sten.
      color: new THREE.Color(0.96, 1.0, 1.05),
      // Pölar och våt asfalt ska spegla den mulna himlen (PMREM-env).
      envMapIntensity: 1.9,
    });
    mat.name = 'floor';
    mat.userData.floor = true;
    this.remember('floor', mat);
    // Asfaltens normal-/roughnesskarta appliceras asynkront när de laddats.
    this.upgrade.bindFloor({
      canvas: this.floorArt.color,
      map,
      widthMetres: width,
      material: mat,
      roughness: { canvas: this.floorArt.roughness, texture: rough },
    });
    return mat;
  }

  /** Unique unlit material for one sign plate. */
  createSignMaterial(sign: MapSign): THREE.MeshBasicMaterial {
    const tex = new THREE.CanvasTexture(paintSign(sign));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.aniso;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.needsUpdate = true;
    this.textures.push(tex);
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: true, fog: true });
    mat.name = `sign:${sign.id}`;
    this.owned.push(mat);
    return mat;
  }

  dispose(): void {
    this.upgrade.dispose();
    this.wet.dispose();
    for (const mat of this.owned) mat.dispose();
    this.owned.length = 0;
    this.materials.clear();
    for (const tex of this.textures) tex.dispose();
    this.textures.length = 0;
    this.floorArt = null;
  }
}
