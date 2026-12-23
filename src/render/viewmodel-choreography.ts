import type * as THREE from 'three';
import { smoothstep, type WeaponRig } from './viewmodel-kit';
import type { WeaponId } from '../data/weapons';
import type { ReloadMotion } from './viewmodel-animation';
import { poseSleeve } from './viewmodel-hands';

/**
 * GRÅBOX — viewmodel-choreografi (ren poseberäkning, inga DOM-/GPU-objekt).
 *
 * Delar upp `viewmodel.ts` i två tydliga steg:
 *  1. `composeRootPose` lägger ihop höft-/ADS-pose med andning, gångbob, sway,
 *     hopp, sprint, omladdning, rekyl och vapenbyte till vapenrötter;
 *  2. `poseRigParts` animerar magasin, mantel/slutstycke, vänsterhanden och
 *     ärmarna i vapnets lokala rum.
 *
 * Alla kurvor är tidsstyrda och deterministiska; `viewmodel.ts` äger state och
 * skickar in de utjämnade värdena per bildruta.
 */

export interface RigSlot {
  rig: WeaponRig;
  magRest: THREE.Vector3;
  magRestRot: THREE.Euler;
}

export interface RootPoseInput {
  time: number;
  adsSm: number;
  /** Rå ADS-progress från simuleringen (styr marksman-scopets överlämning). */
  adsRaw: number;
  sprintSm: number;
  crouchSm: number;
  fireSm: number;
  kickSm: number;
  bobPhase: number;
  bobAmount: number;
  swayX: number;
  swayY: number;
  switchT: number;
  switchDur: number;
  switchKind: 'equip' | 'swap';
  reload: ReloadMotion;
  aspectX: number;
}

export interface RootPose {
  px: number;
  py: number;
  pz: number;
  rx: number;
  ry: number;
  rz: number;
  scopeHidden: boolean;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lerp3 = (a: readonly number[], b: readonly number[], t: number): [number, number, number] => [
  lerp(a[0] ?? 0, b[0] ?? 0, t),
  lerp(a[1] ?? 0, b[1] ?? 0, t),
  lerp(a[2] ?? 0, b[2] ?? 0, t),
];

/** Rotera en vektor med THREE.Euler-ordningen 'XYZ' (R = Rx · Ry · Rz). */
function rotateXyz(x: number, y: number, z: number, v: readonly number[]): [number, number, number] {
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  const vx = v[0] ?? 0, vy = v[1] ?? 0, vz = v[2] ?? 0;
  const x1 = cz * vx - sz * vy, y1 = sz * vx + cz * vy; // Rz
  const x2 = cy * x1 + sy * vz, z2 = -sy * x1 + cy * vz; // Ry
  return [x2, cx * y1 - sx * z2, sx * y1 + cx * z2]; // Rx
}

/** Compose the weapon root from hip/ADS anchor and every additive layer. */
export function composeRootPose(rig: WeaponRig, p: RootPoseInput): RootPose {
  const now = p.time;
  const a = smoothstep(0, 1, clamp01(p.adsSm));
  const sp = p.sprintSm * (1 - 0.82 * a);
  const bobW = p.bobAmount * (1 - 0.62 * a);
  const swayW = 1 - 0.42 * a;
  const crouchW = p.crouchSm * (1 - 0.4 * a);
  const fire = p.fireSm * rig.kick;

  let px = rig.hipPos[0] + (rig.adsPos[0] - rig.hipPos[0]) * a;
  let py = rig.hipPos[1] + (rig.adsPos[1] - rig.hipPos[1]) * a;
  let pz = rig.hipPos[2] + (rig.adsPos[2] - rig.hipPos[2]) * a;
  let rx = rig.hipRot[0] + (rig.adsRot[0] - rig.hipRot[0]) * a;
  let ry = rig.hipRot[1] + (rig.adsRot[1] - rig.hipRot[1]) * a;
  let rz = rig.hipRot[2] + (rig.adsRot[2] - rig.hipRot[2]) * a;
  px += p.aspectX * (1 - a);

  // Idle: layered breathing, slow weight shift and a tiny sight wander.
  const idleW = 1 - 0.6 * a;
  px += Math.sin(now * 0.7 + 1.1) * 0.0018 * idleW + Math.sin(now * 0.31) * 0.0012 * idleW;
  py += Math.sin(now * 1.25) * 0.0028 * idleW + Math.sin(now * 0.47 + 0.6) * 0.0014 * idleW;
  rx += Math.sin(now * 0.9 + 0.4) * 0.0040 * idleW;
  ry += Math.sin(now * 0.6) * 0.0046 * idleW;
  rz += Math.sin(now * 0.42 + 0.8) * 0.0050 * idleW;

  // Walk: step-synced bob, double-bounce and lateral roll.
  px += Math.sin(p.bobPhase) * 0.0155 * bobW;
  py -= Math.abs(Math.sin(p.bobPhase)) * 0.0115 * bobW;
  rx += Math.cos(p.bobPhase * 2) * 0.010 * bobW;
  ry += Math.cos(p.bobPhase) * 0.009 * bobW;
  rz += Math.sin(p.bobPhase) * 0.024 * bobW;

  // Look-lag sway, slightly damped in ADS.
  px += p.swayX * 0.62 * swayW;
  py += p.swayY * 0.46 * swayW;
  rx += p.swayY * 1.0 * swayW;
  ry += p.swayX * 1.5 * swayW;
  rz += p.swayX * 0.9 * swayW;

  // Jump lift / landing dip from the camera spring.
  py -= p.kickSm * 0.5;
  pz += p.kickSm * 0.14;
  rx -= p.kickSm * 0.45;
  rz += p.kickSm * 0.18;

  // Crouch: small settle toward the centre.
  py -= crouchW * 0.012;
  px += crouchW * 0.006;
  rx += crouchW * 0.02;

  // Sprint: low-ready drop + roll across the body (CoD-style).
  px -= sp * 0.04;
  py -= sp * 0.115;
  pz += sp * 0.055;
  rx -= sp * 0.15;
  ry += sp * 0.46;
  rz += sp * 0.57;
  py += Math.sin(p.bobPhase * 2) * 0.008 * sp;

  // Reload: tilt toward the camera, bounce at mag release / seat / rack.
  if (p.reload.active) {
    px += p.reload.bodyPos[0];
    py += p.reload.bodyPos[1];
    pz += p.reload.bodyPos[2];
    rx += p.reload.bodyRot[0];
    ry += p.reload.bodyRot[1];
    rz += p.reload.bodyRot[2];
  }

  // Fire recoil: punch back toward the camera, muzzle rise and side shake.
  const firePulse = fire * (0.84 + 0.16 * Math.sin(now * 71.0 + 0.4));
  pz += firePulse * 0.036;
  py += firePulse * 0.014;
  px += firePulse * 0.006 * Math.sin(now * 57.0 + 0.3);
  rx += firePulse * 0.058;
  ry += firePulse * 0.016 * Math.sin(now * 73.0 + 0.6);
  rz += firePulse * 0.024 * Math.sin(now * 59.0 + 1.9);

  // Weapon switch / equip: fresh gun rises from below with a roll and settle.
  const switchProgress = clamp01(p.switchT / Math.max(0.05, p.switchDur));
  const sw = 1 - easeOutCubic(switchProgress);
  const swW = sw * (1 - 0.35 * a);
  const swapWeight = p.switchKind === 'swap' ? 1 : 0.82;
  px += swW * (p.switchKind === 'swap' ? -0.035 : 0.012) * swapWeight;
  py -= swW * (p.switchKind === 'swap' ? 0.21 : 0.17);
  pz += swW * 0.05;
  rx -= swW * 0.44 * swapWeight;
  ry += swW * (p.switchKind === 'swap' ? 0.34 : 0.20) * swapWeight;
  rz += swW * (p.switchKind === 'swap' ? 0.40 : 0.26) * swapWeight;

  // Marksman: sink over ADS 0.41–0.55 (scope overlay takes over at 0.55).
  let scopeHidden = false;
  if (rig.hideAtAds !== null) {
    const fade = smoothstep(rig.hideAtAds - 0.14, rig.hideAtAds, p.adsRaw);
    py -= fade * 0.19;
    px += fade * 0.02;
    rx -= fade * 0.40;
    rz += fade * 0.24;
    scopeHidden = p.adsRaw >= rig.hideAtAds;
  }

  return { px, py, pz, rx, ry, rz, scopeHidden };
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

export interface RigPartInput {
  time: number;
  weaponId: WeaponId;
  motion: ReloadMotion;
  bobAmount: number;
  bobPhase: number;
  fireSm: number;
  fireRaw: number;
}

export interface RigPartResult {
  bolt: number;
  magDrop: number;
  arms: boolean;
}

/** Pose magazine, bolt, hands and sleeves in weapon-local space. */
export function poseRigParts(slot: RigSlot, p: RigPartInput): RigPartResult {
  const rig = slot.rig;
  let boltAmount = 0;
  if (p.motion.active) {
    boltAmount = p.motion.bolt;
  } else if (p.fireRaw > 0.001) {
    if (p.weaponId === 'marksman') {
      // Delayed, full back-and-forward cycle after the shot.
      const age = clamp01(1 - clamp01(p.fireRaw / 1.05));
      boltAmount = Math.sin(age * Math.PI) * 0.92;
    } else {
      boltAmount = Math.pow(clamp01(p.fireRaw), 0.78);
    }
  }
  if (rig.bolt) {
    const t = rig.bolt.travel;
    rig.bolt.group.position.set(t[0] * boltAmount, t[1] * boltAmount, t[2] * boltAmount);
  }

  if (rig.magazine) {
    const base = slot.magRest;
    const d = p.motion.active ? p.motion.magDrop : 0;
    const off = rig.magDrop.offset;
    const drot = rig.magDrop.rot;
    rig.magazine.position.set(base.x + off[0] * d, base.y + off[1] * d, base.z + off[2] * d);
    rig.magazine.rotation.set(
      slot.magRestRot.x + drot[0] * d,
      slot.magRestRot.y + drot[1] * d,
      slot.magRestRot.z + drot[2] * d,
    );
    rig.magazine.visible = !(p.motion.active && p.motion.magHidden);
  }

  // --- Left hand: support → magazine → charging handle; sleeve follows -------
  const left = rig.arms?.left;
  if (left) {
    let px = left.restPos[0], py = left.restPos[1], pz = left.restPos[2];
    let rx = left.restRot[0], ry = left.restRot[1], rz = left.restRot[2];
    const b = Math.min(1.25, p.bobAmount);
    px += Math.sin(p.bobPhase + 0.7) * 0.0050 * b + Math.sin(p.time * 0.9) * 0.0008;
    py += Math.sin(p.bobPhase * 2) * 0.0038 * b + Math.sin(p.time * 1.25 + 0.5) * 0.0012;
    rz += Math.sin(p.bobPhase) * 0.036 * b;
    rx += Math.cos(p.bobPhase * 2) * 0.018 * b;

    const pose = rig.reloadPose;
    if (p.motion.active && pose) {
      const g = p.motion.grab;
      // Vänsterhandens greppunkt följer magasinet: rotera kring magbrunnen med
      // magasinets tippning och lägg på dess translationsdelta, så handen sitter
      // kvar på magasinet hela vägen ut/in i stället för att sväva vid brunnen.
      const d = p.motion.magDrop;
      const base = slot.magRest, off = rig.magDrop.offset, drot = rig.magDrop.rot;
      let [tx, ty, tz] = pose.magPos;
      let [trx, tryy, trz] = pose.magRot;
      if (rig.magazine) {
        const rel: [number, number, number] = [pose.magPos[0] - base.x, pose.magPos[1] - base.y, pose.magPos[2] - base.z];
        const [ox, oy, oz] = rotateXyz(drot[0] * d, drot[1] * d, drot[2] * d, rel);
        tx = base.x + off[0] * d + ox; ty = base.y + off[1] * d + oy; tz = base.z + off[2] * d + oz;
        trx += drot[0] * d; tryy += drot[1] * d; trz += drot[2] * d;
      }
      [px, py, pz] = lerp3([px, py, pz], [tx, ty, tz], g);
      [rx, ry, rz] = lerp3([rx, ry, rz], [trx, tryy, trz], g);
      // Liten extra nedåtdragning medan det gamla magasinet är ur bild.
      py -= 0.014 * p.motion.carry; pz += 0.006 * p.motion.carry; rz += 0.035 * p.motion.carry;
      const c = p.motion.charge;
      const travel = rig.bolt?.travel ?? [0, 0, 0];
      const chargePos: [number, number, number] = [
        pose.chargePos[0] + travel[0] * 0.72 * p.motion.bolt,
        pose.chargePos[1] + travel[1] * 0.72 * p.motion.bolt,
        pose.chargePos[2] + travel[2] * 0.72 * p.motion.bolt,
      ];
      [px, py, pz] = lerp3([px, py, pz], chargePos, c);
      [rx, ry, rz] = lerp3([rx, ry, rz], pose.chargeRot, c);
    }
    left.hand.position.set(px, py, pz);
    left.hand.rotation.set(rx, ry, rz);
    poseSleeve(left);
  }

  // --- Right hand: locked to the grip, with a tiny fire flinch ----------------
  const right = rig.arms?.right;
  if (right) {
    const fire = p.fireSm * rig.kick;
    right.hand.position.set(
      right.restPos[0],
      right.restPos[1] - 0.0015 * fire,
      right.restPos[2] + 0.0035 * fire,
    );
    right.hand.rotation.set(
      right.restRot[0] + 0.014 * fire,
      right.restRot[1],
      right.restRot[2] - 0.010 * fire,
    );
    poseSleeve(right);
  }

  return { bolt: boltAmount, magDrop: p.motion.active ? p.motion.magDrop : 0, arms: !!rig.arms };
}
