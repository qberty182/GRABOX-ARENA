import { PLAYER } from '../data/config';
import { WEAPONS } from '../data/weapons';
import type { RenderFrame } from '../sim/types';
import type { ViewModelPose } from './types';

/**
 * Presentation-only camera motion for the first-person view: walk bob,
 * jump/land springs, sprint roll + FOV, ADS zoom and a short-lived recoil kick.
 * Pure math, no DOM/WebGL. The camera always sits at
 * `position.y + stance.eyeHeight` plus these small additive layers, and every
 * kick is a spring that returns to zero: the real aim (player.yaw/pitch) is
 * never overwritten, only decorated.
 */

export const BASE_FOV = 72;

const SPRINT_FOV_BONUS = 4;
const SPRINT_ROLL = 0.04;
const SPRINT_SINK = 0.045;
const SWAY_LIMIT = 0.05;
const MAX_PITCH_KICK = 0.075;
const MAX_YAW_KICK = 0.04;
const MAX_ROLL_KICK = 0.03;
const MAX_PUSH = 0.04;
/** Never put the eye closer than this to the feet / the arena floor. */
const EYE_FLOOR_CLEARANCE = 0.3;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const finite = (v: number | undefined, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/** Shortest signed angular difference, so sway survives yaw wrap-around. */
function angleDelta(a: number, b: number): number {
  const tau = Math.PI * 2;
  let d = (a - b) % tau;
  if (d > Math.PI) d -= tau;
  if (d < -Math.PI) d += tau;
  return d;
}

export interface MotionFrame {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
  fov: number;
  /** Viewmodel-facing bob/sway/kick parts; the renderer adds weapon + fire fields. */
  pose: ViewModelPose;
  /** Clamped ADS blend (0..1) forwarded to the viewmodel. */
  ads: number;
  /** Smoothed sprint blend (0..1) forwarded to the viewmodel. */
  sprint: number;
}

export class ViewMotion {
  private prevYaw = 0;
  private prevPitch = 0;
  private hasPrev = false;

  private bobPhase = 0;
  private bobAmount = 0;
  private swayX = 0;
  private swayY = 0;
  private fov = BASE_FOV;
  private sprintSmooth = 0;

  // Jump lift / landing dip and the viewmodel's matching dip.
  private camSpring = 0;
  private camVel = 0;
  private kickSpring = 0;
  private kickVel = 0;

  // Recoil kick: pitch / yaw / roll / backward shove, all springs around zero.
  private recoilPitch = 0;
  private recoilPitchVel = 0;
  private recoilYaw = 0;
  private recoilYawVel = 0;
  private rollKick = 0;
  private rollKickVel = 0;
  private push = 0;
  private pushVel = 0;

  private death = 0;
  private weaponId: string | null = null;
  private shots = 0;

  /** Called from the player:jump event: a small lift plus a viewmodel dip. */
  jump(): void {
    this.camVel += 0.2;
    this.kickVel += 0.62;
  }

  /** Called from player:land: the harder the impact, the deeper the dip. */
  land(rawImpact: number): void {
    const impact = finite(rawImpact, 6);
    const force = clamp(Math.abs(impact), 0, 16);
    this.camVel -= 0.1 + force * 0.052;
    this.kickVel -= 0.42 + force * 0.075;
  }

  /**
   * Called from weapon:fired. The simulation owns real recoil; this adds a
   * snappy visual kick on top of player.pitch/yaw that always springs back.
   * Magnitude follows the weapon's recoil payload (marksman > carbine > SMG).
   */
  recoil(rawPitch: number, rawYaw: number, rawKick: number): void {
    const pitch = Math.abs(finite(rawPitch, 0.015));
    const yaw = Math.abs(finite(rawYaw, 0.008));
    const kick = clamp(finite(rawKick, 0.9), 0.2, 2.2);
    this.shots += 1;
    // Impulses are tuned for the 60 fps semi-implicit spring below: the cam
    // kick peaks at roughly 0.8° (carbine), 0.55° (SMG) and 2.1° (marksman).
    this.recoilPitchVel += clamp(pitch * 40 + 0.045, 0.15, 2.2);
    const side = this.shots % 2 === 0 ? 1 : -1;
    this.recoilYawVel += side * clamp(yaw * 24 + 0.028, 0.08, 0.6);
    this.rollKickVel += (this.shots % 3 === 0 ? -1 : 1) * (0.22 + kick * 0.3);
    this.pushVel += 0.1 + kick * 0.14;
  }

  /** Drop all transient state: back to the menu or a fresh match. */
  reset(): void {
    this.prevYaw = 0;
    this.prevPitch = 0;
    this.hasPrev = false;
    this.bobPhase = 0;
    this.bobAmount = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.fov = BASE_FOV;
    this.sprintSmooth = 0;
    this.camSpring = 0;
    this.camVel = 0;
    this.kickSpring = 0;
    this.kickVel = 0;
    this.recoilPitch = 0;
    this.recoilPitchVel = 0;
    this.recoilYaw = 0;
    this.recoilYawVel = 0;
    this.rollKick = 0;
    this.rollKickVel = 0;
    this.push = 0;
    this.pushVel = 0;
    this.death = 0;
    this.weaponId = null;
    this.shots = 0;
  }

  update(frame: RenderFrame, dt: number, playing: boolean, reducedMotion: boolean): MotionFrame {
    const state = frame.player;
    const stance = frame.stance;
    const step = clamp(finite(dt, 0), 0, 0.05);
    const motion = reducedMotion ? 0.35 : 1;
    const kickScale = reducedMotion ? 0.55 : 1;

    // Track the look direction even while frozen so resuming never snaps.
    let dYaw = 0;
    let dPitch = 0;
    if (this.hasPrev) {
      dYaw = angleDelta(state.yaw, this.prevYaw);
      dPitch = state.pitch - this.prevPitch;
    }
    this.prevYaw = state.yaw;
    this.prevPitch = state.pitch;
    this.hasPrev = true;

    const ads = clamp(finite(frame.ads, 0), 0, 1);
    const sprintTarget = clamp(finite(frame.sprint, 0), 0, 1);
    const crouch = clamp(finite(stance?.crouchAmount, 0), 0, 1);
    const eyeHeight = finite(stance?.eyeHeight, PLAYER.eyeHeight);

    // Paused / menu / ended: integrate nothing, so the scene holds still.
    if (playing && step > 0) {
      const weapon = WEAPONS[frame.weaponId] ?? WEAPONS.carbine;
      if (this.weaponId !== null && this.weaponId !== frame.weaponId) {
        // Soft weight dip when the weapon changes; no need for an event.
        this.camVel -= 0.4;
        this.kickVel -= 0.5;
      }
      this.weaponId = frame.weaponId;

      // --- look-lag sway ---
      const lookScale = (1 - 0.55 * ads) * (1 - 0.55 * this.death);
      const targetX = clamp(dYaw * 1.7, -SWAY_LIMIT, SWAY_LIMIT) * lookScale;
      const targetY = clamp(-dPitch * 1.7, -SWAY_LIMIT * 0.8, SWAY_LIMIT * 0.8) * lookScale;
      const swayEase = 1 - Math.exp(-step * 11);
      this.swayX += (targetX - this.swayX) * swayEase;
      this.swayY += (targetY - this.swayY) * swayEase;

      // --- walk cycle ---
      const moving = state.grounded && state.speed > 0.6;
      const bobTarget = moving ? Math.min(1.35, state.speed / PLAYER.walkSpeed) : 0;
      this.bobAmount += (bobTarget - this.bobAmount) * (1 - Math.exp(-step * 7));
      if (moving) this.bobPhase += step * (4.4 + Math.min(state.speed, 9.5) * 0.82);

      // --- sprint blend + FOV: ADS zoom smooth, no sprint bonus while aiming ---
      this.sprintSmooth += (sprintTarget - this.sprintSmooth) * (1 - Math.exp(-step * 9));
      const adsFov = finite(weapon.adsFov, BASE_FOV);
      const bonus = SPRINT_FOV_BONUS * (reducedMotion ? 0.5 : 1);
      const targetFov =
        BASE_FOV + (adsFov - BASE_FOV) * ads + bonus * this.sprintSmooth * (1 - ads);
      this.fov += (targetFov - this.fov) * (1 - Math.exp(-step * 15));

      // --- death cam blend (tips over only once, eases back on respawn) ---
      const deathTarget = frame.playerAlive === false ? 1 : 0;
      this.death += (deathTarget - this.death) * (1 - Math.exp(-step * (deathTarget > this.death ? 5.2 : 9)));

      // --- jump / landing springs (semi-implicit Euler, stable for dt <= 0.05) ---
      this.camVel += (-160 * this.camSpring - 18 * this.camVel) * step;
      this.camSpring = clamp(this.camSpring + this.camVel * step, -0.22, 0.22);
      this.kickVel += (-190 * this.kickSpring - 21 * this.kickVel) * step;
      this.kickSpring = clamp(this.kickSpring + this.kickVel * step, -0.1, 0.16);

      // --- recoil springs: underdamped for a kick that snaps back ---
      this.recoilPitchVel += (-210 * this.recoilPitch - 24 * this.recoilPitchVel) * step;
      this.recoilPitch = clamp(this.recoilPitch + this.recoilPitchVel * step, -MAX_PITCH_KICK, MAX_PITCH_KICK);
      this.recoilYawVel += (-180 * this.recoilYaw - 22 * this.recoilYawVel) * step;
      this.recoilYaw = clamp(this.recoilYaw + this.recoilYawVel * step, -MAX_YAW_KICK, MAX_YAW_KICK);
      this.rollKickVel += (-140 * this.rollKick - 18 * this.rollKickVel) * step;
      this.rollKick = clamp(this.rollKick + this.rollKickVel * step, -MAX_ROLL_KICK, MAX_ROLL_KICK);
      this.pushVel += (-180 * this.push - 26 * this.pushVel) * step;
      this.push = clamp(this.push + this.pushVel * step, -MAX_PUSH, MAX_PUSH);
    }

    // --- compose the camera pose from the current state ---
    const d = this.death * this.death * (3 - 2 * this.death);
    const rightX = Math.cos(state.yaw);
    const rightZ = -Math.sin(state.yaw);
    const lateral = state.velocity.x * rightX + state.velocity.z * rightZ;
    const side = clamp(lateral / 8, -1, 1);

    // ADS, crouch and death all calm the bob; the pose stays in sync with the camera.
    const bobScale = (1 - 0.38 * crouch) * (1 - 0.7 * ads) * (1 - 0.6 * d) * motion;
    const bob = this.bobAmount * bobScale;
    const bobX = Math.sin(this.bobPhase) * 0.014 * bob;
    const bobY = Math.sin(this.bobPhase * 2) * 0.02 * bob;
    const bobRoll = Math.sin(this.bobPhase) * 0.006 * bob;

    // ADS suppresses almost all of the sprint cant (the sim also drops sprint).
    const sprintBlend = this.sprintSmooth * (1 - 0.9 * ads) * (1 - d) * motion;
    const sprintRoll = -(SPRINT_ROLL + side * 0.012) * this.sprintSmooth * (1 - 0.9 * ads) * (1 - d) * motion;
    const leanX = -0.022 * sprintBlend;
    const sink = SPRINT_SINK * sprintBlend;
    const k = kickScale;
    const push = this.push * k;

    // Sink for sprint/death, but never through the arena floor or below the feet.
    let y = state.position.y + eyeHeight + bobY + this.camSpring * motion - sink - 0.52 * d;
    y = Math.max(y, state.position.y + EYE_FLOOR_CLEARANCE, EYE_FLOOR_CLEARANCE);

    return {
      x: state.position.x + rightX * (bobX + leanX) + Math.sin(state.yaw) * push,
      y,
      z: state.position.z + rightZ * (bobX + leanX) + Math.cos(state.yaw) * push,
      pitch: state.pitch + this.recoilPitch * k - 0.2 * d,
      yaw: state.yaw + this.recoilYaw * k,
      roll: bobRoll + sprintRoll + this.rollKick * k + 0.44 * d,
      fov: clamp(this.fov, 12, 110),
      pose: {
        bobPhase: this.bobPhase,
        bobAmount: bob,
        swayX: this.swayX * motion * (1 - 0.4 * d),
        swayY: this.swayY * motion * (1 - 0.4 * d),
        kick: this.kickSpring * motion,
      },
      ads,
      sprint: clamp(this.sprintSmooth, 0, 1),
    };
  }
}
