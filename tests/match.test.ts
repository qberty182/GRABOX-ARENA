import { afterEach, describe, expect, it } from 'vitest';
import { events } from '../src/core/events';
import { PLAYER } from '../src/data/config';
import type { MatchRules } from '../src/data/match';
import { ARENA_THEME } from '../src/data/maps/arena-01/theme';
import type { MapDefinition, MapSpawn } from '../src/data/types';
import { MatchController } from '../src/sim/match';
import type { NavPoint } from '../src/sim/nav';
import { cleanupEvents, DT, input } from './sim-helpers';

type TestMap = MapDefinition & { spawns: readonly MapSpawn[]; waypoints: readonly NavPoint[] };

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeMap(): TestMap {
  const spawns: MapSpawn[] = [
    { position: [0, 0, 15], yaw: 0 },
    { position: [11, 0, 11], yaw: -Math.PI / 4 },
    { position: [15, 0, 0], yaw: -Math.PI / 2 },
    { position: [11, 0, -11], yaw: (-3 * Math.PI) / 4 },
    { position: [0, 0, -15], yaw: Math.PI },
    { position: [-11, 0, -11], yaw: (3 * Math.PI) / 4 },
    { position: [-15, 0, 0], yaw: Math.PI / 2 },
    { position: [-11, 0, 11], yaw: Math.PI / 4 },
  ];
  const cells = [-10, 0, 10];
  const waypoints: NavPoint[] = [];
  for (let gz = 0; gz < 3; gz++) {
    for (let gx = 0; gx < 3; gx++) {
      const links: string[] = [];
      if (gx > 0) links.push(`wp-${gx - 1}-${gz}`);
      if (gx < 2) links.push(`wp-${gx + 1}-${gz}`);
      if (gz > 0) links.push(`wp-${gx}-${gz - 1}`);
      if (gz < 2) links.push(`wp-${gx}-${gz + 1}`);
      waypoints.push({ id: `wp-${gx}-${gz}`, position: [cells[gx]!, 0, cells[gz]!], links });
    }
  }
  return {
    id: 'test-arena',
    name: 'Testarena',
    subtitle: 'Endast för enhetstester',
    spawn: spawns[0]!,
    theme: ARENA_THEME,
    boxes: [
      { id: 'floor', position: [0, -0.25, 0], size: [40, 0.5, 40], role: 'floor', surface: 'concrete' },
    ],
    spawns,
    waypoints,
  };
}

const RULES: MatchRules = {
  killLimit: 5,
  durationSeconds: 30,
  botCount: 2,
  respawnDelay: 0.45,
  botRespawnDelay: 0.5,
  playerName: 'YOU',
  maxHealth: 100,
  regenDelay: 1.8,
  regenRate: 26,
  botDamageScale: 0.42,
  botVsBotScale: 0.72,
};

function rules(overrides: Partial<MatchRules> = {}): MatchRules {
  return { ...RULES, ...overrides };
}

const offs: Array<() => void> = [];
afterEach(() => {
  for (const off of offs.splice(0)) off();
  cleanupEvents();
});

function track() {
  const kills: Array<{ killerId: string; victimId: string; playerKill: boolean; playerDied: boolean }> = [];
  const hits: Array<{ attackerId: string; victimId: string; killed: boolean }> = [];
  const ends: Array<{ reason: string; playerWon: boolean; winnerName: string; standings: readonly { id: string; kills: number }[] }> = [];
  const died: Array<{ byName: string }> = [];
  const respawned: number[] = [];
  const botFired: Array<{ botId: string; hitPlayer: boolean }> = [];
  offs.push(
    events.on('combat:kill', (e) => kills.push(e)),
    events.on('combat:hit', (e) => hits.push(e)),
    events.on('match:ended', (e) => ends.push(e)),
    events.on('player:died', (e) => died.push(e)),
    events.on('player:respawned', () => respawned.push(1)),
    events.on('bot:fired', (e) => botFired.push(e)),
  );
  return { kills, hits, ends, died, respawned, botFired };
}

/** Håller siktet låst på närmaste levande bot och skjuter med ADS. */
function aimAndFire(m: MatchController, ticks: number, stopOnPlayerKill = true): void {
  for (let i = 0; i < ticks; i++) {
    const dbg = m.getDebugState();
    if (dbg.ended) break;
    if (stopOnPlayerKill && dbg.playerKills > 0) break;
    const target = dbg.bots.find((b) => b.alive);
    let lookX = 0;
    let lookY = 0;
    if (target && dbg.player.alive) {
      const eye = dbg.player.y + PLAYER.eyeHeight;
      const dx = target.x - dbg.player.x;
      const dz = target.z - dbg.player.z;
      const dy = target.y + 1.15 - eye;
      const desiredYaw = Math.atan2(-dx, -dz);
      const desiredPitch = Math.atan2(dy, Math.hypot(dx, dz));
      let dyaw = (desiredYaw - dbg.player.yaw) % (Math.PI * 2);
      if (dyaw > Math.PI) dyaw -= Math.PI * 2;
      if (dyaw < -Math.PI) dyaw += Math.PI * 2;
      const dpitch = desiredPitch - dbg.player.pitch;
      const factor = PLAYER.lookSensitivity * PLAYER.adsLookScale;
      lookX = (-dyaw / factor) * 0.7;
      lookY = (-dpitch / factor) * 0.7;
    }
    m.update(DT, input({ lookX, lookY, shoot: dbg.player.alive, ads: true }));
  }
}

describe('Deathmatch – matchflöde', () => {
  it('startar med poäng, timer, 6-botarsstandard och tomma resultat', () => {
    const base = new MatchController(makeMap(), rules({ botCount: 6 }), seeded(2));
    const hud = base.getHudState();
    expect(hud.alive).toBe(true);
    expect(hud.health).toBe(100);
    expect(hud.playerKills).toBe(0);
    expect(hud.playerDeaths).toBe(0);
    expect(hud.timeRemaining).toBe(RULES.durationSeconds);
    expect(hud.killLimit).toBe(RULES.killLimit);
    expect(hud.weaponId).toBe('carbine');
    expect(hud.ammoMag).toBe(30);
    expect(hud.ammoReserve).toBe(120);
    expect(hud.standings).toHaveLength(7);
    expect(hud.standings.filter((r) => r.isPlayer)).toHaveLength(1);
    expect(base.getRenderFrame().bots).toHaveLength(6);
    expect(new Set(base.getRenderFrame().bots.map((b) => b.id)).size).toBe(6);
    expect(base.getRenderFrame().bots.every((b) => b.alive)).toBe(true);
    base.start();
    expect(base.getHudState().timeRemaining).toBe(RULES.durationSeconds);
    expect(base.getHudState().playerKills).toBe(0);
  });

  it('botar patrullerar, får syn på mål och skjuter – matchen avslutas vid poänggränsen', () => {
    const t = track();
    const m = new MatchController(makeMap(), rules({ killLimit: 1, durationSeconds: 60, botCount: 2, botDamageScale: 0.9 }), seeded(21));
    const modes = new Set<string>();
    for (let i = 0; i < 60 * 120 && !m.isEnded; i++) {
      m.update(DT, input());
      if (i % 30 === 0) {
        for (const b of m.getDebugState().bots) if (b.alive) modes.add(b.mode);
      }
    }
    expect(m.isEnded).toBe(true);
    expect(t.ends).toHaveLength(1);
    expect(t.ends[0]!.reason).toBe('score');
    expect(t.kills.length).toBeGreaterThanOrEqual(1);
    expect(t.botFired.length).toBeGreaterThan(0);
    expect(t.hits.length).toBeGreaterThan(0);
    expect(t.ends[0]!.standings[0]!.kills).toBe(1);
    expect(t.ends[0]!.standings[0]!.id).toBe(t.kills[0]!.killerId);
    expect(['engage', 'strafe', 'patrol', 'cover']).toContain([...modes][0]);
    expect(t.kills[0]!.killerId).not.toBe(t.kills[0]!.victimId);
    const dbg = m.getDebugState();
    expect(dbg.ended).toBe(true);
    expect(Number.isFinite(dbg.player.x)).toBe(true);
    expect(dbg.bots.every((b) => Math.abs(b.x) <= 20 && Math.abs(b.z) <= 20)).toBe(true);
    // Efter matchslut står simuleringen still.
    const before = m.getDebugState();
    m.update(DT, input({ forward: 1 }));
    expect(m.getDebugState()).toEqual(before);
  });

  it('tidsslut avslutar matchen med rankning och vinnare', () => {
    const t = track();
    const m = new MatchController(makeMap(), rules({ durationSeconds: 2.5, botCount: 0, killLimit: 5 }), seeded(4));
    for (let i = 0; i < 3.2 * 120 && !m.isEnded; i++) m.update(DT, input());
    expect(m.isEnded).toBe(true);
    expect(t.ends).toHaveLength(1);
    const end = t.ends[0]!;
    expect(end.reason).toBe('time');
    expect(end.playerWon).toBe(true);
    expect(end.winnerName).toBe('YOU');
    expect(end.standings).toHaveLength(1);
    expect(m.getHudState().timeRemaining).toBe(0);
    expect(m.getDebugState().ended).toBe(true);
  });

  it('spelaren kan sikta, träffa och eliminera en bot – poäng, hit- och killhändelser uppdateras', () => {
    const t = track();
    const m = new MatchController(makeMap(), rules({
      killLimit: 5, durationSeconds: 30, botCount: 1, botDamageScale: 0.09,
      botRespawnDelay: 0.4, botVsBotScale: 0.5, respawnDelay: 0.4,
    }), seeded(31));
    const initial = m.getHudState();
    expect(initial.standings.find((r) => r.isPlayer)?.kills).toBe(0);

    aimAndFire(m, 120 * 15);
    const dbg = m.getDebugState();
    expect(dbg.playerKills).toBe(1);
    expect(t.kills.some((k) => k.playerKill && k.killerId === 'player')).toBe(true);
    const playerHit = t.hits.filter((h) => h.attackerId === 'player' && h.killed);
    expect(playerHit.length).toBeGreaterThanOrEqual(1);
    expect(t.kills[0]!.killerId).toBe('player');
    expect(m.getHudState().playerKills).toBe(1);
    expect(m.getHudState().standings[0]!.isPlayer).toBe(true);
    expect(m.getHudState().standings[0]!.kills).toBe(1);
    // Den eliminerade boten är död och respawnar efter sin fördröjning.
    expect(dbg.bots[0]!.alive).toBe(false);
    expect(dbg.bots[0]!.health).toBe(0);
    expect(m.isEnded).toBe(false);
    for (let i = 0; i < 3 * 120 && !m.getDebugState().bots[0]!.alive; i++) {
      m.update(DT, input({ ads: false }));
    }
    expect(m.getDebugState().bots[0]!.alive).toBe(true);
    expect(m.getDebugState().bots[0]!.health).toBe(100);
  });

  it('att dö ger dödsfall, dödsöverläggshändelse och automatisk säker respawn', () => {
    const t = track();
    const m = new MatchController(makeMap(), rules({
      killLimit: 9, durationSeconds: 40, botCount: 1, botDamageScale: 5.5,
      botRespawnDelay: 0.3, respawnDelay: 0.35, botVsBotScale: 0.5,
    }), seeded(8));
    m.start();
    const firstSpawn = m.getDebugState().player;
    let diedTick = -1;
    for (let i = 0; i < 40 * 120; i++) {
      m.update(DT, input());
      if (t.died.length > 0) {
        diedTick = i;
        break;
      }
    }
    expect(diedTick).toBeGreaterThanOrEqual(0);
    expect(t.died[0]!.byName).toBe('RAVEN');
    const dead = m.getDebugState().player;
    expect(dead.alive).toBe(false);
    expect(dead.respawnIn).toBeGreaterThan(0);
    expect(m.getHudState().alive).toBe(false);
    expect(m.getHudState().health).toBe(0);
    // Vänta ut respawnen; spelaren ska återuppstå med full hälsa på en annan/säker punkt.
    let waited = 0;
    while (m.getDebugState().player.alive === false && waited < 3 * 120) {
      m.update(DT, input());
      waited++;
    }
    expect(m.getDebugState().player.alive).toBe(true);
    expect(m.getDebugState().player.health).toBe(100);
    expect(m.getHudState().playerDeaths).toBe(1);
    expect(t.respawned.length).toBeGreaterThanOrEqual(1);
    // Positionen är en giltig spawnpunkt (och inte nödvändigtvis startpunkten).
    const after = m.getDebugState().player;
    expect(Number.isFinite(after.x) && Number.isFinite(after.z)).toBe(true);
    expect(Math.hypot(after.x - firstSpawn.x, after.z - firstSpawn.z)).toBeLessThan(40);
    expect(m.getHudState().playerDeaths + m.getHudState().playerKills).toBeGreaterThanOrEqual(1);
  });

  it('hälsan regenererar efter vila när spelaren är ur strid', () => {
    const t = track();
    const m = new MatchController(makeMap(), rules({
      killLimit: 9, durationSeconds: 45, botCount: 1, botDamageScale: 0.8,
      respawnDelay: 0.35, botRespawnDelay: 10, botVsBotScale: 0.5, regenDelay: 1.5, regenRate: 20,
    }), seeded(14));
    m.start();
    // Låt boten skada spelaren minst en gång.
    let hit = false;
    for (let i = 0; i < 25 * 120 && !hit; i++) {
      m.update(DT, input());
      if (m.getHudState().health < 100 && m.getHudState().alive) hit = true;
    }
    expect(hit).toBe(true);
    const hurtHealth = m.getHudState().health;
    expect(hurtHealth).toBeLessThan(100);

    // Eliminera boten så spelaren får vila ostört (boten respawnar först efter 10 s).
    aimAndFire(m, 120 * 12);
    expect(m.getHudState().playerKills).toBeGreaterThanOrEqual(1);
    expect(m.getDebugState().bots[0]!.alive).toBe(false);
    const afterKill = m.getHudState().health;
    expect(afterKill).toBeLessThan(100);
    expect(t.kills.some((k) => k.playerKill)).toBe(true);

    // Efter regen-fördröjningen ska hälsan klättra mot maxvärdet.
    for (let i = 0; i < 3 * 120; i++) m.update(DT, input());
    const regenerated = m.getHudState().health;
    expect(regenerated).toBeGreaterThan(afterKill);
    expect(regenerated).toBeLessThanOrEqual(100);
    for (let i = 0; i < 3 * 120; i++) m.update(DT, input());
    expect(m.getHudState().health).toBeGreaterThanOrEqual(regenerated);
    expect(m.getHudState().health).toBeLessThanOrEqual(100);
    expect(t.ends.length).toBeLessThanOrEqual(1);
  });
});
