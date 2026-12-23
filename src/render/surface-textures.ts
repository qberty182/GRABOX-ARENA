import * as THREE from 'three';
import { assetUrl } from '../core/asset-url';

/**
 * GRÅBOX — riktiga CC0-yttexturer från Poly Haven (se `public/CREDITS.md`).
 *
 * Varje uppsättning består av albedo (sRGB), normalmap (OpenGL) och roughness.
 * Materialbiblioteket laddar dem asynkront efter att den procedurella scenen
 * byggts; tills dess (eller om en fil saknas) används de målade canvas-texturerna
 * i `textures.ts`. Enhetsmåtten kommer från Poly Havens verkliga dimensioner
 * (1k-kakel ≈ 2,7 m betong/plåt, 0,5 m plåt/galler, 2,35 m asfalt).
 */

export type SurfaceTextureKey = 'concrete' | 'dark' | 'metal' | 'grate' | 'floor';

interface SurfaceTextureFiles {
  diffuse: string;
  normal: string;
  roughness: string;
}

const PREFIX = 'textures/';

export const SURFACE_TEXTURE_FILES: Record<SurfaceTextureKey, SurfaceTextureFiles> = {
  concrete: {
    diffuse: `${PREFIX}concrete_wall_008_diff_1k.jpg`,
    normal: `${PREFIX}concrete_wall_008_nor_gl_1k.jpg`,
    roughness: `${PREFIX}concrete_wall_008_rough_1k.jpg`,
  },
  dark: {
    diffuse: `${PREFIX}corrugated_iron_02_diff_1k.jpg`,
    normal: `${PREFIX}corrugated_iron_02_nor_gl_1k.jpg`,
    roughness: `${PREFIX}corrugated_iron_02_rough_1k.jpg`,
  },
  metal: {
    diffuse: `${PREFIX}metal_plate_diff_1k.jpg`,
    normal: `${PREFIX}metal_plate_nor_gl_1k.jpg`,
    roughness: `${PREFIX}metal_plate_rough_1k.jpg`,
  },
  grate: {
    diffuse: `${PREFIX}metal_grate_rusty_diff_1k.jpg`,
    normal: `${PREFIX}metal_grate_rusty_nor_gl_1k.jpg`,
    roughness: `${PREFIX}metal_grate_rusty_rough_1k.jpg`,
  },
  floor: {
    diffuse: `${PREFIX}asphalt_floor_diff_1k.jpg`,
    normal: `${PREFIX}asphalt_floor_nor_gl_1k.jpg`,
    roughness: `${PREFIX}asphalt_floor_rough_1k.jpg`,
  },
};

/** Verklig världsstorlek i meter för en texturkaka. */
export const SURFACE_TEXTURE_TILE: Record<SurfaceTextureKey, number> = {
  concrete: 2.71,
  dark: 2.7,
  metal: 1.6,
  grate: 1.0,
  floor: 2.35,
};

export interface SurfaceTextureSet {
  diffuse: THREE.Texture;
  normal: THREE.Texture;
  roughness: THREE.Texture;
}

function configure(texture: THREE.Texture, anisotropy: number, srgb: boolean): THREE.Texture {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Ladda en uppsättning; kastar om någon av de tre filerna inte kan läsas. */
export async function loadSurfaceTextureSet(key: SurfaceTextureKey, anisotropy: number): Promise<SurfaceTextureSet> {
  const files = SURFACE_TEXTURE_FILES[key];
  const loader = new THREE.TextureLoader();
  const [diffuse, normal, roughness] = await Promise.all([
    loader.loadAsync(assetUrl(files.diffuse)),
    loader.loadAsync(assetUrl(files.normal)),
    loader.loadAsync(assetUrl(files.roughness)),
  ]);
  configure(diffuse, anisotropy, true);
  configure(normal, anisotropy, false);
  configure(roughness, anisotropy, false);
  return { diffuse, normal, roughness };
}

/** Frigör de tre GPU-texturerna för en uppsättning. */
export function disposeSurfaceTextureSet(set: SurfaceTextureSet): void {
  set.diffuse.dispose();
  set.normal.dispose();
  set.roughness.dispose();
}
