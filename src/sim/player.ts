import { PLAYER } from '../data/config';
import type { MapSpawn, SurfaceKind } from '../data/types';
import { events } from '../core/events';
import {
  buildSolids,
  findSupport,
  moveAlongAxis,
  playerOverlaps,
  type PlayerDims,
  type SolidAabb,
} from './collision';
import { clamp, finite, smoothstep, steer } from './motion-math';
import { moveHorizontalWithStep } from './step';
import type { PlayerInit, PlayerInputFrame, PlayerStance, PlayerState, Vec3 } from './types';

/** Falling below this height means the player left the arena: respawn silently. */
export const FALL_RESET_Y = -10;

const DIMS: PlayerDims = { radius: PLAYER.radius, height: PLAYER.height };
const CROUCH_DIMS: PlayerDims = { radius: PLAYER.radius, height: PLAYER.crouchHeight };

/** Long updates are split into equal substeps of at most this length (seconds). */
const MAX_STEP_DT = 1 / 60;
/** Hard cap on one update(); the engine already clamps frame time to 0.1 s. */
const MAX_UPDATE_DT = 0.25;

/** Sprinting lengthens the stride a little so footsteps do not turn into a buzz. */
const SPRINT_STRIDE_FACTOR = 1.2;

/**
 * First-person character controller: pure TypeScript, no DOM or renderer.
 *
 * Conventions: yaw 0 faces -Z, forward = (-sin yaw, 0, -cos yaw) and
 * right = (cos yaw, 0, -sin yaw). Mouse right (lookX > 0) turns right (yaw
 * decreases); mouse down (lookY > 0) looks down (pitch decreases). This matches
 * a Three.js camera with rotation.order = 'YXZ', rotation.y = yaw, rotation.x =
 * pitch, so the renderer can copy the angles straight from getState().
 *
 * `getState()` håller det stabila steg-1-kontraktet. Crouch (lägre kollisionsbox
 * och ögonhöjd), ADS-broms och trappklättring ligger som valfria tillägg på
 * inputramen och exponeras via `getStance()` så äldre tester och rörelseappar
 * inte påverkas.
 */
export class PlayerController {
  private spawn: MapSpawn;
  private readonly solids: readonly SolidAabb[];

  private position: Vec3 = { x: 0, y: 0, z: 0 };
  private velocity: Vec3 = { x: 0, y: 0, z: 0 };
  private yaw = 0;
  private pitch = 0;
  private grounded = false;
  private sprinting = false;
  /** Surface of the box the player is standing on, or null while airborne. */
  private support: SurfaceKind | null = null;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  /** Horizontal distance walked since the last footstep. */
  private stepDistance = 0;

  private crouching = false;
  private crouchAmount = 0;

  constructor(init: PlayerInit) {
    this.spawn = {
      position: [init.spawn.position[0], init.spawn.position[1], init.spawn.position[2]],
      yaw: init.spawn.yaw,
    };
    this.solids = buildSolids(init.boxes);
    this.reset();
  }

  /** Snapshot of the current state. The returned object is a defensive copy. */
  getState(): PlayerState {
    return {
      position: { x: this.position.x, y: this.position.y, z: this.position.z },
      velocity: { x: this.velocity.x, y: this.velocity.y, z: this.velocity.z },
      yaw: this.yaw,
      pitch: this.pitch,
      grounded: this.grounded,
      sprinting: this.sprinting,
      speed: Math.hypot(this.velocity.x, this.velocity.z),
    };
  }

  /** 0..1 crouch-övergång, aktuell ögonhöjd och om spelaren är nedhukad. */
  getStance(): PlayerStance {
    const t = smoothstep(this.crouchAmount);
    return {
      crouching: this.crouching,
      crouchAmount: this.crouchAmount,
      eyeHeight: PLAYER.eyeHeight + (PLAYER.crouchEyeHeight - PLAYER.eyeHeight) * t,
    };
  }

  /**
   * Flyttar spelaren till en ny spawn (t.ex. säker respawn) och rensar all
   * rörelse, sikt och pågående hopp. Nästa fall-reset återvänder hit.
   */
  teleport(spawn: MapSpawn): void {
    this.spawn = {
      position: [spawn.position[0], spawn.position[1], spawn.position[2]],
      yaw: spawn.yaw,
    };
    const [x, y, z] = this.spawn.position;
    this.position = { x, y, z };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = this.spawn.yaw;
    this.pitch = 0;
    this.sprinting = false;
    this.crouching = false;
    this.crouchAmount = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.stepDistance = 0;
    const support = findSupport(this.position, this.solids, DIMS);
    this.support = support ? support.surface : null;
    this.grounded = support !== null;
  }

  /** Back to the spawn pose with every timer, velocity and input effect cleared. */
  reset(): void {
    this.teleport(this.spawn);
  }

  update(dt: number, input: PlayerInputFrame): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    // The engine feeds fixed 1/120 s steps; splitting longer deltas keeps the
    // collision sweeps and timers well behaved for anyone calling update directly.
    const total = Math.min(dt, MAX_UPDATE_DT);
    const steps = Math.max(1, Math.ceil(total / MAX_STEP_DT));
    const h = total / steps;

    this.applyLook(input);
    for (let step = 0; step < steps; step++) {
      if (this.stepSimulation(h, input, step === 0)) break; // fall reset ends the update
    }

    const target = this.crouching ? 1 : 0;
    this.crouchAmount += (target - this.crouchAmount) * (1 - Math.exp(-total * 18));
    if (Math.abs(target - this.crouchAmount) < 0.001) this.crouchAmount = target;
  }

  private applyLook(input: PlayerInputFrame): void {
    const ads = input.ads === true;
    // Ny väg: InputController räknar redan ut hip/ADS/scope-faktorn och skickar
    // den som lookScale. Direktanrop utan lookScale behåller äldre beteende.
    const fallback = ads ? PLAYER.adsLookScale : 1;
    const lookScale = input.lookScale;
    const scale =
      typeof lookScale === 'number' && Number.isFinite(lookScale) && lookScale > 0
        ? lookScale
        : fallback;
    const looks = PLAYER.lookSensitivity * scale * (this.crouching ? PLAYER.crouchLookScale : 1);
    this.yaw -= finite(input.lookX) * looks;
    this.pitch = clamp(this.pitch - finite(input.lookY) * looks, -PLAYER.maxPitch, PLAYER.maxPitch);
  }

  /** Advances one substep. Returns true when the fall safety net fired. */
  private stepSimulation(h: number, input: PlayerInputFrame, firstStep: boolean): boolean {
    // --- crouch: håll nedhukad så länge knappen hålls; res dig bara om det finns takhöjd
    if (firstStep) {
      if (input.crouch === true) this.crouching = true;
      else if (this.crouching && !playerOverlaps(this.position, this.solids, DIMS)) {
        this.crouching = false;
      }
    }
    const dims = this.crouching ? CROUCH_DIMS : DIMS;

    // --- coyote time and jump buffer ---------------------------------------
    this.coyoteTimer = this.grounded ? PLAYER.coyoteTime : Math.max(0, this.coyoteTimer - h);
    if (firstStep && input.jump) this.jumpBufferTimer = PLAYER.jumpBufferTime;
    else this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - h);

    // --- wish velocity from WASD, relative to yaw ---------------------------
    const forward = clamp(finite(input.forward), -1, 1);
    const strafe = clamp(finite(input.strafe), -1, 1);
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let wishX = -sin * forward + cos * strafe;
    let wishZ = -cos * forward - sin * strafe;
    const wishLength = Math.hypot(wishX, wishZ);
    if (wishLength > 1) {
      // Analog input is fine, but diagonals are clamped to unit length so W+D
      // is not faster than W.
      wishX /= wishLength;
      wishZ /= wishLength;
    }

    // Sprint only counts while moving forward, not while aiming or crouched.
    const ads = input.ads === true;
    this.sprinting = input.sprint && forward > 0 && !ads && !this.crouching;
    let targetSpeed = this.sprinting
      ? PLAYER.sprintSpeed * clamp(input.sprintBoost ?? 1, 0.8, 1.2)
      : PLAYER.walkSpeed;
    if (this.crouching) targetSpeed *= PLAYER.crouchSpeedScale;
    if (ads) targetSpeed *= PLAYER.adsMoveScale;
    const targetX = wishX * targetSpeed;
    const targetZ = wishZ * targetSpeed;

    if (this.grounded) {
      if (wishLength > 0) {
        // Ground acceleration steers the velocity vector toward the wish velocity
        // at a fixed rate (60 m/s^2 reaches walk speed in about 0.1 s).
        [this.velocity.x, this.velocity.z] = steer(
          this.velocity.x, this.velocity.z, targetX, targetZ, PLAYER.groundAcceleration * h,
        );
      } else {
        // Ground friction bleeds horizontal speed linearly to zero without input.
        const speed = Math.hypot(this.velocity.x, this.velocity.z);
        const remaining = Math.max(0, speed - PLAYER.groundFriction * h);
        if (remaining === 0) {
          // Snap to +0 so a full stop never leaves negative zero in the state.
          this.velocity.x = 0;
          this.velocity.z = 0;
        } else {
          const scale = remaining / speed;
          this.velocity.x *= scale;
          this.velocity.z *= scale;
        }
      }
    } else if (wishLength > 0) {
      // Air control: we may steer toward the wish velocity, but there is no drag
      // in the air, so a jump keeps its momentum when no keys are held.
      [this.velocity.x, this.velocity.z] = steer(
        this.velocity.x, this.velocity.z, targetX, targetZ, PLAYER.airAcceleration * h,
      );
    }

    // --- gravity, then the buffered/coyote jump -----------------------------
    // Gravity runs first so a jump always leaves the ground at the full
    // jumpSpeed (discrete apex ~1.5 m; a 1.0 m crate is comfortably reachable).
    this.velocity.y -= PLAYER.gravity * h;
    if (this.jumpBufferTimer > 0 && (this.grounded || this.coyoteTimer > 0)) {
      this.velocity.y = PLAYER.jumpSpeed;
      this.grounded = false;
      this.support = null;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      events.emit('player:jump', {
        x: this.position.x,
        y: this.position.y,
        z: this.position.z,
      });
    }

    // --- axis-separated movement: X, then Z, then Y --------------------------
    const startX = this.position.x;
    const startZ = this.position.z;

    const groundBefore = this.grounded;
    const xMove = moveHorizontalWithStep(
      this.position, 'x', this.velocity.x * h, this.solids, dims, groundBefore,
    );
    if (xMove.blocked) this.velocity.x = 0;
    const zMove = moveHorizontalWithStep(
      this.position, 'z', this.velocity.z * h, this.solids, dims, groundBefore,
    );
    if (zMove.blocked) this.velocity.z = 0;

    // Captured after the jump: a take-off tick is not a landing tick.
    const wasGrounded = this.grounded;
    const falling = this.velocity.y <= 0;
    const vertical = moveAlongAxis(this.position, 'y', this.velocity.y * h, this.solids, dims);
    if (vertical.hit) {
      if (falling) {
        // Landed on (or still resting on) the top of the box we hit. Report the
        // impact speed measured before the velocity is zeroed.
        const impact = -this.velocity.y;
        this.velocity.y = 0;
        this.grounded = true;
        this.support = vertical.solid ? vertical.solid.surface : null;
        if (!wasGrounded) {
          events.emit('player:land', {
            x: this.position.x,
            y: this.position.y,
            z: this.position.z,
            impact,
          });
        }
      } else {
        // Head hit a ceiling: stop rising, but stay airborne.
        this.velocity.y = 0;
        this.grounded = false;
        this.support = null;
      }
    } else {
      this.grounded = false;
      this.support = null;
    }

    // --- safety net: left the arena -----------------------------------------
    if (this.position.y < FALL_RESET_Y) {
      this.reset();
      return true;
    }

    // --- footsteps: distance-based, on the surface actually underfoot --------
    if (this.grounded && this.support) {
      const stride = PLAYER.strideLength * (this.sprinting ? SPRINT_STRIDE_FACTOR : 1);
      const travel = Math.hypot(this.position.x - startX, this.position.z - startZ);
      this.stepDistance += travel;
      if (this.stepDistance >= stride) {
        this.stepDistance -= stride;
        events.emit('player:step', {
          x: this.position.x,
          y: this.position.y,
          z: this.position.z,
          surface: this.support,
        });
      }
    } else {
      this.stepDistance = 0;
    }
    return false;
  }
}
