import { events } from '../core/events';
import { MATCH_RULES, PLAYER_ID, type MatchRules } from '../data/match';
import { damageAtDistance, type WeaponDef } from '../data/weapons';
import type { BotController } from './bot';
import { combatantPosition, buildHitTargets } from './match-targets';
import { MatchBase, type MatchMap } from './match-base';
import { hitscan, spreadDirection } from './raycast';
import type { ShotIntent } from './weapon-system';

/**
 * Deathmatch (Free-for-All): MatchController lägger till stridsmomentet –
 * hitscan för spelare och botar, skadeskalning, killregistrering och
 * poänggräns – ovanpå MatchBase (livscykel, rörelse, respawns, snapshots).
 * Ren simulering; presentationen sker via eventbussen och snapshots.
 */
export class MatchController extends MatchBase {
  constructor(map: MatchMap, rules: MatchRules = MATCH_RULES, rng: () => number = Math.random) {
    super(map, rules, rng);
  }

  protected firePlayerShot(intent: ShotIntent): void {
    if (this.ended || !this.playerAlive) return;
    this.hudDirty = true;
    const state = this.player.getState();
    const stance = this.player.getStance();
    const origin = { x: state.position.x, y: state.position.y + stance.eyeHeight, z: state.position.z };
    const dir = spreadDirection(state.yaw, state.pitch, intent.spread, this.rng);
    const targets = buildHitTargets(this.playerAlive, state, stance, this.botRecords, PLAYER_ID);
    const outcome = hitscan(origin, dir, this.solids, targets, intent.weapon.maxRange, PLAYER_ID);
    if (outcome.target) {
      this.applyDamage(PLAYER_ID, outcome.target.id, outcome.target.headshot, outcome.target.distance, intent.weapon);
    } else if (outcome.world) {
      events.emit('combat:impact', {
        x: outcome.world.x, y: outcome.world.y, z: outcome.world.z,
        surface: outcome.world.surface, byPlayer: true,
      });
    }
  }

  protected fireBotShot(
    bot: BotController,
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    weapon: WeaponDef,
  ): void {
    if (this.ended) return;
    const targets = buildHitTargets(
      this.playerAlive,
      this.player.getState(),
      this.player.getStance(),
      this.botRecords,
      bot.id,
    );
    const outcome = hitscan(origin, dir, this.solids, targets, weapon.maxRange, bot.id);
    const to = outcome.end;
    const distance = Math.hypot(to.x - origin.x, to.y - origin.y, to.z - origin.z);
    events.emit('bot:fired', {
      botId: bot.id,
      weaponId: weapon.id,
      from: { x: origin.x, y: origin.y, z: origin.z },
      to: { x: to.x, y: to.y, z: to.z },
      distance,
      hitPlayer: outcome.target?.id === PLAYER_ID,
    });
    if (outcome.target) {
      this.applyDamage(bot.id, outcome.target.id, outcome.target.headshot, outcome.target.distance, weapon);
    } else if (outcome.world) {
      events.emit('combat:impact', {
        x: outcome.world.x, y: outcome.world.y, z: outcome.world.z,
        surface: outcome.world.surface, byPlayer: false,
      });
    }
  }

  /** Gemensam skadepunkt för spelare och botar. Skalar botskada och skyddar respawn. */
  private applyDamage(
    attackerId: string,
    victimId: string,
    headshot: boolean,
    distance: number,
    weapon: WeaponDef,
  ): void {
    if (this.ended || attackerId === victimId) return;
    let amount = damageAtDistance(weapon, distance);
    if (headshot) amount *= weapon.headshotMultiplier;
    const attackerIsBot = attackerId !== PLAYER_ID;
    if (attackerIsBot) {
      amount *= victimId === PLAYER_ID ? this.rules.botDamageScale : this.rules.botVsBotScale;
    }
    amount = Math.max(1, Math.round(amount));

    if (victimId === PLAYER_ID) {
      if (!this.playerAlive || this.playerProtected > 0) return;
      this.playerHealth = Math.max(0, this.playerHealth - amount);
      this.lastDamageAt = this.clock;
      this.hurt = Math.min(1, this.hurt + 0.34 + amount / 95);
      this.hudDirty = true;
      const from = combatantPosition(attackerId, this.player.getState(), this.botRecords);
      events.emit('player:damaged', {
        health: this.playerHealth, maxHealth: this.rules.maxHealth, damage: amount,
        fromX: from.x, fromY: from.y, fromZ: from.z,
      });
      events.emit('combat:hit', {
        attackerId, victimId: PLAYER_ID, victimName: this.rules.playerName, damage: amount,
        headshot, killed: this.playerHealth <= 0, health: this.playerHealth,
      });
      if (this.playerHealth <= 0) this.registerKill(attackerId, PLAYER_ID, weapon, headshot);
      return;
    }

    const record = this.botRecords.find((r) => r.bot.id === victimId);
    if (!record || !record.bot.alive) return;
    record.bot.health = Math.max(0, record.bot.health - amount);
    record.bot.noteDamaged(attackerId);
    this.hudDirty = true;
    events.emit('combat:hit', {
      attackerId, victimId, victimName: record.bot.name, damage: amount,
      headshot, killed: record.bot.health <= 0, health: record.bot.health,
    });
    if (record.bot.health <= 0) this.registerKill(attackerId, victimId, weapon, headshot);
  }

  private registerKill(
    attackerId: string,
    victimId: string,
    weapon: WeaponDef,
    headshot: boolean,
  ): void {
    if (this.ended || attackerId === victimId) return;
    const killer = attackerId === PLAYER_ID ? null : this.botRecords.find((r) => r.bot.id === attackerId) ?? null;
    const victim = victimId === PLAYER_ID ? null : this.botRecords.find((r) => r.bot.id === victimId) ?? null;
    const killerName = attackerId === PLAYER_ID ? this.rules.playerName : killer?.bot.name ?? 'Unknown';
    const victimName = victimId === PLAYER_ID ? this.rules.playerName : victim?.bot.name ?? 'Unknown';
    if (attackerId === PLAYER_ID) this.playerKills += 1;
    else if (killer) killer.kills += 1;
    const playerDied = victimId === PLAYER_ID;
    if (playerDied) {
      this.playerAlive = false;
      this.playerDeaths += 1;
      this.playerRespawnTimer = this.rules.respawnDelay;
      this.playerProtected = 0;
      this.hurt = 1;
      this.weapons.refill();
    } else if (victim) {
      victim.deaths += 1;
      victim.bot.die(this.rules.botRespawnDelay + this.rng() * 1.4);
    }
    this.hudDirty = true;
    events.emit('combat:kill', {
      killerId: attackerId, killerName, victimId, victimName,
      weaponId: weapon.id, weaponName: weapon.name, headshot,
      playerKill: attackerId === PLAYER_ID, playerDied,
    });
    if (playerDied) {
      events.emit('player:died', { respawnIn: this.rules.respawnDelay, byName: killerName });
    }
    const killerKills = attackerId === PLAYER_ID ? this.playerKills : killer?.kills ?? 0;
    if (killerKills >= this.rules.killLimit) this.endMatch('score');
  }
}
