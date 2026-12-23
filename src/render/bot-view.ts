import * as THREE from 'three';
import type { BotRenderState } from '../sim/types';
import { createNameplate, type Nameplate } from './bot-health';
import { buildBotRig, type BotRig } from './bot-model';

/**
 * One pooled soldier: owns its rig, nameplate and per-bot animation state.
 * The stage feeds it the latest BotRenderState every frame. Walking swings the
 * legs, arms and torso; idle breathing, patrol scanning, a shouldered aim in
 * combat, a quick hit flash on accent/visor, and a short backward collapse on
 * death before the model is hidden. Reviving resets everything cleanly.
 */

const LABEL_Y = 2.26;
const DEATH_FALL = 1.42;
const DEATH_HIDE_AFTER = 1.25;
const FLASH_DECAY = 7.5;
const WHITE = new THREE.Color(0xffffff);

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const finite = (v: number | undefined, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/** Stable per-id seed for breathing, scanning and walk phase offsets. */
function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1024) / 1024;
}

export class BotAvatar {
  readonly root: THREE.Group;
  private readonly rig: BotRig;
  private readonly label: Nameplate;
  private readonly accentColor: THREE.Color;
  private readonly seed: number;

  private phase = 0;
  private walk = 0;
  private aimWeight = 0.18;
  private side = 0;
  private flash = 0;
  private deathT = 0;
  private alive = false;
  private hasLived = false;
  private dormant = 0;
  private prevX = 0;
  private prevZ = 0;
  private hasPrev = false;
  private lastYaw = 0;

  constructor(bot: BotRenderState, baseMaterial: THREE.Material) {
    this.rig = buildBotRig(bot.accent, baseMaterial);
    this.root = this.rig.root;
    this.root.name = `bot:${typeof bot.id === 'string' ? bot.id : 'unknown'}`;
    this.accentColor = new THREE.Color(finite(bot.accent, 0xffd166));
    this.seed = hashId(typeof bot.id === 'string' ? bot.id : 'bot');
    this.phase = this.seed * Math.PI * 2;
    this.label = createNameplate(bot.name, bot.accent);
    this.label.sprite.position.set(0, LABEL_Y, 0);
    this.label.sprite.visible = false;
    this.root.add(this.label.sprite);
    this.root.visible = false;
    this.applyFlash(0);
  }

  get dormantFor(): number {
    return this.dormant;
  }

  markSeen(): void {
    this.dormant = 0;
  }

  /** The bot vanished from the frame list: hide now, let the stage evict later. */
  hideForNow(dt: number): void {
    this.dormant += Math.max(0, dt);
    this.alive = false;
    this.deathT = 0;
    this.hasPrev = false;
    this.root.visible = false;
    this.label.sprite.visible = false;
  }

  /** combat:hit -> flash the accent kit and visor (lethal hits flash harder). */
  hit(lethal = false): void {
    this.flash = lethal ? 1 : 0.9;
  }

  /** Feet position of this bot (caller adds the height offset it wants). */
  getPosition(target: THREE.Vector3): THREE.Vector3 {
    return target.set(this.root.position.x, this.root.position.y, this.root.position.z);
  }

  update(bot: BotRenderState, dt: number, time: number, camera: THREE.Vector3, zoomComp = 1): void {
    const step = clamp(finite(dt, 0), 0, 0.05);
    const root = this.root;
    this.dormant = 0;
    const pos = bot.position;
    const x = finite(pos?.x, root.position.x);
    const y = finite(pos?.y, root.position.y);
    const z = finite(pos?.z, root.position.z);
    const alive = bot.alive === true;

    if (!alive) {
      this.alive = false;
      if (!this.hasLived) {
        root.visible = false;
        this.label.sprite.visible = false;
        return;
      }
      this.updateDeath(x, y, z, step);
      return;
    }

    if (!this.alive) this.revive();
    this.alive = true;
    this.deathT = 0;
    root.visible = true;
    root.rotation.x = 0;
    root.position.set(x, y, z);
    const yaw = finite(bot.yaw, this.lastYaw);
    this.lastYaw = yaw;
    root.rotation.y = yaw;

    const mode = bot.mode;
    const engaging = mode === 'engage' || mode === 'strafe';
    const speed = Math.max(0, finite(bot.speed, 0));
    const moving = speed > 0.2;

    // --- walk cycle ---
    const walkTarget = clamp(speed / 3.4, 0, 1);
    this.walk += (walkTarget - this.walk) * (1 - Math.exp(-step * 8));
    if (moving) this.phase += step * (3.4 + Math.min(speed, 9) * 1.25);

    // --- lateral velocity -> lean into a strafe ---
    let sideTarget = 0;
    if (this.hasPrev && step > 0.0001) {
      const dxm = x - this.prevX;
      const dzm = z - this.prevZ;
      // A respawn/teleport is not a strafe: ignore the jump so the lean stays calm.
      if (dxm * dxm + dzm * dzm < 2.5 * 2.5) {
        sideTarget = clamp((dxm * Math.cos(yaw) - dzm * Math.sin(yaw)) / (step * 4.5), -1, 1);
      }
    }
    this.prevX = x;
    this.prevZ = z;
    this.hasPrev = true;
    this.side += (sideTarget - this.side) * (1 - Math.exp(-step * 7));

    // --- aim weight: patrol = low ready, engage/strafe = shouldered ---
    const aimTarget = engaging ? 1 : mode === 'cover' ? 0.62 : mode === 'patrol' ? 0.18 : 0.35;
    this.aimWeight += (aimTarget - this.aimWeight) * (1 - Math.exp(-step * 7));
    const aw = this.aimWeight;
    const w = this.walk;
    const swing = Math.sin(this.phase);
    const breathe = Math.sin(time * 1.65 + this.seed * 6.28);
    const pitch = clamp(finite(bot.pitch, 0), -0.9, 0.9);

    // --- legs + torso ---
    this.rig.legL.rotation.x = swing * 0.62 * w;
    this.rig.legR.rotation.x = -swing * 0.62 * w;
    this.rig.torso.position.y = 0.96 + Math.sin(this.phase * 2) * 0.014 * w + breathe * 0.006 * (1 - 0.45 * w);
    this.rig.torso.rotation.x = -(0.03 + 0.055 * aw + 0.035 * w);
    this.rig.torso.rotation.y = swing * 0.07 * w;
    this.rig.torso.rotation.z = -this.side * 0.085 * (0.45 + 0.55 * aw) + swing * 0.012 * w;

    // --- head: follows the aim; scans side to side while patrolling ---
    this.rig.head.rotation.x = clamp(pitch * (0.25 + 0.5 * aw), -0.55, 0.55) - 0.02;
    this.rig.head.rotation.y = Math.sin(time * 0.62 + this.seed * 9.1) * 0.26 * (1 - aw);
    this.rig.head.rotation.z = Math.sin(time * 0.47 + this.seed * 4.3) * 0.035 * (1 - aw);

    // --- arms + rifle ---
    const lowReady = -0.44 + pitch * 0.3;
    const highReady = pitch * 0.92;
    this.rig.aim.rotation.x =
      lowReady +
      (highReady - lowReady) * aw +
      Math.sin(this.phase * 2) * 0.025 * w +
      Math.sin(time * 1.4 + this.seed * 3.1) * 0.008 * (1 - 0.5 * w);
    this.rig.aim.rotation.y = -this.side * 0.05 * aw;
    this.rig.aim.rotation.z = this.side * 0.035 * aw;
    this.rig.aim.position.y = 0.49 - 0.09 * (1 - aw) + breathe * 0.005 * (1 - 0.5 * w);
    this.rig.aim.position.z = -0.035 * (1 - aw);

    // --- hit flash ---
    this.flash = Math.max(0, this.flash - step * FLASH_DECAY);
    this.applyFlash(this.flash);

    // --- nameplate ---
    this.label.setHealth(bot.health, bot.maxHealth);
    this.label.sprite.visible = true;
    const dx = camera.x - x;
    const dy = camera.y - (y + LABEL_Y);
    const dz = camera.z - z;
    const zoom = clamp(finite(zoomComp, 1), 0.2, 2.4);
    this.label.update(Math.sqrt(dx * dx + dy * dy + dz * dz) * zoom);
  }

  private revive(): void {
    this.hasLived = true;
    this.deathT = 0;
    this.flash = 0;
    this.walk = 0;
    this.side = 0;
    this.aimWeight = 0.18;
    this.phase = this.seed * Math.PI * 2;
    this.hasPrev = false;
    this.root.rotation.x = 0;
    this.root.visible = true;
    this.applyFlash(0);
  }

  private updateDeath(x: number, y: number, z: number, step: number): void {
    const root = this.root;
    this.deathT += step;
    const t = clamp((this.deathT - 0.04) / 0.42, 0, 1);
    const fall = t * t;
    root.position.set(x, y + fall * 0.12, z);
    root.rotation.y = this.lastYaw;
    root.rotation.x = fall * DEATH_FALL;
    root.visible = this.deathT < DEATH_HIDE_AFTER;
    this.label.sprite.visible = false;

    // Limbs relax while collapsing so it does not freeze mid-stride.
    const relax = 1 - Math.exp(-step * 11);
    this.rig.legL.rotation.x += (0.2 - this.rig.legL.rotation.x) * relax;
    this.rig.legR.rotation.x += (-0.14 - this.rig.legR.rotation.x) * relax;
    this.rig.aim.rotation.x += (-0.3 - this.rig.aim.rotation.x) * relax;
    this.rig.head.rotation.x += (0.22 - this.rig.head.rotation.x) * relax;
    this.rig.head.rotation.y += (0.18 - this.rig.head.rotation.y) * relax;
  }

  private applyFlash(raw: number): void {
    const k = clamp(raw, 0, 1);
    this.rig.accentMaterial.emissive.copy(this.accentColor).lerp(WHITE, k * 0.65);
    this.rig.accentMaterial.emissiveIntensity = 0.42 + k * 2.2;
    this.rig.visorMaterial.emissive.copy(this.accentColor).lerp(WHITE, k * 0.6);
    this.rig.visorMaterial.emissiveIntensity = 2.1 + k * 2.8;
  }

  dispose(): void {
    this.label.dispose();
    this.rig.dispose();
  }
}
