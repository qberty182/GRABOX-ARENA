import type { SolidAabb } from './collision';
import type { BotTarget } from './bot';
import { hasLineOfSight, spreadDirection } from './raycast';
import type { Vec3 } from './types';

export function dist2d(a: Vec3, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Botens siktpunkt: strax under bröstet på målet. */
export function aimPoint(target: BotTarget): Vec3 {
  return {
    x: target.position.x,
    y: target.position.y + target.height * 0.68,
    z: target.position.z,
  };
}

export interface TargetChoice {
  id: string | null;
  visible: boolean;
  changed: boolean;
}

/**
 * Välj mål: närliggande synliga fiender föredras, nuvarande mål får en liten
 * fördel och en liten slumpterm gör att botarna växlar mål. En fiende utan
 * synkontakt kan fortfarande väljas som spaningsmål (med straff).
 */
export function chooseBotTarget(
  eye: Vec3,
  position: Vec3,
  solids: readonly SolidAabb[],
  targets: readonly BotTarget[],
  previousId: string | null,
  selfId: string,
  rng: () => number,
): TargetChoice {
  const candidates = targets.filter((t) => t.id !== selfId);
  if (candidates.length === 0) return { id: null, visible: false, changed: previousId !== null };
  let best: BotTarget | null = null;
  let bestVisible = false;
  let bestScore = Infinity;
  for (const cand of candidates) {
    const d = dist2d(position, cand.position);
    const visible = d < 58 && hasLineOfSight(eye, aimPoint(cand), solids);
    let score = d + rng() * 9 + (cand.id === previousId ? -8 : 0) + (cand.isPlayer ? 0 : 2);
    if (!visible) score += 22;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
      bestVisible = visible;
    }
  }
  if (!best) return { id: null, visible: false, changed: false };
  return { id: best.id, visible: bestVisible, changed: best.id !== previousId };
}

/** Skottriktning med avstånds-, rörelse- och vapenberoende spridning. */
export function shotDirection(
  yaw: number,
  pitch: number,
  distance: number,
  targetSpeed: number,
  scoped: boolean,
  rng: () => number,
): Vec3 {
  const errBase = 0.017 + distance * 0.00115 + (targetSpeed > 4.2 ? 0.012 : 0) + (scoped ? -0.003 : 0);
  const shotYaw = yaw + (rng() * 2 - 1) * errBase;
  const shotPitch = pitch + (rng() * 2 - 1) * errBase * 0.65;
  return spreadDirection(shotYaw, shotPitch, errBase * 0.35, rng);
}
