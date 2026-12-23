import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import type { BotRenderState } from '../sim/types';
import { createNameplate, type Nameplate } from './bot-health';
import type { BotAssets } from './bot-swat';

/**
 * En poolad SWAT-soldat med riktig skelettanimation (CC0, Quaternius).
 *
 * Ansiktsriktning: modellen är vänd mot −Z (samma konvention som den
 * procedurella reservboten), fötterna på y=0. `Idle_Gun`/`Idle_Gun_Pointing`
 * används stillastående, `Walk`/`Run_Shoot` i rörelse, `Gun_Shoot` som
 * överlagrad en-skottsanimation när boten avfyrar och `Death` när den dör.
 * Den lilla pistolen följer höger handled (Wrist.R) varje bildruta så att den
 * sitter kvar i handen genom alla animationer, inklusive dödsfallet.
 */

const LABEL_Y = 2.22;
const DEATH_HIDE_AFTER = 1.45;
const FLASH_DECAY = 7.5;
const SHOOT_HOLD = 0.5;
const WHITE = new THREE.Color(0xffffff);

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const finite = (v: number | undefined, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/** Stämmer med den ljusare, varma kvällsbelysningen i världen. */
const MAT_LOOK: Record<string, { color: number; roughness: number; metalness: number }> = {
  Swat: { color: 0x5c6773, roughness: 0.55, metalness: 0.28 },
  Swat_Black: { color: 0x343a42, roughness: 0.6, metalness: 0.32 },
  Skin: { color: 0xc49770, roughness: 0.72, metalness: 0.02 },
  Visor: { color: 0x0b0e12, roughness: 0.18, metalness: 0.55 },
  DarkWood: { color: 0x5a3d29, roughness: 0.7, metalness: 0.08 },
  Wood: { color: 0x6b4a30, roughness: 0.7, metalness: 0.06 },
  Metal: { color: 0x7a8188, roughness: 0.4, metalness: 0.7 },
  Black: { color: 0x26292e, roughness: 0.55, metalness: 0.35 },
  DarkMetal: { color: 0x3a4048, roughness: 0.48, metalness: 0.55 },
  Black2: { color: 0x1c1f23, roughness: 0.6, metalness: 0.3 },
};

export class BotGlbAvatar {
  readonly root = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly materials: THREE.MeshStandardMaterial[] = [];
  private readonly baseEmissive = new Map<THREE.MeshStandardMaterial, THREE.Color>();
  private readonly baseIntensity = new Map<THREE.MeshStandardMaterial, number>();
  private readonly label: Nameplate;
  private readonly accentColor: THREE.Color;
  private readonly wrist: THREE.Object3D | null;
  private readonly pistol: THREE.Group | null;
  private readonly tmp = new THREE.Vector3();

  private current = '';
  private lastYaw = 0;
  private deathT = 0;
  private deathStarted = false;
  private shootT = 0;
  private flash = 0;
  private alive = false;
  private hasLived = false;
  private dormant = 0;

  constructor(bot: BotRenderState, assets: BotAssets) {
    this.root.name = `bot:${typeof bot.id === 'string' ? bot.id : 'unknown'}`;
    this.root.rotation.order = 'YXZ';
    this.accentColor = new THREE.Color(finite(bot.accent, 0xffd166));

    const model = cloneSkeleton(assets.template) as THREE.Group;
    model.name = 'bot-swat';
    this.root.add(model);
    this.adoptMaterials(model, false);

    // GLTFLoader sanerar nodnamn (Wrist.R → WristR); stöd båda varianterna.
    this.wrist = model.getObjectByName('WristR') ?? model.getObjectByName('Wrist.R') ?? null;
    let pistol: THREE.Group | null = null;
    if (assets.pistol) {
      pistol = assets.pistol.clone(true) as THREE.Group;
      pistol.name = 'bot-pistol';
      pistol.visible = false;
      this.root.add(pistol);
      this.adoptMaterials(pistol, true);
    }
    this.pistol = pistol;

    // --- Animation actions (alla klipp heter "CharacterArmature|<namn>") ------
    this.mixer = new THREE.AnimationMixer(model);
    const byName = new Map<string, THREE.AnimationClip>();
    for (const clip of assets.animations) {
      const short = clip.name.includes('|') ? clip.name.slice(clip.name.lastIndexOf('|') + 1) : clip.name;
      byName.set(short, clip);
    }
    for (const name of ['Idle_Gun', 'Idle_Gun_Pointing', 'Walk', 'Run', 'Run_Shoot', 'Gun_Shoot', 'Death']) {
      const clip = byName.get(name);
      if (clip) this.actions.set(name, this.mixer.clipAction(clip));
    }

    this.label = createNameplate(bot.name, bot.accent);
    this.label.sprite.position.set(0, LABEL_Y, 0);
    this.label.sprite.visible = false;
    this.root.add(this.label.sprite);
    this.root.visible = false;
    this.applyFlash(0);
  }

  /** Klona material per bot så hit-flash och accenten aldrig smittar andra. */
  private adoptMaterials(object: THREE.Object3D, isPistol: boolean): void {
    object.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh !== true) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const source = mesh.material;
      const multi = Array.isArray(source);
      const list: THREE.Material[] = Array.isArray(source) ? source : [source];
      const clones: THREE.Material[] = [];
      for (const material of list) {
        if (!(material instanceof THREE.MeshStandardMaterial)) {
          clones.push(material);
          continue;
        }
        const clone = material.clone();
        const look = MAT_LOOK[material.name];
        if (look) {
          clone.color.setHex(look.color);
          clone.roughness = look.roughness;
          clone.metalness = look.metalness;
        }
        clone.envMapIntensity = 0.85;
        if (!isPistol && material.name === 'Visor') {
          clone.emissive.copy(this.accentColor);
          clone.emissiveIntensity = 0.9;
          clone.color.setHex(0x0b0e12);
        } else {
          clone.emissive.setRGB(0, 0, 0);
          clone.emissiveIntensity = 0;
        }
        clone.needsUpdate = true;
        this.materials.push(clone);
        this.baseEmissive.set(clone, clone.emissive.clone());
        this.baseIntensity.set(clone, clone.emissiveIntensity);
        clones.push(clone);
      }
      mesh.material = multi ? clones : clones[0] ?? mesh.material;
    });
  }

  get dormantFor(): number {
    return this.dormant;
  }

  markSeen(): void {
    this.dormant = 0;
  }

  hideForNow(dt: number): void {
    this.dormant += Math.max(0, dt);
    this.alive = false;
    this.deathT = 0;
    this.deathStarted = false;
    this.root.visible = false;
    this.label.sprite.visible = false;
  }

  /** combat:hit -> vit blink över hela modellen; dödliga träffar blinkar hårdare. */
  hit(lethal = false): void {
    this.flash = lethal ? 1 : 0.9;
  }

  /** bot:fired -> spela en-skottsanimationen (pistolhanden rycker till). */
  fire(): void {
    if (!this.alive || this.deathStarted) return;
    this.shootT = SHOOT_HOLD;
    this.crossfadeTo('Gun_Shoot', 0.05, true);
  }

  getPosition(target: THREE.Vector3): THREE.Vector3 {
    return target.set(this.root.position.x, this.root.position.y, this.root.position.z);
  }

  update(bot: BotRenderState, dt: number, _time: number, camera: THREE.Vector3, zoomComp = 1): void {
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
    this.deathStarted = false;
    root.visible = true;
    root.rotation.x = 0;
    root.position.set(x, y, z);
    const yaw = finite(bot.yaw, this.lastYaw);
    this.lastYaw = yaw;
    root.rotation.y = yaw;

    const mode = bot.mode;
    const engaging = mode === 'engage' || mode === 'strafe';
    const speed = Math.max(0, finite(bot.speed, 0));
    const moving = speed > 0.25;
    const base = moving ? (speed > 2.0 ? 'Run_Shoot' : 'Walk') : engaging ? 'Idle_Gun_Pointing' : 'Idle_Gun';

    if (this.shootT > 0) this.shootT = Math.max(0, this.shootT - step);
    if (this.shootT <= 0) {
      if (this.current !== base) this.crossfadeTo(base, 0.18, false);
      const action = this.actions.get(this.current);
      if (action) action.setEffectiveTimeScale(base === 'Run_Shoot' ? clamp(speed / 3.6, 0.8, 1.4) : 1);
    }

    this.mixer.update(step);
    root.updateMatrixWorld(true);
    this.updatePistol(finite(bot.pitch, 0));

    this.flash = Math.max(0, this.flash - step * FLASH_DECAY);
    this.applyFlash(this.flash);

    this.label.setHealth(bot.health, bot.maxHealth);
    this.label.sprite.visible = true;
    const dx = camera.x - x;
    const dy = camera.y - (y + LABEL_Y);
    const dz = camera.z - z;
    const zoom = clamp(finite(zoomComp, 1), 0.2, 2.4);
    this.label.update(Math.sqrt(dx * dx + dy * dy + dz * dz) * zoom);
  }

  private crossfadeTo(name: string, fade: number, once: boolean): void {
    const next = this.actions.get(name);
    if (!next) return;
    const previous = this.current ? this.actions.get(this.current) : undefined;
    if (previous && previous !== next) previous.fadeOut(fade);
    if (previous === next) previous.stop();
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = once;
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.fadeIn(fade);
    next.play();
    this.current = name;
  }

  /** Håll pistolen i höger hand; positionen kommer från Wrist.R, riktningen från botens pitch. */
  private updatePistol(pitch: number): void {
    const pistol = this.pistol;
    if (!pistol) return;
    if (!this.wrist) {
      pistol.visible = false;
      return;
    }
    pistol.visible = true;
    this.wrist.getWorldPosition(this.tmp);
    this.root.worldToLocal(this.tmp);
    // Pistolens grepp ligger ca 8 cm under och 9 cm bakom bbox-centrum (24 cm modell).
    pistol.position.set(this.tmp.x, this.tmp.y + 0.075, this.tmp.z - 0.07);
    pistol.rotation.set(pitch * 0.9, 0, 0);
  }

  private revive(): void {
    this.hasLived = true;
    this.deathT = 0;
    this.deathStarted = false;
    this.flash = 0;
    this.shootT = 0;
    this.root.rotation.x = 0;
    this.root.visible = true;
    this.current = '';
    this.mixer.stopAllAction();
    this.crossfadeTo('Idle_Gun', 0.05, false);
    if (this.pistol) this.pistol.visible = true;
    this.applyFlash(0);
  }

  private updateDeath(x: number, y: number, z: number, step: number): void {
    const root = this.root;
    if (!this.deathStarted) {
      this.deathStarted = true;
      this.deathT = 0;
      this.current = '';
      this.mixer.stopAllAction();
      this.crossfadeTo('Death', 0.06, true);
      if (this.pistol) this.pistol.visible = false;
    }
    this.deathT += step;
    root.position.set(x, y, z);
    root.rotation.y = this.lastYaw;
    root.rotation.x = 0;
    root.visible = this.deathT < DEATH_HIDE_AFTER;
    this.label.sprite.visible = false;
    this.mixer.update(step);
    root.updateMatrixWorld(true);
    this.flash = Math.max(0, this.flash - step * FLASH_DECAY);
    this.applyFlash(this.flash);
  }

  private applyFlash(raw: number): void {
    const k = clamp(raw, 0, 1);
    for (const material of this.materials) {
      const base = this.baseEmissive.get(material);
      const intensity = this.baseIntensity.get(material) ?? 0;
      if (base) material.emissive.copy(base).lerp(WHITE, k * 0.55);
      material.emissiveIntensity = intensity + k * 2.3;
    }
  }

  dispose(): void {
    this.label.dispose();
    this.mixer.stopAllAction();
    this.root.traverse((object) => {
      const skinned = object as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh === true) skinned.skeleton?.dispose();
    });
    this.root.removeFromParent();
    this.root.clear();
    for (const material of this.materials) material.dispose();
    this.materials.length = 0;
    this.baseEmissive.clear();
    this.baseIntensity.clear();
    this.actions.clear();
  }
}
