/** Små rena rörelsehjälpare. Ingen rendering, inget DOM. */

export function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Accelererar en horisontell hastighet mot en målhastighet med högst
 * `maxDelta` m/s längs den raka linjen mellan vektorerna. Att styra hela
 * vektorn (inte varje axel för sig) håller färdriktningen rak från stillastående.
 */
export function steer(
  vx: number,
  vz: number,
  targetX: number,
  targetZ: number,
  maxDelta: number,
): [number, number] {
  const dx = targetX - vx;
  const dz = targetZ - vz;
  const distance = Math.hypot(dx, dz);
  if (distance <= maxDelta || distance === 0) return [targetX, targetZ];
  const scale = maxDelta / distance;
  return [vx + dx * scale, vz + dz * scale];
}

/** Mjuk 0..1-kurva för kamerans crouch-övergång. */
export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}
