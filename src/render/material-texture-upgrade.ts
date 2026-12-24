import * as THREE from 'three';
import { assetStatus } from '../core/asset-status';
import type { FinishKind, SurfaceKind } from '../data/types';
import { FINISH_TILE } from './finish-materials';
import {
  disposeSurfaceTextureSet,
  loadSurfaceTextureSet,
  SURFACE_TEXTURE_TILE,
  type SurfaceTextureKey,
  type SurfaceTextureSet,
} from './surface-textures';
import {
  COLD_DIFFUSE_GRADES,
  SURFACE_WET_ROLE,
  WET_ROUGHNESS_SPAN,
  compositeWetRoughnessTexture,
  gradeColdDiffuse,
  type ColdGrade,
  type WetRoughnessRole,
} from './wet-materials';
import { FLOOR_ROUGHNESS_TUNING } from './wet-floor';

/**
 * GRÅBOX — asynkron uppgradering från målade canvas-ytor till Poly Havens
 * riktiga CC0-texturer. Hålls separat från `MaterialLibrary` så att biblioteket
 * förblir en tunn materialfabrik: den här klassen äger de laddade kartorna,
 * byter in albedo + normal + roughness på redan skapade material och lägger
 * asfaltens struktur över det målade hamngolvet när golvbindningen finns.
 *
 * Övercast-passet: de inladdade diffusmapparna är varma i original, så de
 * kyls ned (avmättnad + kall ton) innan de används. Roughnesskartorna
 * kombineras med den tilebara våt-multiplikatorn så att materialen behåller
 * sin tydliga variation mellan blanka och matta partier även efter uppgradering.
 * Golvet får asfaltens normalmap, en asfalts-roughness som multipliceras in i
 * den målade pöls-kartan och högre envMapIntensity så pölarna speglar himlen.
 *
 * Status per yta: `texture:concrete`, `texture:dark`, `texture:metal`,
 * `texture:grate`, `texture:floor` (pending → ready/failed).
 */

export interface FloorTextureBinding {
  canvas: HTMLCanvasElement;
  map: THREE.CanvasTexture;
  /** Golvets verkliga bredd i meter (för asfaltens 2,35 m-kakel). */
  widthMetres: number;
  /** Målat golvmaterial + roughnesscanvas som asfalten blandas in i. */
  material?: THREE.MeshStandardMaterial;
  roughness?: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture };
}

/** Ger våt-multiplikatorn (canvas) för en materialgrupp, om biblioteket har en. */
export type WetRoughnessProvider = (role: WetRoughnessRole) => HTMLCanvasElement | undefined;

/** Sagt golvets asfaltgradering: mörk, kall och regnvåt. */
const FLOOR_GRADE: ColdGrade = { saturation: 0.46, gain: 0.82, tint: [0.86, 0.96, 1.08], contrast: 1.06 };

type LoadedSurfaceKey = 'concrete' | 'dark' | 'metal' | 'grate';

export class SurfaceTextureUpgrade {
  private readonly sets = new Map<SurfaceTextureKey, SurfaceTextureSet>();
  private readonly anisotropy: number;
  private readonly materials: () => readonly THREE.Material[];
  private readonly wet: WetRoughnessProvider | undefined;
  private readonly graded = new Map<SurfaceTextureKey, THREE.CanvasTexture>();
  private readonly ownedTextures: THREE.Texture[] = [];
  private floor: FloorTextureBinding | null = null;
  private floorApplied = false;
  private disposed = false;

  constructor(anisotropy: number, materials: () => readonly THREE.Material[], wet?: WetRoughnessProvider) {
    this.anisotropy = anisotropy;
    this.materials = materials;
    this.wet = wet;
    void this.load();
  }

  /** Kallas när golvmaterialet skapats; applicerar asfalten direkt om den redan laddats. */
  bindFloor(binding: FloorTextureBinding): void {
    this.floor = binding;
    if (this.disposed || this.floorApplied) return;
    const set = this.sets.get('floor');
    if (set) this.applyFloorTexture(set);
  }

  private async load(): Promise<void> {
    const keys: SurfaceTextureKey[] = ['concrete', 'dark', 'metal', 'grate', 'floor'];
    for (const key of keys) assetStatus.set(`texture:${key}`, 'pending');
    await Promise.all(keys.map(async (key) => {
      try {
        const set = await loadSurfaceTextureSet(key, this.anisotropy);
        if (this.disposed) {
          disposeSurfaceTextureSet(set);
          return;
        }
        this.sets.set(key, set);
        this.applySet(key, set);
        assetStatus.set(`texture:${key}`, 'ready');
      } catch {
        assetStatus.set(`texture:${key}`, 'failed');
        /* En misslyckad textur lämnar den procedurella ytan intakt. */
      }
    }));
  }

  /** Koppla en färdigladdad uppsättning till alla berörda material. */
  private applySet(key: SurfaceTextureKey, set: SurfaceTextureSet): void {
    if (key === 'floor') {
      this.applyFloorTexture(set);
      return;
    }
    for (const material of this.materials()) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue;
      const surface = material.userData.surface as SurfaceKind | undefined;
      const finish = material.userData.finish as FinishKind | undefined;
      if (surface === key) this.applySurfaceTexture(material, surface, set);
      else if (key === 'dark' && finish === 'roofMetal') this.applyRoofTexture(material, set);
    }
  }

  /** Kall, avmättad kopia av en inladdad diffusbild (delas av alla material för ytan). */
  private gradedDiffuse(key: LoadedSurfaceKey, set: SurfaceTextureSet): THREE.CanvasTexture | null {
    const cached = this.graded.get(key);
    if (cached) return cached;
    const image = set.diffuse.image as HTMLImageElement | HTMLCanvasElement | undefined;
    if (!image) return null;
    let canvas: HTMLCanvasElement;
    try {
      canvas = gradeColdDiffuse(image, COLD_DIFFUSE_GRADES[key]);
    } catch {
      return null;
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.anisotropy;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    this.graded.set(key, tex);
    this.ownedTextures.push(tex);
    return tex;
  }

  /**
   * PH-roughness × våt-multiplikator, i rätt världsskala. `baseSpan` är
   * världsmeter per kaka av basbilden, `uvTile` är materialets UV-kakel.
   */
  private wetRoughness(
    role: WetRoughnessRole,
    baseSpan: number,
    uvTile: number,
    set: SurfaceTextureSet,
  ): THREE.Texture | null {
    const wet = this.wet?.(role);
    const image = set.roughness.image as HTMLImageElement | HTMLCanvasElement | undefined;
    if (!wet || !image) return null;
    try {
      const tex = compositeWetRoughnessTexture({
        anisotropy: this.anisotropy,
        base: image,
        wet,
        baseSpan,
        wetSpan: WET_ROUGHNESS_SPAN[role],
        uvTile,
      });
      this.ownedTextures.push(tex);
      return tex;
    } catch {
      return null;
    }
  }

  private applySurfaceTexture(material: THREE.MeshStandardMaterial, surface: SurfaceKind, set: SurfaceTextureSet): void {
    const key = surface as LoadedSurfaceKey;
    const graded = this.gradedDiffuse(key, set);
    material.map = graded ?? set.diffuse;
    material.normalMap = set.normal;
    material.bumpMap = null;
    material.bumpScale = 0;
    const strength = surface === 'concrete' ? 0.85 : surface === 'metal' ? 1.0 : 0.8;
    material.normalScale.set(strength, strength);
    const rough = this.wetRoughness(SURFACE_WET_ROLE[surface], SURFACE_TEXTURE_TILE[key], SURFACE_TEXTURE_TILE[key], set);
    if (rough) {
      material.roughnessMap = rough;
      material.roughness = 1.0;
    } else {
      material.roughnessMap = set.roughness;
      material.roughness = 0.95;
    }
    if (surface === 'concrete') {
      material.metalness = 0.0;
      material.envMapIntensity = 1.3;
    } else if (surface === 'dark') {
      material.metalness = 0.42;
      material.envMapIntensity = 1.35;
    } else if (surface === 'metal') {
      material.metalness = 0.78;
      material.envMapIntensity = 1.5;
    } else if (surface === 'grate') {
      material.metalness = 0.58;
      material.envMapIntensity = 1.4;
    }
    material.needsUpdate = true;
  }

  /** Plåttak får riktig korrugerad plåt i stället för det målade räffelmönstret. */
  private applyRoofTexture(material: THREE.MeshStandardMaterial, set: SurfaceTextureSet): void {
    const factor = typeof material.userData.realTint === 'number' ? material.userData.realTint : 1;
    const graded = this.gradedDiffuse('dark', set);
    material.map = graded ?? set.diffuse;
    material.normalMap = set.normal;
    material.normalScale.set(0.8, 0.8);
    material.bumpMap = null;
    material.bumpScale = 0;
    const rough = this.wetRoughness('paintedMetal', SURFACE_TEXTURE_TILE.dark, FINISH_TILE.roofMetal ?? 2.4, set);
    if (rough) {
      material.roughnessMap = rough;
      material.roughness = 1.0;
    } else {
      material.roughnessMap = set.roughness;
      material.roughness = 0.92;
    }
    material.color.setScalar(factor);
    material.metalness = 0.36;
    material.envMapIntensity = 1.35;
    material.needsUpdate = true;
  }

  /** Lägg en tiling asfaltsstruktur över den målade hamnmarken (behåller skyltar och stråk). */
  private applyFloorTexture(set: SurfaceTextureSet): void {
    const floor = this.floor;
    if (!floor || this.floorApplied) return;
    const { canvas, map, widthMetres } = floor;
    if (widthMetres <= 0) return;
    const image = set.diffuse.image as (HTMLImageElement & { naturalWidth?: number; naturalHeight?: number }) | undefined;
    if (!image) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Kall, mörk asfalt i stället för Poly Havens varmbruna original.
    let source: HTMLImageElement | HTMLCanvasElement = image;
    try {
      source = gradeColdDiffuse(image, FLOOR_GRADE);
    } catch {
      /* Behåll originalbilden om canvas-graderingen inte kan köras. */
    }
    const imgW = image.naturalWidth || image.width || canvas.width;
    const imgH = image.naturalHeight || image.height || canvas.height;
    const tilePx = (SURFACE_TEXTURE_TILE.floor / widthMetres) * canvas.width;
    const pattern = ctx.createPattern(source, 'repeat');
    if (!pattern) return;
    if (typeof pattern.setTransform === 'function' && typeof DOMMatrix !== 'undefined') {
      pattern.setTransform(new DOMMatrix([tilePx / imgW, 0, 0, tilePx / imgH, 0, 0]));
    }
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.44;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    map.needsUpdate = true;

    // Asfaltens mikrostruktur i roughness: multipliceras in i den målade
    // pöl-kartan med låg alfa (0.30). Den gamla 0.82 tryckte ihop kontrasten
    // mellan mattorr asfalt och spegelblanka pölar; nu behålls den målade
    // spänningen (torr ≈0.90, pöl ≈0.03–0.08) efter att asfalten lagts på.
    this.applyFloorRoughness(set);

    // Normalmap + starkare himmelsreflex: vattnet speglar den mulna himlen.
    if (floor.material) {
      floor.material.normalMap = set.normal;
      floor.material.normalScale.set(0.55, 0.55);
      floor.material.envMapIntensity = 1.9;
      floor.material.needsUpdate = true;
    }
    this.floorApplied = true;
  }

  private applyFloorRoughness(set: SurfaceTextureSet): void {
    const rough = this.floor?.roughness;
    const image = set.roughness.image as HTMLImageElement | HTMLCanvasElement | undefined;
    if (!rough || !image) return;
    const ctx = rough.canvas.getContext('2d');
    if (!ctx) return;
    const rw = image instanceof HTMLImageElement ? image.naturalWidth || image.width : image.width;
    const rh = image instanceof HTMLImageElement ? image.naturalHeight || image.height : image.height;
    if (!rw || !rh) return;
    const tilePx = (SURFACE_TEXTURE_TILE.floor / (this.floor?.widthMetres ?? 1)) * rough.canvas.width;
    const pattern = ctx.createPattern(image, 'repeat');
    if (!pattern) return;
    if (typeof pattern.setTransform === 'function' && typeof DOMMatrix !== 'undefined') {
      pattern.setTransform(new DOMMatrix([tilePx / rw, 0, 0, tilePx / rh, 0, 0]));
    }
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = FLOOR_ROUGHNESS_TUNING.asphaltAlpha;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, rough.canvas.width, rough.canvas.height);
    ctx.restore();
    rough.texture.needsUpdate = true;
  }

  dispose(): void {
    this.disposed = true;
    for (const tex of this.ownedTextures) tex.dispose();
    this.ownedTextures.length = 0;
    this.graded.clear();
    for (const set of this.sets.values()) disposeSurfaceTextureSet(set);
    this.sets.clear();
    this.floor = null;
    this.floorApplied = false;
  }
}
