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
    // Riktiga CC0-ytkartor laddas asynkront av uppgraderingsmodulen; de målade
    // reservtexturerna ovan används under första bildrutorna och vid laddfel.
    this.upgrade = new SurfaceTextureUpgrade(this.aniso, () => this.owned);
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
    let mat: THREE.MeshStandardMaterial;
    if (surface === 'concrete') {
      mat = new THREE.MeshStandardMaterial({
        map: this.concrete,
        bumpMap: this.concrete,
        bumpScale: 0.9,
        roughness: 0.93,
        metalness: 0.0,
        color: this.tint(this.theme.surfaces.concrete, factor),
      });
    } else if (surface === 'dark') {
      mat = new THREE.MeshStandardMaterial({
        map: this.dark,
        bumpMap: this.dark,
        bumpScale: 0.7,
        roughness: 0.6,
        metalness: 0.42,
        color: this.tint(this.theme.surfaces.dark, factor),
      });
    } else if (surface === 'metal') {
      mat = new THREE.MeshStandardMaterial({
        map: this.metal,
        bumpMap: this.metal,
        bumpScale: 0.5,
        roughness: 0.36,
        metalness: 0.72,
        envMapIntensity: 1.1,
        color: this.tint(this.theme.surfaces.metal, factor),
      });
    } else if (surface === 'grate') {
      mat = new THREE.MeshStandardMaterial({
        map: this.grate,
        bumpMap: this.grate,
        bumpScale: 1.2,
        roughness: 0.5,
        metalness: 0.62,
        color: this.tint(this.theme.surfaces.grate, factor),
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        map: this.hazard,
        bumpMap: this.hazard,
        bumpScale: 0.35,
        roughness: 0.66,
        metalness: 0.08,
        color: this.tint(0xffffff, factor),
      });
    }
    mat.name = `surface:${key}`;
    mat.userData.surface = surface;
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
      roughness: 0.56,
      metalness: 0.28,
      envMapIntensity: 0.9,
      color: this.tint(0xffffff, factor),
    });
    mat.name = `crate:${bucket}`;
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
    const palette: Partial<Record<FinishKind, number>> = {
      plaster: 0xf0c88c, brick: 0xb65a42, stone: 0xd9cfba, trimStone: 0xc7bda8,
      wood: 0xb98a58, slate: 0x3d4652, roofMetal: 0x7a5b4c, copper: 0x5f9b8e,
      tile: 0xb9573f, iron: 0x374248, bronze: 0x8d6b41, glass: 0x9fc5d9,
      bark: 0x70533d, foliage: 0x6f9b50, awningRed: 0xc84f3f, awningTeal: 0x3d8b8f,
      awningOchre: 0xd9a448, containerRed: 0xb34533, containerTeal: 0x2f7c82,
      containerOchre: 0xc9913a, containerBlue: 0x396d9a, water: 0x4d9fc4,
      white: 0xf1ece0, teal: 0x3e8a8c, red: 0xb54435, ochre: 0xd49a3f, flag: 0xf2cf5a,
      ...this.theme.finishColors,
    };
    const raw = palette[finish] ?? 0xd8cfc0;
    const factor = 0.86 + bucket * 0.3;
    let color = new THREE.Color(raw).multiplyScalar(factor);
    if (finish === 'foliage') color = new THREE.Color(raw).lerp(new THREE.Color(0xffffff), 0.6).multiplyScalar(factor);
    if (finish === 'bark') color = new THREE.Color(raw).lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(factor);
    const pattern = finishPattern(finish);
    const map = pattern ? this.finishTexture(pattern) : null;
    const params: THREE.MeshStandardMaterialParameters = {
      color,
      roughness: 0.9,
      metalness: 0,
      envMapIntensity: 0.85,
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
      params.roughness = 0.6;
      params.metalness = 0.32;
      params.envMapIntensity = 1.0;
    } else if (finish === 'copper') {
      params.roughness = 0.52;
      params.metalness = 0.58;
      params.envMapIntensity = 1.1;
    } else if (finish === 'iron' || finish === 'bronze') {
      params.roughness = finish === 'bronze' ? 0.4 : 0.52;
      params.metalness = finish === 'bronze' ? 0.72 : 0.6;
      params.envMapIntensity = 1.1;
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
    } else if (finish === 'bark') {
      params.roughness = 0.95;
      params.metalness = 0;
    }
    const mat = new THREE.MeshStandardMaterial(params);
    mat.name = `finish:${key}`;
    mat.userData.finish = finish;
    if (finish === 'roofMetal') mat.userData.realTint = factor;
    return this.remember(key, mat);
  }

  /** Warm lit gate panes and cabin windows. */
  getWindow(): THREE.MeshBasicMaterial {
    const cached = this.materials.get('window');
    if (cached) return cached as THREE.MeshBasicMaterial;
    const mat = new THREE.MeshBasicMaterial({ map: this.window, color: new THREE.Color(1.25, 1.2, 1.12), toneMapped: true });
    mat.name = 'window';
    return this.remember('window', mat);
  }

  /** Painted concrete floor using the procedural floor art + puddle roughness map. */
  getFloor(centerX: number, centerZ: number, width: number, depth: number, mapId = ''): THREE.MeshStandardMaterial {
    const cached = this.materials.get('floor');
    if (cached) return cached as THREE.MeshStandardMaterial;
    this.floorArt = mapId === 'harbor-01'
      ? paintHarborFloor(this.theme, centerX, centerZ, width, depth)
      : paintFloor(this.theme, centerX, centerZ, width, depth);
    const map = this.tile(this.floorArt.color, false);
    this.upgrade.bindFloor({ canvas: this.floorArt.color, map, widthMetres: width });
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
      metalness: 0.08,
      color: new THREE.Color(1.04, 1.0, 0.94),
      envMapIntensity: 1.35,
    });
    mat.name = 'floor';
    mat.userData.floor = true;
    return this.remember('floor', mat);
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
    for (const mat of this.owned) mat.dispose();
    this.owned.length = 0;
    this.materials.clear();
    for (const tex of this.textures) tex.dispose();
    this.textures.length = 0;
    this.floorArt = null;
  }
}
