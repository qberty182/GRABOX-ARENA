import * as THREE from 'three';

/**
 * Pooled, allocation-free world-space combat effects:
 *  - TracerPool: short additive streaks for player and bot fire (from->to).
 *  - SpriteBurst: additive sparks (muzzle flashes, hot bits, hit sparks) and
 *    soft normal-blended dust puffs (impacts, kills).
 * Everything is created once and only switched on/off, so sustained fire never
 * creates garbage or new GPU resources mid-fight. All pools are plain
 * THREE.Group objects that the caller adds to the world scene.
 */

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const TRACER_OPACITY = 0.86;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const finite = (v: number | undefined, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/** Soft radial glow / puff texture, painted once on a 64px canvas. */
export function createGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.82)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.26)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

interface TracerItem {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  peak: number;
}

/** Additive line pool. A fixed ceiling keeps bursts of SMG fire bounded. */
export class TracerPool {
  readonly group = new THREE.Group();
  private readonly items: TracerItem[] = [];
  private readonly geometry: THREE.BoxGeometry;

  constructor(count = 24) {
    this.group.name = 'fx-tracers';
    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < count; i += 1) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xffd28a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
        depthWrite: false, toneMapped: false, fog: false,
      });
      material.name = 'fx-tracer';
      const mesh = new THREE.Mesh(this.geometry, material);
      mesh.name = `fx-tracer-${i}`;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.renderOrder = 14;
      this.group.add(mesh);
      this.items.push({ mesh, material, life: 0, maxLife: 1, peak: TRACER_OPACITY });
    }
  }

  /** Streak from `from` to `to`; returns false if the segment is unusable. */
  fire(
    fromX: number, fromY: number, fromZ: number,
    toX: number, toY: number, toZ: number,
    color: number, width: number, life: number, opacity: number = TRACER_OPACITY,
  ): boolean {
    if (![fromX, fromY, fromZ, toX, toY, toZ, width, life].every(Number.isFinite)) return false;
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dz = toZ - fromZ;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (!Number.isFinite(len) || len < 0.35 || life <= 0) return false;
    const reach = Math.min(len, 160);
    const inv = reach / len;

    let item: TracerItem | undefined;
    for (const candidate of this.items) {
      if (candidate.life <= 0) {
        item = candidate;
        break;
      }
    }
    if (!item) {
      // All busy: steal the streak that is closest to expiring.
      item = this.items[0];
      for (const candidate of this.items) if (candidate.life < item.life) item = candidate;
    }

    const mesh = item.mesh;
    mesh.position.set(fromX + dx * inv * 0.5, fromY + dy * inv * 0.5, fromZ + dz * inv * 0.5);
    mesh.quaternion.setFromUnitVectors(Z_AXIS, new THREE.Vector3(dx / len, dy / len, dz / len));
    mesh.scale.set(Math.max(0.01, width), Math.max(0.01, width), reach);
    item.life = life;
    item.maxLife = life;
    item.material.color.setHex(Number.isFinite(color) ? color : 0xffd28a);
    item.peak = clamp(Number.isFinite(opacity) ? opacity : TRACER_OPACITY, 0.05, 1);
    item.material.opacity = item.peak;
    mesh.visible = true;
    return true;
  }

  update(dt: number): void {
    if (dt <= 0) return;
    for (const item of this.items) {
      if (item.life <= 0) continue;
      item.life -= dt;
      if (item.life <= 0) {
        item.life = 0;
        item.mesh.visible = false;
        item.material.opacity = 0;
        continue;
      }
      // Full brightness for the first part of the flight, then a quick fade.
      item.material.opacity = item.peak * Math.min(1, (item.life / item.maxLife) * 2.4);
    }
  }

  /** Antal spår som just nu ritas (för diagnostik/QA). */
  get liveCount(): number {
    let live = 0;
    for (const item of this.items) if (item.life > 0) live += 1;
    return live;
  }

  clear(): void {
    for (const item of this.items) {
      item.life = 0;
      item.mesh.visible = false;
      item.material.opacity = 0;
    }
  }

  dispose(): void {
    this.clear();
    for (const item of this.items) item.material.dispose();
    this.geometry.dispose();
    this.group.removeFromParent();
    this.group.clear();
  }
}

export interface SpriteSpawn {
  x: number; y: number; z: number;
  color: number; size: number;
  /** Extra scale at the end of life, as a fraction of `size` (1 = doubles). */
  grow: number; life: number; opacity: number;
  vx?: number; vy?: number; vz?: number; drag?: number;
}

interface SpriteItem {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  life: number; maxLife: number;
  size: number; grow: number; peak: number;
  vx: number; vy: number; vz: number; drag: number;
}

/** Fixed pool of billboard particles (sparks or dust, chosen at construction). */
export class SpriteBurst {
  readonly group = new THREE.Group();
  private readonly items: SpriteItem[] = [];
  private cursor = 0;

  constructor(count: number, texture: THREE.Texture, additive: boolean) {
    this.group.name = additive ? 'fx-sparks' : 'fx-dust';
    for (let i = 0; i < count; i += 1) {
      const material = new THREE.SpriteMaterial({
        map: texture, transparent: true, depthWrite: false, depthTest: true,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        toneMapped: !additive, fog: false, opacity: 0, color: 0xffffff,
      });
      material.name = additive ? 'fx-spark' : 'fx-puff';
      const sprite = new THREE.Sprite(material);
      sprite.name = `${this.group.name}-${i}`;
      sprite.visible = false;
      sprite.renderOrder = additive ? 16 : 15;
      sprite.castShadow = false;
      sprite.receiveShadow = false;
      this.group.add(sprite);
      this.items.push({
        sprite, material, life: 0, maxLife: 1, size: 0.2, grow: 1, peak: 0.7,
        vx: 0, vy: 0, vz: 0, drag: 0,
      });
    }
  }

  spawn(spec: SpriteSpawn): void {
    if (![spec.x, spec.y, spec.z, spec.size, spec.life].every(Number.isFinite) || spec.life <= 0) return;

    let item: SpriteItem | undefined;
    let scanned = 0;
    while (scanned < this.items.length) {
      const candidate = this.items[(this.cursor + scanned) % this.items.length];
      scanned += 1;
      if (candidate.life <= 0) {
        item = candidate;
        this.cursor = (this.cursor + scanned) % this.items.length;
        break;
      }
    }
    if (!item) {
      // Pool exhausted: recycle whichever particle is closest to fading out.
      item = this.items[0];
      for (const candidate of this.items) if (candidate.life < item.life) item = candidate;
    }

    item.life = spec.life;
    item.maxLife = spec.life;
    item.size = Math.max(0.01, spec.size);
    item.grow = finite(spec.grow, 1);
    item.peak = clamp(finite(spec.opacity, 0.7), 0, 1);
    item.vx = finite(spec.vx, 0);
    item.vy = finite(spec.vy, 0);
    item.vz = finite(spec.vz, 0);
    item.drag = clamp(finite(spec.drag, 0), 0, 14);
    item.material.color.setHex(Number.isFinite(spec.color) ? spec.color : 0xffffff);
    item.material.opacity = item.peak;
    item.sprite.position.set(spec.x, spec.y, spec.z);
    item.sprite.scale.set(item.size, item.size, 1);
    item.sprite.visible = true;
  }

  update(dt: number): void {
    if (dt <= 0) return;
    for (const item of this.items) {
      if (item.life <= 0) continue;
      item.life -= dt;
      if (item.life <= 0) {
        item.life = 0;
        item.sprite.visible = false;
        item.material.opacity = 0;
        continue;
      }
      const k = item.life / item.maxLife; // 1 -> 0
      const age = 1 - k;
      if (item.drag > 0) {
        const damp = Math.max(0, 1 - item.drag * dt);
        item.vx *= damp;
        item.vy *= damp;
        item.vz *= damp;
      }
      const p = item.sprite.position;
      p.x += item.vx * dt;
      p.y += item.vy * dt;
      p.z += item.vz * dt;
      const size = item.size * (1 + item.grow * age);
      item.sprite.scale.set(size, size, 1);
      // Hold, then fade: smoothstep so the tail disappears without a pop.
      item.material.opacity = item.peak * k * k * (3 - 2 * k);
    }
  }

  clear(): void {
    for (const item of this.items) {
      item.life = 0;
      item.sprite.visible = false;
      item.material.opacity = 0;
    }
  }

  dispose(): void {
    this.clear();
    for (const item of this.items) item.material.dispose();
    this.group.removeFromParent();
    this.group.clear();
  }
}
