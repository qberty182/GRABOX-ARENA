import * as THREE from 'three';
import { assetStatus } from '../core/asset-status';
import type { FinishKind, SurfaceKind } from '../data/types';
import {
  disposeSurfaceTextureSet,
  loadSurfaceTextureSet,
  SURFACE_TEXTURE_TILE,
  type SurfaceTextureKey,
  type SurfaceTextureSet,
} from './surface-textures';

/**
 * GRÅBOX — asynkron uppgradering från målade canvas-ytor till Poly Havens
 * riktiga CC0-texturer. Hålls separat från `MaterialLibrary` så att biblioteket
 * förblir en tunn materialfabrik: den här klassen äger de laddade kartorna,
 * byter in albedo + normal + roughness på redan skapade material och lägger
 * asfaltsstrukturen över det målade hamngolvet när golvbindningen finns.
 *
 * Status per yta: `texture:concrete`, `texture:dark`, `texture:metal`,
 * `texture:grate`, `texture:floor` (pending → ready/failed).
 */

export interface FloorTextureBinding {
  canvas: HTMLCanvasElement;
  map: THREE.CanvasTexture;
  /** Golvets verkliga bredd i meter (för asfaltens 2,35 m-kakel). */
  widthMetres: number;
}

export class SurfaceTextureUpgrade {
  private readonly sets = new Map<SurfaceTextureKey, SurfaceTextureSet>();
  private readonly anisotropy: number;
  private readonly materials: () => readonly THREE.Material[];
  private floor: FloorTextureBinding | null = null;
  private floorApplied = false;
  private disposed = false;

  constructor(anisotropy: number, materials: () => readonly THREE.Material[]) {
    this.anisotropy = anisotropy;
    this.materials = materials;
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

  private applySurfaceTexture(material: THREE.MeshStandardMaterial, surface: SurfaceKind, set: SurfaceTextureSet): void {
    material.map = set.diffuse;
    material.normalMap = set.normal;
    material.roughnessMap = set.roughness;
    const strength = surface === 'concrete' ? 0.85 : surface === 'metal' ? 1.0 : 0.8;
    material.normalScale.set(strength, strength);
    material.bumpMap = null;
    material.bumpScale = 0;
    if (surface === 'concrete') {
      material.roughness = 1.0;
      material.metalness = 0.0;
    } else if (surface === 'dark') {
      material.roughness = 0.95;
      material.metalness = 0.42;
      material.envMapIntensity = 0.95;
    } else if (surface === 'metal') {
      material.roughness = 0.95;
      material.metalness = 0.78;
      material.envMapIntensity = 1.15;
    } else if (surface === 'grate') {
      material.roughness = 0.9;
      material.metalness = 0.58;
    }
    material.needsUpdate = true;
  }

  /** Plåttak får riktig korrugerad plåt i stället för det målade räffelmönstret. */
  private applyRoofTexture(material: THREE.MeshStandardMaterial, set: SurfaceTextureSet): void {
    const factor = typeof material.userData.realTint === 'number' ? material.userData.realTint : 1;
    material.map = set.diffuse;
    material.normalMap = set.normal;
    material.roughnessMap = set.roughness;
    material.normalScale.set(0.8, 0.8);
    material.bumpMap = null;
    material.bumpScale = 0;
    material.color.setScalar(factor);
    material.roughness = 0.92;
    material.metalness = 0.36;
    material.envMapIntensity = 1.0;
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
    const imgW = image.naturalWidth || image.width || canvas.width;
    const imgH = image.naturalHeight || image.height || canvas.height;
    const tilePx = (SURFACE_TEXTURE_TILE.floor / widthMetres) * canvas.width;
    const pattern = ctx.createPattern(image, 'repeat');
    if (!pattern) return;
    if (typeof pattern.setTransform === 'function' && typeof DOMMatrix !== 'undefined') {
      pattern.setTransform(new DOMMatrix([tilePx / imgW, 0, 0, tilePx / imgH, 0, 0]));
    }
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.46;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    map.needsUpdate = true;
    this.floorApplied = true;
  }

  dispose(): void {
    this.disposed = true;
    for (const set of this.sets.values()) disposeSurfaceTextureSet(set);
    this.sets.clear();
    this.floor = null;
    this.floorApplied = false;
  }
}
