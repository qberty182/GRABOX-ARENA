import { PLAYER } from '../data/config';
import type { BotTarget } from './bot';
import type { BotRecord } from './match-types';
import type { TargetBox } from './raycast';
import type { PlayerStance, PlayerState, Vec3 } from './types';

/** Bygger botarnas målbild (spelaren + levande botar). */
export function buildBotTargets(
  playerAlive: boolean,
  playerName: string,
  playerState: PlayerState,
  stance: PlayerStance,
  bots: readonly BotRecord[],
): BotTarget[] {
  const targets: BotTarget[] = [];
  if (playerAlive) {
    targets.push({
      id: 'player', name: playerName, isPlayer: true,
      position: playerState.position, velocity: playerState.velocity,
      height: stance.crouching ? PLAYER.crouchHeight : PLAYER.height,
      halfWidth: 0.36,
    });
  }
  for (const record of bots) {
    if (!record.bot.alive) continue;
    targets.push({
      id: record.bot.id, name: record.bot.name, isPlayer: false,
      position: { ...record.bot.position }, velocity: { x: 0, y: 0, z: 0 },
      height: 1.78, halfWidth: 0.36,
    });
  }
  return targets;
}

/** Bygger träffboxarna för hitscan, exklusive skytten själv. */
export function buildHitTargets(
  playerAlive: boolean,
  playerState: PlayerState,
  stance: PlayerStance,
  bots: readonly BotRecord[],
  excludeId: string,
): TargetBox[] {
  const boxes: TargetBox[] = [];
  if (playerAlive && excludeId !== 'player') {
    boxes.push({
      id: 'player', position: playerState.position, halfWidth: 0.36,
      height: stance.crouching ? PLAYER.crouchHeight : PLAYER.height,
    });
  }
  for (const record of bots) {
    if (!record.bot.alive || record.bot.id === excludeId) continue;
    boxes.push({ id: record.bot.id, position: record.bot.position, halfWidth: 0.36, height: 1.78 });
  }
  return boxes;
}

/** Position för en stridande (för riktningsfeedback vid skada). */
export function combatantPosition(
  id: string,
  playerState: PlayerState,
  bots: readonly BotRecord[],
): Vec3 {
  if (id === 'player') return { ...playerState.position };
  const record = bots.find((r) => r.bot.id === id);
  return record ? { ...record.bot.position } : { x: 0, y: 0, z: 0 };
}
