import type { MapSpawn } from '../data/types';
import type { SolidAabb } from './collision';
import { hasLineOfSight } from './raycast';
import type { Vec3 } from './types';

/** En levande fiende som spawnvalet ska ta hänsyn till. */
export interface SpawnEnemy {
  position: Vec3;
  yaw: number;
  eyeHeight?: number;
}

export interface SafeSpawnOptions {
  spawns: readonly MapSpawn[];
  solids: readonly SolidAabb[];
  enemies: readonly SpawnEnemy[];
  /** Positioner för andra levande spelare/botar; spawnen undviks om den är upptagen. */
  occupied?: readonly Vec3[];
  rng: () => number;
  /** Kandidatens ögonhöjd för LOS-kontrollen. */
  eyeHeight?: number;
}

/**
 * Enkel "safe spawn": poängsätter varje spawn efter avstånd till fiender,
 * synlighet och om en fiende står vänd mot punkten. En punkt som ligger rakt
 * framför en fiende med fri sikt straffas hårt; bland de bästa väljs slumpmässigt
 * med en liten brus-term så respawns inte blir förutsägbara.
 */
export function chooseSafeSpawn(options: SafeSpawnOptions): MapSpawn {
  const { spawns, solids, enemies, occupied = [], rng } = options;
  if (spawns.length === 0) {
    return { position: [0, 0, 0], yaw: 0 };
  }
  const eyeOffset = options.eyeHeight ?? 1.58;
  let best = spawns[0]!;
  let bestScore = -Infinity;

  for (const spawn of spawns) {
    const [x, y, z] = spawn.position;
    let score = rng() * 3.5;
    let nearest = 60;
    let exposed = false;
    for (const enemy of enemies) {
      const dx = x - enemy.position.x;
      const dz = z - enemy.position.z;
      const distance = Math.hypot(dx, dz);
      nearest = Math.min(nearest, distance);
      if (distance < 11) score -= (11 - distance) * 4.5;
      const enemyEye = {
        x: enemy.position.x,
        y: enemy.position.y + (enemy.eyeHeight ?? 1.6),
        z: enemy.position.z,
      };
      const spawnEye = { x, y: y + eyeOffset, z };
      if (distance < 42 && hasLineOfSight(enemyEye, spawnEye, solids)) {
        exposed = true;
        score -= 24;
        const fx = -Math.sin(enemy.yaw);
        const fz = -Math.cos(enemy.yaw);
        const facing = (dx * fx + dz * fz) / Math.max(0.001, distance);
        // Fienden tittar rakt mot punkten: aldrig ett bra spawn.
        if (facing > 0.45) score -= 34;
        else if (facing > 0) score -= 10;
      }
    }
    for (const pos of occupied) {
      if (Math.hypot(x - pos.x, z - pos.z) < 2.4) score -= 120;
    }
    score += Math.min(nearest, 40) * 0.9;
    if (!exposed) score += 9;
    if (score > bestScore) {
      bestScore = score;
      best = spawn;
    }
  }
  return best;
}
