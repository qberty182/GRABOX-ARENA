import type { V3 } from './viewmodel-materials';

/**
 * GRÅBOX — first-person animation timelines (pure math, no Three.js/Object3D).
 *
 * The viewmodel is time-driven: simulation progress (`reload` 0..1, weapon
 * switches, shot impulses) is mapped onto deterministic curves here. Keeping
 * the curves pure makes the choreography easy to tune and test without a GPU.
 *
 * Reload choreography (normalised progress r):
 *   0.00–0.08  gun tilts left / lifts, support hand lets go
 *   0.08–0.20  left hand reaches the magazine well
 *   0.17–0.34  empty magazine drops out (old mag hidden while fully out)
 *   0.34–0.52  hand carries it down out of frame
 *   0.56–0.73  fresh magazine rises and seats
 *   0.75–0.82  hand leaves for the bolt / charging handle
 *   0.855–0.885 action racks fully rearward
 *   0.885–0.925 action slams closed
 *   0.93–1.00  support hand returns, gun settles on target
 */

export type ViewModelState = 'idle' | 'walk' | 'sprint' | 'ads' | 'fire' | 'reload' | 'equip' | 'swap';
export type LeftHandTarget = 'support' | 'magazine' | 'charge';
export type ReloadStage = 'ready' | 'reach' | 'mag-out' | 'mag-in' | 'seat' | 'rack' | 'settle';

export interface ReloadMotion {
  active: boolean;
  stage: ReloadStage;
  /** Additional weapon-root translation (metres) and rotation (radians). */
  bodyPos: V3;
  bodyRot: V3;
  /** 0 = seated, 1 = fully removed. */
  magDrop: number;
  magHidden: boolean;
  /** Hand weights: support → magazine (grab), support → charging handle. */
  grab: number;
  charge: number;
  /** Extra downward carry while the empty mag is out of the frame. */
  carry: number;
  /** 0..1 action/bolt rearward travel during the rack. */
  bolt: number;
  /** 0..1 short downward tap when the fresh magazine seats. */
  seat: number;
  leftTarget: LeftHandTarget;
}

export interface ReloadTuning {
  /** Multiplier for the body tilt (marksman heavier, SMG snappier). */
  tilt: number;
  /** Magazine visibility window (normalised progress). */
  hideFrom?: number;
  hideTo?: number;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const easeInOut = (t: number): number => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
export const easeOutCubic = (t: number): number => {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
};
export const easeInQuad = (t: number): number => {
  const u = clamp01(t);
  return u * u;
};
/** Smooth 0 → 1 → 0 pulse over [a, b, c, d] (fade in a..b, hold b..c, fade out c..d). */
export const band = (r: number, a: number, b: number, c: number, d: number): number =>
  easeInOut((r - a) / Math.max(1e-5, b - a)) * (1 - easeInOut((r - c) / Math.max(1e-5, d - c)));

const EMPTY: ReloadMotion = {
  active: false,
  stage: 'ready',
  bodyPos: [0, 0, 0],
  bodyRot: [0, 0, 0],
  magDrop: 0,
  magHidden: false,
  grab: 0,
  charge: 0,
  carry: 0,
  bolt: 0,
  seat: 0,
  leftTarget: 'support',
};

/** Evaluate the reload timeline. `progress < 0` means no reload is active. */
export function evaluateReload(progress: number, tuning: ReloadTuning = { tilt: 1 }): ReloadMotion {
  if (!(progress >= 0) || !Number.isFinite(progress)) return EMPTY;
  const r = clamp01(progress);
  const tilt = tuning.tilt;
  const hideFrom = tuning.hideFrom ?? 0.43;
  const hideTo = tuning.hideTo ?? 0.56;

  // --- hand weights ----------------------------------------------------------
  const grab = band(r, 0.05, 0.18, 0.74, 0.82);
  const charge = band(r, 0.80, 0.85, 0.935, 0.992);
  const carry = band(r, 0.27, 0.39, 0.535, 0.64);
  const body = band(r, 0.0, 0.12, 0.88, 1.0);
  const rack = band(r, 0.855, 0.885, 0.885, 0.925);
  const seat = band(r, 0.742, 0.768, 0.772, 0.808);
  const dropIn = easeInOut((r - 0.17) / 0.17);
  const dropOut = easeInOut((r - 0.56) / 0.17);
  const magDrop = clamp01(dropIn * (1 - dropOut));
  const magHidden = r > hideFrom && r < hideTo;

  // A short secondary dip at mag release and a kick when the action closes.
  const jolt = band(r, 0.16, 0.20, 0.21, 0.27) - band(r, 0.735, 0.752, 0.755, 0.79) + rack * 0.55;

  let stage: ReloadStage = 'reach';
  if (r < 0.05) stage = 'ready';
  else if (r < 0.17) stage = 'reach';
  else if (r < 0.43) stage = 'mag-out';
  else if (r < 0.80) stage = 'mag-in';
  else if (r < 0.855) stage = 'seat';
  else if (r < 0.935) stage = 'rack';
  else stage = 'settle';

  let leftTarget: LeftHandTarget = 'support';
  if (r >= 0.05 && r < 0.80) leftTarget = 'magazine';
  else if (r >= 0.80 && r < 0.935) leftTarget = 'charge';

  return {
    active: true,
    stage,
    bodyPos: [
      -0.088 * body * tilt,
      0.155 * body * (0.9 + 0.1 * tilt) - 0.07 * carry + 0.008 * seat - 0.006 * jolt * tilt,
      0.052 * body,
    ],
    bodyRot: [
      0.10 * body * tilt + 0.036 * rack + 0.012 * jolt,
      0.20 * body * tilt + 0.04 * carry,
      0.27 * body * tilt + 0.09 * carry - 0.055 * rack,
    ],
    magDrop,
    magHidden,
    grab,
    charge,
    carry,
    bolt: rack,
    seat,
    leftTarget,
  };
}

/** Primary animation state for diagnostics / HUD-facing QA. */
export function classifyState(input: {
  reloading: boolean;
  switching: boolean;
  equipKind: 'equip' | 'swap';
  fire: number;
  ads: number;
  sprint: number;
  walk: number;
}): ViewModelState {
  if (input.reloading) return 'reload';
  if (input.switching) return input.equipKind;
  if (input.fire > 0.1) return 'fire';
  if (input.ads > 0.62) return 'ads';
  if (input.sprint > 0.38) return 'sprint';
  if (input.walk > 0.16) return 'walk';
  return 'idle';
}

/** Per-weapon reload body tilt. */
export const RELOAD_TILT: Record<string, number> = { carbine: 1, smg: 0.86, marksman: 1.12 };

/** Equip/swap curve: 0 = fully lowered, 1 = settled. */
export function equipProgress(t: number, duration: number): number {
  return easeOutCubic(clamp01(t / Math.max(0.05, duration)));
}
