import * as THREE from 'three';
import type { ArenaTheme } from '../data/types';
import { WEAPONS, WEAPON_ORDER, type WeaponId } from '../data/weapons';
import type { ViewModelInput } from './types';
import { createVMResources } from './viewmodel-materials';
import { VMKit, type WeaponRig } from './viewmodel-kit';
import { buildCarbine } from './viewmodel-carbine';
import { buildSmg } from './viewmodel-smg';
import { buildMarksman } from './viewmodel-marksman';
import { composeRootPose, poseRigParts, type RigSlot } from './viewmodel-choreography';
import { sightStates, type SightState } from './viewmodel-sights';
import {
  classifyState,
  evaluateReload,
  RELOAD_TILT,
  type LeftHandTarget,
  type ReloadStage,
  type ViewModelState,
} from './viewmodel-animation';

export type { ViewModelInput, ViewModelPose } from './types';

/**
 * GRÅBOX — first-person viewmodel (presentationens huvudroll).
 *
 * En vapenrigg + två ledade handskar/ärmar ritas i en egen scen och kamera
 * efter världen, så de aldrig klipper in i väggar. Modulen är ren presentation:
 * simuleringen äger ammo, ADS, omladdningstimer och skott. Här blir det
 * tidsstyrda koreografi i `viewmodel-choreography.ts` + `viewmodel-animation.ts`:
 *
 *   idle      andning, liten viktförskjutning och siktvandring
 *   walk      stegsynkad bob, dubbelstuds och sidoroll
 *   sprint    låg beredskap, kraftig roll och bredare steg
 *   ADS       mjuk höft → siktlinje, lugnare andning, ärmar utanför vägen
 *   fire      rekyl, mantel-/slutstyckescykel och mynningsflamma
 *   reload    tilt → hand till magasin → ut → nytt in → sätta → mantel → tillbaka
 *   equip     färskt vapen reser sig in i bild (matchstart / respawn)
 *   swap      samma resning med tyngre roll vid vapenbyte
 *
 * Ankarpunkter och delar (magasin, slutstycke, handpositioner) ligger per vapen
 * i `viewmodel-carbine.ts`, `viewmodel-smg.ts` och `viewmodel-marksman.ts`.
 *
 * Tillgångsnot: Quaternius CC0-vapen-GLB är statiska enmesh-modeller utan
 * separata magasin-/slutstycken eller klipp. För att få riktiga magasin- och
 * mantelrörelser plus gripande armar används därför den ledade modulära riggen
 * i huvudvyn; GLB-filerna finns kvar och är dokumenterade i CREDITS.md.
 */

export interface ViewModelDebug {
  state: ViewModelState;
  weaponId: WeaponId;
  reloadStage: ReloadStage;
  leftTarget: LeftHandTarget;
  switchKind: 'equip' | 'swap';
  switchProgress: number;
  reloadProgress: number;
  ads: number;
  sprint: number;
  walk: number;
  fire: number;
  bolt: number;
  magDrop: number;
  arms: boolean;
  /** Laddstatus för de Blender-byggda siktet (assetStatus-nyckel → state). */
  sights: Record<string, SightState>;
}

export interface ViewModel {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly debug: ViewModelDebug;
  update(time: number, input: ViewModelInput, visible: boolean): void;
  /** Start a fresh tower-up animation (match start / respawn). */
  equip(): void;
  setEnvironment(env: THREE.Texture | null): void;
  resize(aspect: number): void;
  dispose(): void;
}

const FOV = 54;
const EQUIP_TIME = 0.58;
/** Narrow windows pull the hip pose toward the centre; ADS always stays centred. */
const ASPECT_SHIFT = 0.11;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const num = (v: number | undefined, fallback: number, lo: number, hi: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;

function emptyDebug(): ViewModelDebug {
  return {
    state: 'idle',
    weaponId: 'carbine',
    reloadStage: 'ready',
    leftTarget: 'support',
    switchKind: 'equip',
    switchProgress: 1,
    reloadProgress: 0,
    ads: 0,
    sprint: 0,
    walk: 0,
    fire: 0,
    bolt: 0,
    magDrop: 0,
    arms: true,
    sights: {},
  };
}

export function createViewModel(theme: ArenaTheme): ViewModel {
  const scene = new THREE.Scene();
  scene.name = 'grabox-viewmodel';
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.01, 6);
  camera.name = 'grabox-viewmodel-camera';

  // --- Resources and the three armed weapon rigs --------------------------------
  const resources = createVMResources(theme);
  const kit = new VMKit(resources.palette);
  const rigs: Record<WeaponId, WeaponRig> = {
    carbine: buildCarbine(kit),
    smg: buildSmg(kit),
    marksman: buildMarksman(kit),
  };
  const root = new THREE.Group();
  root.name = 'viewmodel-root';
  scene.add(root);
  const slots = new Map<WeaponId, RigSlot>();
  for (const id of WEAPON_ORDER) {
    const rig = rigs[id];
    rig.group.visible = false;
    root.add(rig.group);
    const mag = rig.magazine;
    slots.set(id, {
      rig,
      magRest: mag ? mag.position.clone() : new THREE.Vector3(),
      magRestRot: mag ? mag.rotation.clone() : new THREE.Euler(),
    });
  }

  // --- Viewmodel lighting: warm low-sun key, cool fill, warm rim, bounce; the
  // world's PMREM environment (setEnvironment) supplies the metal reflections. ---
  const hemi = new THREE.HemisphereLight(0xb9c9e6, 0x5a4636, 1.0);
  const key = new THREE.DirectionalLight(0xffd3a4, 2.7);
  key.position.set(-1.3, 1.8, 0.9);
  const fill = new THREE.DirectionalLight(0x9db4e0, 0.95);
  fill.position.set(1.6, 0.4, 0.7);
  const rim = new THREE.DirectionalLight(0xff9a55, 1.5);
  rim.position.set(0.5, 0.9, -1.6);
  const bounce = new THREE.DirectionalLight(0x8d7a62, 0.38);
  bounce.position.set(0.2, -1.2, 0.5);
  scene.add(hemi, key, fill, rim, bounce);

  // --- Mutable animation state ---------------------------------------------------
  let aspectX = 0;
  let disposed = false;
  let lastTime = -1;
  let current: WeaponId = 'carbine';
  let switchT = 1;
  let switchDur = 0.3;
  let switchKind: 'equip' | 'swap' = 'equip';
  let adsSm = 0;
  let sprintSm = 0;
  let crouchSm = 0;
  let fireSm = 0;
  let flashSm = 0;
  let kickSm = 0;
  let walkSm = 0;
  const debug = emptyDebug();

  return {
    scene,
    camera,
    get debug(): ViewModelDebug {
      return debug;
    },

    equip(): void {
      if (disposed) return;
      switchT = 0;
      switchDur = EQUIP_TIME;
      switchKind = 'equip';
    },

    setEnvironment(env: THREE.Texture | null): void {
      if (disposed) return;
      scene.environment = env;
      scene.environmentIntensity = 0.86;
    },

    resize(aspect: number): void {
      if (disposed) return;
      const ratio = Number.isFinite(aspect) && aspect > 0.05 ? Math.min(6, aspect) : 16 / 9;
      camera.aspect = ratio;
      camera.updateProjectionMatrix();
      aspectX = Math.max(-0.115, Math.min(0.05, (ratio - 16 / 9) * ASPECT_SHIFT));
    },

    update(time: number, input: ViewModelInput, visible: boolean): void {
      if (disposed) return;
      const now = Number.isFinite(time) ? time : 0;
      let dt = lastTime < 0 ? 1 / 60 : now - lastTime;
      if (!(dt >= 0)) dt = 0;
      if (dt > 0.05) dt = 0.05;
      lastTime = now;
      const k = (rate: number): number => 1 - Math.exp(-dt * rate);

      // --- Read input defensively -------------------------------------------------
      const wanted: WeaponId = input.weaponId !== undefined && input.weaponId in rigs ? input.weaponId : 'carbine';
      if (wanted !== current) {
        current = wanted;
        switchT = 0;
        switchDur = Math.max(0.24, WEAPONS[wanted].switchTime);
        switchKind = 'swap';
      }
      if (visible && switchT < 10) switchT += dt;

      const slot = slots.get(current)!;
      const rig = slot.rig;
      const adsRaw = num(input.ads, 0, 0, 1);
      const reloadRaw = num(input.reload, -1, -1, 1);
      const reloadActive = reloadRaw >= 0;
      const reloadProgress = reloadActive ? clamp01(reloadRaw) : 0;
      const fireRaw = num(input.fireKick, 0, 0, 1.2);
      const flashRaw = num(input.muzzleFlash, 0, 0, 1);
      const bobPhase = num(input.bobPhase, 0, -1e6, 1e6);
      const bobAmount = num(input.bobAmount, 0, 0, 2);

      // --- Smooth renderer feedback -------------------------------------------------
      adsSm += (adsRaw - adsSm) * k(26);
      sprintSm += (num(input.sprint, 0, 0, 1) - sprintSm) * k(num(input.sprint, 0, 0, 1) > sprintSm ? 30 : 11);
      crouchSm += (num(input.crouch, 0, 0, 1) - crouchSm) * k(12);
      fireSm += (fireRaw - fireSm) * k(42);
      kickSm += (num(input.kick, 0, -0.5, 0.5) - kickSm) * k(30);
      flashSm += (flashRaw - flashSm) * k(46);
      if (flashSm < 0.004) flashSm = 0;
      walkSm += (bobAmount - walkSm) * k(8);

      // --- Reload timeline, root pose and weapon-local parts -------------------------
      const motion = evaluateReload(reloadActive ? reloadProgress : -1, {
        tilt: RELOAD_TILT[current] ?? 1,
      });
      const pose = composeRootPose(rig, {
        time: now,
        adsSm,
        adsRaw,
        sprintSm,
        crouchSm,
        fireSm,
        kickSm,
        bobPhase,
        bobAmount,
        swayX: num(input.swayX, 0, -0.2, 0.2),
        swayY: num(input.swayY, 0, -0.2, 0.2),
        switchT,
        switchDur,
        switchKind,
        reload: motion,
        aspectX,
      });
      rig.group.position.set(pose.px, pose.py, pose.pz);
      rig.group.rotation.set(pose.rx, pose.ry, pose.rz);
      const parts = poseRigParts(slot, {
        time: now,
        weaponId: current,
        motion,
        bobAmount,
        bobPhase,
        fireSm,
        fireRaw,
      });

      // --- Visibility, muzzle flash + light for the active weapon only ---------------
      root.visible = visible;
      for (const id of WEAPON_ORDER) {
        const r = rigs[id];
        const on = r === rig && visible && !pose.scopeHidden;
        r.group.visible = on;
        r.flash.set(on ? flashSm : 0, now);
      }

      // --- Diagnostics for browser QA -------------------------------------------------
      const switchProgress = clamp01(switchT / Math.max(0.05, switchDur));
      debug.state = classifyState({
        reloading: reloadActive,
        switching: switchProgress < 1,
        equipKind: switchKind,
        fire: fireRaw,
        ads: adsSm,
        sprint: sprintSm,
        walk: walkSm,
      });
      debug.weaponId = current;
      debug.reloadStage = motion.stage;
      debug.leftTarget = motion.leftTarget;
      debug.switchKind = switchKind;
      debug.switchProgress = switchProgress;
      debug.reloadProgress = reloadProgress;
      debug.ads = adsSm;
      debug.sprint = sprintSm;
      debug.walk = walkSm;
      debug.fire = fireRaw;
      debug.bolt = parts.bolt;
      debug.magDrop = parts.magDrop;
      debug.arms = parts.arms;
      debug.sights = sightStates();
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      scene.environment = null;
      for (const id of WEAPON_ORDER) {
        const rig = rigs[id];
        rig.flash.set(0, 0);
        rig.dispose?.();
        rig.group.clear();
      }
      scene.remove(root, hemi, key, fill, rim, bounce);
      scene.clear();
      for (const geo of kit.geoms) geo.dispose();
      kit.geoms.length = 0;
      resources.dispose();
    },
  };
}
