import * as THREE from 'three';

/**
 * Canvas nameplate + health bar for one bot, drawn as a camera-facing sprite.
 * The canvas is only redrawn when the integer health changes, so six living
 * bots cost one cheap sprite draw each and (almost) no canvas work per frame.
 * No external assets: text and bar are painted procedurally in a 2D canvas.
 */

const W = 256;
const H = 64;
const PIXEL_SCALE = 2;

/**
 * World width at the reference distance; scaled with distance (and divided by
 * the camera zoom factor by the stage) so names stay legible at range without
 * blowing up in the marksman scope.
 */
const BASE_WIDTH = 1.85;
const REFERENCE_DISTANCE = 14;
const MIN_SCALE = 0.6;
const MAX_SCALE = 3.0;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export interface Nameplate {
  readonly sprite: THREE.Sprite;
  /** Redraws only when the rounded health or max health actually changed. */
  setHealth(health: number, maxHealth: number): void;
  /** Distance-compensated scale so the name stays readable but unobtrusive. */
  update(distance: number): void;
  dispose(): void;
}

function cssColor(accent: number): string {
  const hex = Math.max(0, Math.min(0xffffff, Math.trunc(Number.isFinite(accent) ? accent : 0xffffff)));
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

export function createNameplate(rawName: string, accent: number): Nameplate {
  const name =
    (typeof rawName === 'string' && rawName.trim() !== '' ? rawName.trim() : 'FIENDE')
      .toUpperCase()
      .slice(0, 12);
  const color = cssColor(accent);

  const canvas = document.createElement('canvas');
  canvas.width = W * PIXEL_SCALE;
  canvas.height = H * PIXEL_SCALE;
  const ctx = canvas.getContext('2d');

  const draw = (health: number, maxHealth: number): void => {
    if (!ctx) return;
    ctx.setTransform(PIXEL_SCALE, 0, 0, PIXEL_SCALE, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // --- callsign: white with a hard dark outline so it reads on bright sky ---
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 31px "Bahnschrift", "Arial Narrow", "Segoe UI", Arial, sans-serif';
    ctx.lineJoin = 'round';
    const textWidth = Math.min(ctx.measureText(name).width, 204);
    ctx.strokeStyle = 'rgba(8, 10, 12, 0.94)';
    ctx.lineWidth = 8;
    ctx.strokeText(name, W / 2, 20, 208);
    ctx.fillStyle = '#f8f5ee';
    ctx.fillText(name, W / 2, 20, 208);

    // --- accent tick beside the name, matching the bot's kit colour ---
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(W / 2 - textWidth / 2 - 16), 10, 4, 20);

    // --- slim health bar under the name ---
    const barX = 40;
    const barY = 42;
    const barW = 176;
    const barH = 8;
    ctx.fillStyle = 'rgba(8, 11, 13, 0.82)';
    roundRect(ctx, barX - 3, barY - 3, barW + 6, barH + 6, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 244, 236, 0.3)';
    ctx.lineWidth = 1;
    roundRect(ctx, barX - 3, barY - 3, barW + 6, barH + 6, 4);
    ctx.stroke();

    const frac = clamp(health / Math.max(1, maxHealth), 0, 1);
    if (frac > 0.001) {
      const fillW = Math.max(3, barW * frac);
      ctx.fillStyle = color;
      roundRect(ctx, barX, barY, fillW, barH, 2.5);
      ctx.fill();
      if (fillW > 8) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.fillRect(barX + 3, barY + 1.4, fillW - 6, 1.6);
      }
    }
  };

  draw(100, 100);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    sizeAttenuation: true,
    toneMapped: false,
    fog: false,
  });
  material.name = 'bot-nameplate';

  const sprite = new THREE.Sprite(material);
  sprite.name = `bot-label:${name}`;
  sprite.renderOrder = 20;
  sprite.castShadow = false;
  sprite.receiveShadow = false;
  sprite.scale.set(BASE_WIDTH, (BASE_WIDTH * H) / W, 1);

  let lastHp = Number.NaN;
  let lastMax = Number.NaN;

  return {
    sprite,
    setHealth(health: number, maxHealth: number): void {
      const safeMax = Math.max(1, Math.round(Number.isFinite(maxHealth) ? maxHealth : 100));
      const safeHp = clamp(Math.ceil(Number.isFinite(health) ? health : 0), 0, safeMax);
      if (safeHp === lastHp && safeMax === lastMax) return;
      lastHp = safeHp;
      lastMax = safeMax;
      draw(safeHp, safeMax);
      texture.needsUpdate = true;
    },
    update(distance: number): void {
      const d = Number.isFinite(distance) ? Math.max(1, distance) : REFERENCE_DISTANCE;
      const s = clamp(d / REFERENCE_DISTANCE, MIN_SCALE, MAX_SCALE);
      sprite.scale.set(BASE_WIDTH * s, (BASE_WIDTH * s * H) / W, 1);
    },
    dispose(): void {
      sprite.parent?.remove(sprite);
      material.dispose();
      texture.dispose();
    },
  };
}
