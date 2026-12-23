/** Shared tuning values. Pure data: safe to import from both simulation and presentation. */

export const TICK_RATE = 120;
export const FIXED_DT = 1 / TICK_RATE;

/** Never simulate more than this much real time in one animation frame. */
export const MAX_FRAME_DELTA = 0.1;
/** Twelve 120 Hz steps cover the full max frame delta without spiralling. */
export const MAX_SUBSTEPS = 12;
export const FPS_INTERVAL_MS = 500;

export const PLAYER = {
  radius: 0.38,
  height: 1.8,
  eyeHeight: 1.64,
  walkSpeed: 6.4,
  sprintSpeed: 9.2,
  groundAcceleration: 60,
  airAcceleration: 18,
  groundFriction: 50,
  gravity: 25,
  jumpSpeed: 8.6,
  lookSensitivity: 0.0022,
  maxPitch: 1.45,
  coyoteTime: 0.1,
  jumpBufferTime: 0.12,
  strideLength: 2.1,
  /** Crouch: lägre kollisionsbox, lägre ögonhöjd och långsammare gång. */
  crouchHeight: 1.2,
  crouchEyeHeight: 1.02,
  crouchSpeedScale: 0.56,
  crouchLookScale: 0.88,
  /** Hur högt ett trappsteg får vara för automatisk klättring. */
  stepHeight: 0.3,
  /** Långsammare gång och känsligare mus under ADS. */
  adsMoveScale: 0.64,
  adsLookScale: 0.72,
  /** Antal sekunder som stegklättringen får ta per rörelse. */
  stepSnap: 0.035,
} as const;
