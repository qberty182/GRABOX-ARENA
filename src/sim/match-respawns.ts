import { PLAYER } from '../data/config';
import type { MapSpawn } from '../data/types';
import type { SolidAabb } from './collision';
import type { BotRecord } from './match-types';
import { buildNavGraph, type NavGraph, type NavPoint } from './nav';
import { chooseSafeSpawn, type SpawnEnemy } from './spawn';

/** Fallback-graf när kartan saknar waypoints: en enkel ring av spawnpunkterna. */
export function buildNavigation(
  spawns: readonly MapSpawn[],
  waypoints: readonly NavPoint[] | undefined,
): NavGraph {
  if (waypoints && waypoints.length > 0) return buildNavGraph(waypoints);
  const points: NavPoint[] = spawns.map((spawn, i, all) => ({
    id: `fallback-wp-${i}`,
    position: spawn.position,
    links: [`fallback-wp-${(i + 1) % all.length}`],
  }));
  return buildNavGraph(points);
}

/** Välj en säker respawnpunkt för spelaren: undvik fiender, skottlinjer och upptagna punkter. */
export function pickPlayerRespawn(
  spawns: readonly MapSpawn[],
  solids: readonly SolidAabb[],
  bots: readonly BotRecord[],
  rng: () => number,
): MapSpawn {
  const alive = bots.filter((r) => r.bot.alive);
  const enemies = alive.map((r) => ({
    position: { ...r.bot.position }, yaw: r.bot.yaw, eyeHeight: 1.52,
  }));
  const occupied = alive.map((r) => ({ ...r.bot.position }));
  return chooseSafeSpawn({
    spawns, solids, enemies, occupied, rng, eyeHeight: 1.6,
  });
}

/** Fördela botarna på säkra startpunkter långt ifrån spelaren och varandra. */
export function pickInitialBotSpawns(
  spawns: readonly MapSpawn[],
  solids: readonly SolidAabb[],
  count: number,
  playerPosition: { x: number; y: number; z: number },
  playerYaw: number,
  rng: () => number,
): MapSpawn[] {
  const occupied = [{ ...playerPosition }];
  const enemies: SpawnEnemy[] = [
    { position: occupied[0]!, yaw: playerYaw, eyeHeight: PLAYER.eyeHeight },
  ];
  const out: MapSpawn[] = [];
  for (let i = 0; i < count; i++) {
    const spawn = chooseSafeSpawn({
      spawns,
      solids,
      enemies,
      occupied,
      rng,
      eyeHeight: 1.58,
    });
    out.push(spawn);
    const picked = { x: spawn.position[0], y: spawn.position[1], z: spawn.position[2] };
    occupied.push(picked);
    enemies.push({ position: picked, yaw: spawn.yaw, eyeHeight: 1.58 });
  }
  return out;
}

export interface PlayerRespawnHint {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  eyeHeight: number;
}

/** Välj en säker respawnpunkt för en bot, med hänsyn till spelaren och andra botar. */
export function pickBotRespawn(
  spawns: readonly MapSpawn[],
  solids: readonly SolidAabb[],
  bots: readonly BotRecord[],
  self: BotRecord,
  player: PlayerRespawnHint,
  rng: () => number,
): MapSpawn {
  const enemies: SpawnEnemy[] = [];
  const occupied: { x: number; y: number; z: number }[] = [];
  if (player.alive) {
    const position = { x: player.x, y: player.y, z: player.z };
    enemies.push({ position, yaw: player.yaw, eyeHeight: player.eyeHeight });
    occupied.push(position);
  }
  for (const other of bots) {
    if (other === self || !other.bot.alive) continue;
    enemies.push({ position: other.bot.position, yaw: other.bot.yaw, eyeHeight: 1.52 });
    occupied.push(other.bot.position);
  }
  return chooseSafeSpawn({
    spawns, solids, enemies, occupied, rng, eyeHeight: 1.55,
  });
}
