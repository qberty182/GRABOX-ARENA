import * as THREE from 'three';
import type { EventBus, GameEventMap } from '../core/events';
import { PLAYER_ID } from '../data/match';
import { WEAPONS } from '../data/weapons';
import type { BotStage } from './bot-stage';
import { CasingPool } from './casings';
import { createGlowTexture, SpriteBurst, TracerPool } from './combat-fx';
import { DecalPool } from './combat-decals';
import { BotShotFx } from './fx-bot-shot';
import { PlayerShotFx } from './fx-player-shot';

/**
 * Combat presentation driven by the event bus: viewmodel muzzle flash / fire
 * kick timers, a warm muzzle light, bot + player tracers, casings, impact
 * decals and hit/kill sparks. Pools live in casings.ts, combat-decals.ts and
 * fx-*-shot.ts; world-space groups live in the world scene. dispose() frees all.
 */

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const finite = (v: number | undefined, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

export class Effects {
  private readonly scene: THREE.Scene;
  private readonly bots: BotStage;
  private readonly cleanups: (() => void)[] = [];
  private readonly tracers: TracerPool;
  private readonly sparks: SpriteBurst;
  private readonly dust: SpriteBurst;
  private readonly casings: CasingPool;
  private readonly decals: DecalPool;
  private readonly playerShot: PlayerShotFx;
  private readonly botShot: BotShotFx;
  private readonly glowTex: THREE.CanvasTexture;
  private readonly muzzleLight: THREE.PointLight;

  private readonly fwd = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly scratch = new THREE.Vector3();
  private readonly cameraPos = new THREE.Vector3();

  private flashTimer = 0;
  private flashLife = 0.06;
  private kickTimer = 0;
  private kickLife = 0.18;
  private kickPeak = 0.85;
  private lightTimer = 0;
  private lightLife = 0.06;
  private lightPeak = 24;
  private impactCooldown = 0;
  private seed = 0x5eed1234;
  private disposed = false;

  constructor(scene: THREE.Scene, events: EventBus<GameEventMap>, bots: BotStage) {
    this.scene = scene;
    this.bots = bots;
    this.glowTex = createGlowTexture();
    this.tracers = new TracerPool(24);
    this.sparks = new SpriteBurst(28, this.glowTex, true);
    this.dust = new SpriteBurst(16, this.glowTex, false);
    this.casings = new CasingPool();
    this.decals = new DecalPool();
    this.playerShot = new PlayerShotFx(this.tracers);
    this.botShot = new BotShotFx(this.tracers, this.sparks);

    // A tiny warm light at the player's muzzle. It stays in the scene at
    // intensity 0 so the world's light count (and shader programs) never change.
    this.muzzleLight = new THREE.PointLight(0xffb36a, 0, 11, 2);
    this.muzzleLight.name = 'fx-muzzle-light';
    this.muzzleLight.castShadow = false;
    this.muzzleLight.position.set(0, 1.6, 0);
    scene.add(
      this.tracers.group, this.sparks.group, this.dust.group,
      this.casings.group, this.decals.group, this.muzzleLight,
    );

    this.cleanups.push(
      events.on('weapon:fired', this.onWeaponFired),
      events.on('bot:fired', this.onBotFired),
      events.on('combat:impact', this.onImpact),
      events.on('combat:hit', this.onHit),
      events.on('combat:kill', this.onKill),
    );
  }

  // --- Viewmodel-facing decaying timers (0..1) ---------------------------------
  /** 1 at the shot, fades out over ~0.06 s (0.085 s for the marksman). */
  get muzzleFlash(): number {
    return this.flashLife > 0 ? clamp(this.flashTimer / this.flashLife, 0, 1) : 0;
  }

  /** Recoil kick for the viewmodel: peaks at the shot and settles over ~0.18 s. */
  get fireKick(): number {
    if (this.kickLife <= 0) return 0;
    return clamp(this.kickTimer / this.kickLife, 0, 1) * this.kickPeak;
  }

  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  // --- Event handlers -----------------------------------------------------------
  private readonly onWeaponFired = (p: GameEventMap['weapon:fired']): void => {
    if (!p) return;
    const weapon = WEAPONS[p.weaponId];
    const scope = weapon?.scope === true;
    const viewKick = clamp(finite(p.viewKick, 0.9), 0.2, 2.2);
    this.flashLife = scope ? 0.085 : 0.06;
    this.flashTimer = this.flashLife;
    this.kickLife = scope ? 0.24 : 0.18;
    this.kickPeak = clamp(0.55 + viewKick * 0.29, 0.55, 1);
    this.kickTimer = this.kickLife;
    this.lightLife = scope ? 0.09 : 0.06;
    this.lightTimer = this.lightLife;
    this.lightPeak = scope ? 36 : weapon?.id === 'smg' ? 16 : 24;

    // Spelarens skott: hylsa ut och mynningspunkt för spåret. Träffar konsumerar
    // spåret synkront i onImpact/onHit; annars ritas en fallback i update().
    const shotId = weapon?.id ?? 'carbine';
    this.playerShot.fired(shotId, this.cameraPos, this.fwd, this.right, this.up);
    this.casings.eject(shotId, this.cameraPos, this.fwd, this.right, this.up, this.playerShot.adsMix);
  };

  private readonly onBotFired = (p: GameEventMap['bot:fired']): void => {
    if (!p) return;
    this.botShot.fire(p.weaponId, p.from, p.to, this.cameraPos);
  };

  private readonly onImpact = (p: GameEventMap['combat:impact']): void => {
    if (!p) return;
    const { x, y, z } = p;
    if (![x, y, z].every(Number.isFinite)) return;
    // Spår och kulhål även om impactCooldown just nu dämpar gnistorna.
    if (p.byPlayer === true) this.playerShot.hit(x, y, z);
    this.decals.place(x, y, z, p.surface, this.cameraPos);
    if (this.impactCooldown > 0) return;
    this.impactCooldown = 0.022;

    const surface = p.surface;
    const metallic = surface === 'metal' || surface === 'grate' || surface === 'hazard';
    const dustColor = surface === 'hazard' ? 0xd9b777 : metallic ? 0xb9b3a6 : 0xcfc3ac;

    this.dust.spawn({
      x, y: y + 0.04, z, color: dustColor,
      size: metallic ? 0.2 : 0.26, grow: 1.7, life: 0.34 + this.rnd() * 0.12, opacity: 0.42,
      vx: (this.rnd() - 0.5) * 0.5, vy: 0.45 + this.rnd() * 0.35, vz: (this.rnd() - 0.5) * 0.5, drag: 3.5,
    });

    const sparkCount = metallic ? 3 : 1;
    for (let i = 0; i < sparkCount; i += 1) {
      this.sparks.spawn({
        x, y: y + 0.02, z, color: metallic ? 0xffd27a : 0xffdda4,
        size: metallic ? 0.085 + this.rnd() * 0.06 : 0.06, grow: 0.8,
        life: metallic ? 0.14 + this.rnd() * 0.12 : 0.1, opacity: 0.82,
        vx: (this.rnd() - 0.5) * 2.6, vy: 0.7 + this.rnd() * 1.3, vz: (this.rnd() - 0.5) * 2.6, drag: 5,
      });
    }
  };

  private readonly onHit = (p: GameEventMap['combat:hit']): void => {
    if (!p || p.victimId === PLAYER_ID) return;
    this.bots.hit(p.victimId, p.killed === true);
    const pos = this.bots.positionOf(p.victimId, this.scratch);
    if (!pos) return;
    const hitY = pos.y + (p.headshot ? 1.66 : 1.28) + (this.rnd() - 0.5) * 0.18;
    const jitter = (this.rnd() - 0.5) * 0.16;
    const playerHit = p.attackerId === PLAYER_ID;
    if (playerHit) {
      // Spelarens skott mot en bot saknar combat:impact – avsluta spåret vid
      // träffpunkten på soldaten i stället.
      this.playerShot.hit(pos.x + jitter, hitY, pos.z - jitter);
      // Diskret blod-/dammstänk i träffögonblicket (utöver gnistor och damm).
      for (let i = 0; i < 2; i += 1) {
        this.dust.spawn({
          x: pos.x + (this.rnd() - 0.5) * 0.24, y: hitY + (this.rnd() - 0.5) * 0.12, z: pos.z + (this.rnd() - 0.5) * 0.24,
          color: 0x8a2a1d, size: 0.13 + this.rnd() * 0.06, grow: 1.6,
          life: 0.2 + this.rnd() * 0.08, opacity: 0.44,
          vx: (this.rnd() - 0.5) * 1.1, vy: 0.35 + this.rnd() * 0.5, vz: (this.rnd() - 0.5) * 1.1, drag: 4.5,
        });
      }
    }
    this.sparks.spawn({
      x: pos.x + jitter, y: hitY, z: pos.z - jitter, color: 0xffe6b0,
      size: 0.16, grow: 1.6, life: 0.12, opacity: 0.9, vy: 0.4, drag: 4,
    });
    this.dust.spawn({
      x: pos.x, y: hitY, z: pos.z, color: 0xbdb4a4,
      size: 0.22, grow: 1.5, life: 0.26, opacity: 0.26, vy: 0.35, drag: 3,
    });
  };

  private readonly onKill = (p: GameEventMap['combat:kill']): void => {
    if (!p || p.victimId === PLAYER_ID) return;
    this.bots.hit(p.victimId, true);
    const pos = this.bots.positionOf(p.victimId, this.scratch);
    if (!pos) return;
    const { x, y, z } = pos;

    // Restrained burst: a little dust around the collapsing body and a few hot
    // flecks, for a shot or two of impact feedback.
    this.dust.spawn({
      x, y: y + 0.3, z, color: 0xc7baa4,
      size: 0.55, grow: 1.9, life: 0.6, opacity: 0.3, vy: 0.25, drag: 1.5,
    });
    this.dust.spawn({
      x: x + 0.2, y: y + 0.2, z, color: 0xc7baa4,
      size: 0.35, grow: 1.8, life: 0.48, opacity: 0.24, vx: 0.2, vy: 0.2, vz: 0.1, drag: 1.5,
    });
    for (let i = 0; i < 4; i += 1) {
      this.sparks.spawn({
        x: x + (this.rnd() - 0.5) * 0.34, y: y + 1.0 + this.rnd() * 0.5, z: z + (this.rnd() - 0.5) * 0.34,
        color: 0xffd99a, size: 0.13 + this.rnd() * 0.1, grow: 1.5,
        life: 0.16 + this.rnd() * 0.12, opacity: 0.8,
        vx: (this.rnd() - 0.5) * 2, vy: 0.6 + this.rnd() * 1.2, vz: (this.rnd() - 0.5) * 2, drag: 4,
      });
    }
  };

  // --- Per-frame ----------------------------------------------------------------
  /** Advance timers and pools. Pass dt = 0 while paused so everything freezes. */
  update(rawDt: number, camera: THREE.Camera | null): void {
    if (this.disposed) return;
    const dt = clamp(finite(rawDt, 0), 0, 0.05);

    // Skott utan träff/impact (t.ex. i skyn): dra ett spår längs siktlinjen.
    this.playerShot.fallback();

    this.flashTimer = Math.max(0, this.flashTimer - dt);
    this.kickTimer = Math.max(0, this.kickTimer - dt);
    this.lightTimer = Math.max(0, this.lightTimer - dt);
    this.impactCooldown = Math.max(0, this.impactCooldown - dt);
    this.tracers.update(dt);
    this.sparks.update(dt);
    this.dust.update(dt);
    this.casings.update(dt);
    this.decals.update(dt);

    const k = this.lightLife > 0 ? clamp(this.lightTimer / this.lightLife, 0, 1) : 0;
    this.muzzleLight.intensity = this.lightPeak * k * k;
    if (camera) {
      this.cameraPos.copy(camera.position);
      camera.getWorldDirection(this.fwd);
      this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      this.playerShot.syncCamera((camera as THREE.PerspectiveCamera).fov);
      this.muzzleLight.position
        .copy(camera.position)
        .addScaledVector(this.fwd, 0.62)
        .addScaledVector(this.right, 0.14)
        .addScaledVector(this.up, -0.14);
    }
  }

  /** Drop transient visuals: returning to the menu or starting a fresh match. */
  reset(): void {
    this.flashTimer = 0;
    this.kickTimer = 0;
    this.lightTimer = 0;
    this.impactCooldown = 0;
    this.playerShot.reset();
    this.muzzleLight.intensity = 0;
    this.tracers.clear();
    this.sparks.clear();
    this.dust.clear();
    this.casings.reset();
    this.decals.reset();
  }

  /** Skrivskyddad diagnostik för browser-QA (antal aktiva objekt i poolerna). */
  get diagnostics(): {
    casings: number; casingsCapacity: number; decals: number; decalsCapacity: number; tracers: number;
  } {
    return {
      casings: this.casings.liveCount,
      casingsCapacity: this.casings.capacity,
      decals: this.decals.liveCount,
      decalsCapacity: this.decals.capacity,
      tracers: this.tracers.liveCount,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const cleanup of this.cleanups) cleanup();
    this.cleanups.length = 0;
    this.reset();
    this.tracers.dispose();
    this.sparks.dispose();
    this.dust.dispose();
    this.casings.dispose();
    this.decals.dispose();
    this.scene.remove(this.muzzleLight);
    this.muzzleLight.removeFromParent();
    this.muzzleLight.dispose();
    this.glowTex.dispose();
  }
}
