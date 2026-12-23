import * as THREE from 'three';
import type { BotRenderState } from '../sim/types';
import { BotGlbAvatar } from './bot-avatar-glb';
import { createBotBaseMaterial } from './bot-kit';
import { BotAvatar } from './bot-view';
import { BASE_FOV } from './motion';
import { disposeBotAssets, loadBotAssets, type BotAssets } from './bot-swat';

/**
 * Pool of bot avatars keyed by BotRenderState.id. The stage root is added to
 * the world scene by the renderer, so bots inherit the map's lights, fog,
 * environment and shadow pass. New ids create an avatar, missing ids are hidden
 * immediately and evicted after a grace period (robust against roster changes
 * and fresh matches); returning ids are revived and re-armed cleanly.
 */

const EVICT_AFTER_SECONDS = 5;

type PooledAvatar = BotAvatar | BotGlbAvatar;

export class BotStage {
  readonly root = new THREE.Group();
  private readonly avatars = new Map<string, PooledAvatar>();
  private readonly baseMaterial: THREE.MeshStandardMaterial;
  private readonly cameraPos = new THREE.Vector3();
  private assets: BotAssets | null = null;
  private assetsResolved = false;
  private disposed = false;

  constructor() {
    this.root.name = 'bot-stage';
    this.baseMaterial = createBotBaseMaterial();
    // Riktiga SWAT-modeller laddas en gång; medan de laddas (några bildrutor)
    // skapas inga avatars, och om filen saknas faller vi tillbaka på den
    // procedurella soldaten. Statusen syns i window.__GRABOX__.getAssets().
    void loadBotAssets().then((assets) => {
      if (this.disposed) {
        disposeBotAssets(assets);
        return;
      }
      this.assets = assets;
      this.assetsResolved = true;
    });
  }

  /** Add the stage to the world scene. The renderer decides when it is removed. */
  attachTo(scene: THREE.Scene): void {
    if (this.disposed) return;
    if (this.root.parent !== scene) scene.add(this.root);
  }

  update(bots: readonly BotRenderState[], dt: number, time: number, camera: THREE.Camera): void {
    if (this.disposed || !this.assetsResolved) return;
    camera.getWorldPosition(this.cameraPos);
    // Keep nameplates a similar on-screen size when zoomed (marksman ADS):
    // dividing the effective distance by the zoom factor cancels the magnification.
    const fovDeg = (camera as THREE.PerspectiveCamera).fov;
    const fov = typeof fovDeg === 'number' && Number.isFinite(fovDeg) && fovDeg > 4 ? fovDeg : BASE_FOV;
    const zoomComp = Math.tan((fov * Math.PI) / 360) / Math.tan((BASE_FOV * Math.PI) / 360);
    const list: readonly BotRenderState[] = Array.isArray(bots) ? bots : [];
    const seen = new Set<string>();

    for (const bot of list) {
      if (!bot || typeof bot.id !== 'string' || bot.id.length === 0) continue;
      if (seen.has(bot.id)) continue;
      seen.add(bot.id);
      let avatar = this.avatars.get(bot.id);
      if (!avatar) {
        avatar = this.assets ? new BotGlbAvatar(bot, this.assets) : new BotAvatar(bot, this.baseMaterial);
        this.avatars.set(bot.id, avatar);
        this.root.add(avatar.root);
      }
      avatar.markSeen();
      avatar.update(bot, dt, time, this.cameraPos, zoomComp);
    }

    const evict: string[] = [];
    for (const [id, avatar] of this.avatars) {
      if (seen.has(id)) continue;
      avatar.hideForNow(dt);
      if (avatar.dormantFor > EVICT_AFTER_SECONDS) evict.push(id);
    }
    for (const id of evict) {
      const avatar = this.avatars.get(id);
      if (!avatar) continue;
      this.root.remove(avatar.root);
      avatar.dispose();
      this.avatars.delete(id);
    }
  }

  /** combat:hit / combat:kill: flash the matching avatar; unknown ids are ignored. */
  hit(botId: string, lethal = false): void {
    this.avatars.get(botId)?.hit(lethal);
  }

  /** bot:fired -> låt SWAT-avatarer spela skytteanimation. Procedurella botar ignorerar. */
  fire(botId: string): void {
    const avatar = this.avatars.get(botId);
    if (avatar instanceof BotGlbAvatar) avatar.fire();
  }

  /**
   * Feet position of a pooled, currently tracked bot (used to place hit/kill
   * sparks), or null when the id is unknown or dormant.
   */
  positionOf(botId: string, target: THREE.Vector3): THREE.Vector3 | null {
    const avatar = this.avatars.get(botId);
    if (!avatar || avatar.dormantFor > 0) return null;
    return avatar.getPosition(target);
  }

  /** Number of pooled avatars (diagnostics / tests). */
  get count(): number {
    return this.avatars.size;
  }

  clear(): void {
    for (const avatar of this.avatars.values()) {
      this.root.remove(avatar.root);
      avatar.dispose();
    }
    this.avatars.clear();
  }

  /** Remove every avatar and free geometries, materials and label textures. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    disposeBotAssets(this.assets);
    this.assets = null;
    this.root.removeFromParent();
    this.root.clear();
    this.baseMaterial.dispose();
  }
}
