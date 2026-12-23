import * as THREE from 'three';
import type { ArenaTheme } from '../data/types';

/**
 * GRÅBOX — first-person viewmodel material palette.
 *
 * Every material/texture is created once per viewmodel, shared by all three
 * weapons and released through `dispose()`. Textures are tiny procedural
 * canvases (wood grain, glove fabric, grip stipple) — no external assets.
 */

export type V3 = readonly [number, number, number];

export interface VMPalette {
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  steelMid: THREE.MeshStandardMaterial;
  steelBright: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  grip: THREE.MeshStandardMaterial;
  olive: THREE.MeshStandardMaterial;
  sand: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  glove: THREE.MeshStandardMaterial;
  glovePad: THREE.MeshStandardMaterial;
  sleeve: THREE.MeshStandardMaterial;
  sleeveDark: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  accentGlow: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  bore: THREE.MeshStandardMaterial;
  lens: THREE.MeshStandardMaterial;
  flashCore: THREE.MeshBasicMaterial;
  flashCone: THREE.MeshBasicMaterial;
  flashGlow: THREE.MeshBasicMaterial;
}

export interface VMResources {
  palette: VMPalette;
  /** Radial burst used by the additive muzzle-flash sprites. */
  flashTexture: THREE.CanvasTexture;
  dispose(): void;
}

/** Seeded LCG so procedural textures are identical on every run. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasOf(w: number, h: number, paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) paint(ctx, w, h);
  return canvas;
}

function textureOf(canvas: HTMLCanvasElement, repeat: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Warm walnut grain for the RX-7 cheek rest and handguard panels. */
function paintWood(): HTMLCanvasElement {
  const rnd = seeded(0x72a1);
  return canvasOf(256, 128, (ctx, w, h) => {
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, '#7d4c29');
    base.addColorStop(0.3, '#9a6438');
    base.addColorStop(0.55, '#724222');
    base.addColorStop(0.8, '#8d5931');
    base.addColorStop(1, '#6a3d20');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 54; i++) {
      const y0 = rnd() * h;
      const amp = 1.4 + rnd() * 4.2;
      const freq = 0.018 + rnd() * 0.03;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(36,18,8,0.5)' : i % 3 === 1 ? 'rgba(214,154,92,0.3)' : 'rgba(96,54,26,0.45)';
      ctx.lineWidth = 0.5 + rnd() * 1.6;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 6) {
        const y = y0 + Math.sin(x * freq + i * 0.83) * amp + Math.sin(x * 0.09 + i * 2.1) * 0.8;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Two darker knot rings for character.
    for (const [kx, ky] of [[62, 40], [196, 88]]) {
      for (let r = 2; r < 12; r += 2.4) {
        ctx.strokeStyle = `rgba(44,22,10,${0.34 - r * 0.018})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(kx, ky, r * 1.9, r * 0.8, 0.18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  });
}

/** Neutral weave multiplied by the glove/sleeve material colours. */
function paintFabric(): HTMLCanvasElement {
  const rnd = seeded(0x5e11);
  return canvasOf(64, 64, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const weave = (x + y) % 2 === 0 ? 5 : -5;
        const rib = Math.sin((x * Math.PI) / 4) * 2.5 + Math.sin((y * Math.PI) / 4) * 2.5;
        const v = Math.max(196, Math.min(250, 232 + weave + rib + rnd() * 10 - 5));
        const i = (y * w + x) * 4;
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = Math.max(0, v - 3);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

/** Fine stipple for polymer furniture and rubberised grips. */
function paintStipple(): HTMLCanvasElement {
  const rnd = seeded(0x9a17);
  return canvasOf(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#e9e7e2';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const v = rnd();
      ctx.fillStyle = v > 0.5 ? `rgba(255,255,250,${0.08 + rnd() * 0.16})` : `rgba(30,30,28,${0.06 + rnd() * 0.14})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.4 + rnd() * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Additive muzzle burst: hot core, orange falloff and a few ragged spikes. */
function paintFlash(size: number): HTMLCanvasElement {
  const rnd = seeded(0xfa11);
  return canvasOf(size, size, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.35;
      const len = (0.3 + rnd() * 0.2) * w;
      const half = 0.03 + rnd() * 0.035;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - half) * w * 0.05, cy + Math.sin(a - half) * w * 0.05);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.lineTo(cx + Math.cos(a + half) * w * 0.05, cy + Math.sin(a + half) * w * 0.05);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,196,110,0.5)';
      ctx.fill();
    }
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.5);
    g.addColorStop(0, 'rgba(255,252,238,1)');
    g.addColorStop(0.16, 'rgba(255,236,180,0.96)');
    g.addColorStop(0.36, 'rgba(255,178,84,0.62)');
    g.addColorStop(0.62, 'rgba(255,120,40,0.24)');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  });
}

export function createVMResources(theme: ArenaTheme): VMResources {
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const woodTex = textureOf(paintWood(), false);
  const fabricTex = textureOf(paintFabric(), true);
  fabricTex.repeat.set(2, 2);
  const stippleTex = textureOf(paintStipple(), true);
  stippleTex.repeat.set(2, 2);
  const flashTexture = textureOf(paintFlash(128), false);
  textures.push(woodTex, fabricTex, stippleTex, flashTexture);

  const mat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const std = (name: string, params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    const m = mat(new THREE.MeshStandardMaterial(params));
    m.name = name;
    return m;
  };
  const accent = new THREE.Color(theme.accent);

  const palette: VMPalette = {
    // --- Metals: graphite receiver steel, darker furniture, worn bright edges.
    steel: std('vm-steel', { color: 0x3d444c, metalness: 0.8, roughness: 0.4, envMapIntensity: 1.05 }),
    steelDark: std('vm-steel-dark', { color: 0x24282d, metalness: 0.72, roughness: 0.48, envMapIntensity: 0.95 }),
    steelMid: std('vm-steel-mid', { color: 0x5c656e, metalness: 0.84, roughness: 0.34, envMapIntensity: 1.15 }),
    steelBright: std('vm-steel-bright', { color: 0x9aa1a7, metalness: 0.9, roughness: 0.25, envMapIntensity: 1.3 }),
    // --- Polymer / painted furniture.
    polymer: std('vm-polymer', { color: 0x2c2f32, metalness: 0.06, roughness: 0.8 }),
    grip: std('vm-grip', { map: stippleTex, color: 0x424446, metalness: 0.04, roughness: 0.9 }),
    olive: std('vm-olive', { map: stippleTex, color: 0x777b55, metalness: 0.1, roughness: 0.76, envMapIntensity: 0.7 }),
    sand: std('vm-sand', { map: stippleTex, color: 0xa8916c, metalness: 0.08, roughness: 0.78, envMapIntensity: 0.7 }),
    wood: std('vm-wood', { map: woodTex, color: 0xffffff, metalness: 0.02, roughness: 0.55, envMapIntensity: 0.6 }),
    // --- Hands and sleeves.
    glove: std('vm-glove', { map: fabricTex, color: 0x94805f, metalness: 0.02, roughness: 0.86 }),
    glovePad: std('vm-glove-pad', { color: 0x2f2f2c, metalness: 0.06, roughness: 0.64 }),
    sleeve: std('vm-sleeve', { map: fabricTex, color: 0x62674f, metalness: 0.0, roughness: 0.94 }),
    sleeveDark: std('vm-sleeve-dark', { map: fabricTex, color: 0x33362f, metalness: 0.02, roughness: 0.9 }),
    rubber: std('vm-rubber', { color: 0x17181a, metalness: 0.0, roughness: 0.95 }),
    // --- Accents / small parts.
    accent: std('vm-accent', { color: accent, metalness: 0.42, roughness: 0.38, emissive: accent, emissiveIntensity: 0.2, envMapIntensity: 1.0 }),
    accentGlow: std('vm-accent-glow', {
      color: 0x2a1006,
      metalness: 0.0,
      roughness: 0.4,
      emissive: accent,
      emissiveIntensity: 2.8,
    }),
    brass: std('vm-brass', { color: 0xcaa45c, metalness: 0.88, roughness: 0.3, envMapIntensity: 1.3 }),
    bore: std('vm-bore', { color: 0x050607, metalness: 0.3, roughness: 0.9 }),
    lens: std('vm-lens', {
      color: 0x0b1c2d,
      metalness: 0.95,
      roughness: 0.06,
      envMapIntensity: 2.4,
      emissive: 0x0c2a48,
      emissiveIntensity: 0.32,
    }),
    // --- Muzzle flash (additive, never part of the lit pass).
    flashCore: mat(new THREE.MeshBasicMaterial({
      color: 0xfff1cf,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    })),
    flashCone: mat(new THREE.MeshBasicMaterial({
      color: 0xffcf8a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    })),
    flashGlow: mat(new THREE.MeshBasicMaterial({
      map: flashTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      fog: false,
    })),
  };
  palette.flashCore.name = 'vm-flash-core';
  palette.flashCone.name = 'vm-flash-cone';
  palette.flashGlow.name = 'vm-flash-glow';

  return {
    palette,
    flashTexture,
    dispose(): void {
      for (const m of materials) m.dispose();
      materials.length = 0;
      for (const t of textures) t.dispose();
      textures.length = 0;
      palette.flashGlow.map = null;
    },
  };
}
