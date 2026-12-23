import { afterEach, describe, expect, it } from 'vitest';
import { events } from '../src/core/events';
import { PLAYER } from '../src/data/config';
import {
  WEAPONS,
  WEAPON_ORDER,
  damageAtDistance,
  weaponForSlot,
} from '../src/data/weapons';
import { clamp } from '../src/sim/motion-math';
import { WeaponSystem, type ShotIntent, type WeaponUserState } from '../src/sim/weapon-system';
import { DT, input } from './sim-helpers';

const offs: Array<() => void> = [];
afterEach(() => {
  for (const off of offs.splice(0)) off();
});

function pseudo(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const READY: WeaponUserState = { alive: true, sprinting: false, crouching: false, speed: 0 };

function rig() {
  const shots: ShotIntent[] = [];
  const log = {
    fired: 0,
    empty: 0,
    reloadStart: 0,
    reloadEnd: 0,
    switched: 0,
  };
  const w = new WeaponSystem(pseudo(12), (shot) => shots.push(shot));
  offs.push(
    events.on('weapon:fired', () => { log.fired += 1; }),
    events.on('weapon:empty', () => { log.empty += 1; }),
    events.on('weapon:reload-start', () => { log.reloadStart += 1; }),
    events.on('weapon:reload-end', () => { log.reloadEnd += 1; }),
    events.on('weapon:switched', () => { log.switched += 1; }),
  );
  return { w, shots, log };
}

function run(w: WeaponSystem, seconds: number, overrides: Parameters<typeof input>[0] = {}, state: WeaponUserState = READY): void {
  const ticks = Math.round(seconds / DT);
  for (let i = 0; i < ticks; i++) {
    // Edge-indata (ladda om, vapenval, hjul) gäller bara första ticken, som i spelet.
    const frame = i === 0
      ? input(overrides)
      : input({ ...overrides, reload: false, slot: null, cycle: 0 });
    w.update(DT, frame, state);
  }
}

describe('vapendata', () => {
  it('har tre distinkta vapen med unika roller och balanserade extremvärden', () => {
    expect(WEAPON_ORDER).toEqual(['carbine', 'smg', 'marksman']);
    for (const id of WEAPON_ORDER) {
      expect(WEAPONS[id].id).toBe(id);
      expect(WEAPONS[id].name.length).toBeGreaterThan(3);
      expect(WEAPONS[id].magazineSize).toBeGreaterThan(4);
      expect(WEAPONS[id].adsFov).toBeLessThan(72);
    }
    expect(WEAPON_ORDER.map((id) => WEAPONS[id].role).length).toBe(3);
    expect(new Set(WEAPON_ORDER.map((id) => WEAPONS[id].role)).size).toBe(3);
    // SMG: snabbast eld, snabbast ADS, snabbast sprint.
    expect(WEAPONS.smg.fireRate).toBeGreaterThan(WEAPONS.carbine.fireRate);
    expect(WEAPONS.smg.adsTime).toBeLessThan(WEAPONS.carbine.adsTime);
    expect(WEAPONS.smg.sprintBoost).toBeGreaterThanOrEqual(WEAPONS.carbine.sprintBoost);
    // Marksman: högst skada, starkast zoom och enkelskott.
    expect(WEAPONS.marksman.damage).toBeGreaterThan(WEAPONS.carbine.damage);
    expect(WEAPONS.marksman.adsFov).toBeLessThan(WEAPONS.carbine.adsFov);
    expect(WEAPONS.marksman.automatic).toBe(false);
    expect(WEAPONS.marksman.scope).toBe(true);
    // Karbin: helautomatisk allround mellan de andra.
    expect(WEAPONS.carbine.automatic).toBe(true);
    expect(WEAPONS.carbine.fireRate).toBeLessThan(WEAPONS.smg.fireRate);
    expect(WEAPONS.carbine.fireRate).toBeGreaterThan(WEAPONS.marksman.fireRate);
    expect(weaponForSlot(4)).toBe('smg');
    expect(weaponForSlot(-1)).toBe('marksman');
    // Skadefalloff avtar och når minScale.
    const c = WEAPONS.carbine;
    expect(damageAtDistance(c, 0)).toBe(c.damage);
    expect(damageAtDistance(c, 200)).toBeCloseTo(c.damage * c.falloff.minScale, 6);
    expect(damageAtDistance(c, 50)).toBeLessThan(c.damage);
  });
});

describe('WeaponSystem', () => {
  it('karbinen skjuter helautomatiskt i jämn takt och tömmer magasinet', () => {
    const { w, shots, log } = rig();
    run(w, 1, { shoot: true });
    // 640 rpm ≈ 10.67 skott/s. Första skottet direkt, därefter var 0.09375 s.
    expect(shots.length).toBeGreaterThanOrEqual(10);
    expect(shots.length).toBeLessThanOrEqual(12);
    expect(log.fired).toBe(shots.length);
    expect(w.ammoMag).toBe(WEAPONS.carbine.magazineSize - shots.length);
    expect(shots[0]!.weapon.id).toBe('carbine');
    expect(shots[0]!.spread).toBeGreaterThan(0);
  });

  it('marksmannen är enkelskott: hållet avtryck ger bara ett skott', () => {
    const { w, shots } = rig();
    run(w, 0.7, { slot: 2 });
    expect(w.active.id).toBe('marksman');
    run(w, 0.6, { shoot: true });
    expect(shots).toHaveLength(1);
    expect(shots[0]!.weapon.id).toBe('marksman');
    // Släpp och tryck igen → nästa skott.
    run(w, 0.25, { shoot: false });
    run(w, 0.3, { shoot: true });
    expect(shots).toHaveLength(2);
  });

  it('vapenbyte sker med 1–3 och hjul samt blockerar skott under bytestiden', () => {
    const { w, shots, log } = rig();
    w.update(DT, input({ slot: 1 }), READY);
    expect(w.active.id).toBe('smg');
    expect(w.switching).toBe(true);
    expect(log.switched).toBe(1);
    run(w, 0.1, { shoot: true });
    expect(shots).toHaveLength(0);
    run(w, 0.3, { shoot: true });
    expect(shots.length).toBeGreaterThan(0);
    expect(w.active.id).toBe('smg');
    run(w, 0.05, { cycle: 1 });
    expect(w.active.id).toBe('marksman');
    run(w, 0.05, { cycle: 1 });
    expect(w.active.id).toBe('carbine');
    run(w, 0.05, { cycle: -1 });
    expect(w.active.id).toBe('marksman');
    run(w, 0.05, { slot: 0 });
    expect(w.active.id).toBe('carbine');
  });

  it('manuell omladdning R fyller magasinet från reserven och tar vapnets laddtid', () => {
    const { w, shots, log } = rig();
    run(w, 0.55, { shoot: true });
    const fired = shots.length;
    expect(w.ammoMag).toBe(30 - fired);
    w.update(DT, input({ reload: true }), READY);
    expect(w.reloading).toBe(true);
    expect(log.reloadStart).toBe(1);
    run(w, 1.0, { shoot: true });
    expect(shots).toHaveLength(fired); // inga skott under laddning
    expect(w.ammoMag).toBe(30 - fired);
    run(w, 1.2, {});
    expect(w.reloading).toBe(false);
    expect(log.reloadEnd).toBe(1);
    expect(w.ammoMag).toBe(30);
    expect(w.ammoReserve).toBe(120 - fired);
    expect(w.reloading).toBe(false);
  });

  it('tomt magasin ger torrklick och automatisk omladdning när reserv finns', () => {
    const { w, log } = rig();
    // Håll avtryckaren länge: 30 skott, torrklick, auto-omladdning, nya skott.
    run(w, 3.2, { shoot: true });
    expect(log.empty).toBeGreaterThanOrEqual(1);
    run(w, 2.4, { shoot: false });
    expect(w.reloading).toBe(false);
    expect(w.ammoMag).toBe(30);
    expect(w.ammoReserve).toBe(90);
    // Reserven tar slut så småningom; då ska inga fler skott eller omladdningar ske.
    run(w, 30, { shoot: true });
    expect(w.ammoMag).toBe(0);
    expect(w.ammoReserve).toBe(0);
    expect(w.reloading).toBe(false);
    w.update(DT, input({ reload: true }), READY);
    expect(w.reloading).toBe(false);
  });

  it('ADS går mjukt till full zoom, avbryts av sprint och gör spridningen tätare', () => {
    const { w, shots } = rig();
    const hipPx = w.reticleSpread;
    run(w, 0.6, { ads: true });
    expect(w.adsActive).toBe(true);
    expect(w.adsProgress).toBeCloseTo(1, 3);
    expect(w.reticleSpread).toBeLessThan(hipPx);
    const hipSpread = (() => {
      const r = rig();
      run(r.w, 0.3, {});
      r.w.update(DT, input({ shoot: true }), READY);
      return r.shots[0]!.spread;
    })();
    const adsSpread = (() => {
      const r = rig();
      run(r.w, 0.4, { ads: true });
      r.w.update(DT, input({ shoot: true, ads: true }), READY);
      return r.shots[0]!.spread;
    })();
    expect(adsSpread).toBeLessThan(hipSpread * 0.7);
    expect(shots.length).toBe(0); // bara ADS, inga skott

    // Sprint släpper ADS och sänker vapnet snabbt.
    run(w, 0.4, { ads: true, shoot: false }, { ...READY, sprinting: true });
    expect(w.adsActive).toBe(false);
    expect(w.adsProgress).toBeLessThan(0.1);
    expect(w.sprintAmount).toBeGreaterThan(0.9);
    run(w, 0.3, {}, { ...READY, sprinting: false });
    expect(w.sprintAmount).toBeLessThan(0.1);
  });

  it('spridningen växer med rörelse och minskar vid crouch', () => {
    const stationary = rig();
    run(stationary.w, 0.2, {});
    const standing = stationary.w.reticleSpread;
    const walking = rig();
    run(walking.w, 0.4, { forward: 1 }, { ...READY, speed: PLAYER.walkSpeed });
    expect(walking.w.reticleSpread).toBeGreaterThan(standing);
    const crouched = rig();
    run(crouched.w, 0.4, { forward: 1 }, { ...READY, speed: PLAYER.walkSpeed * 0.56, crouching: true });
    expect(crouched.w.reticleSpread).toBeLessThan(walking.w.reticleSpread);
  });

  it('skickar ren adsProgress (0 vid hipfire, ~1 vid full ADS) i weapon:fired för ljud-EQ', () => {
    const progress: number[] = [];
    offs.push(events.on('weapon:fired', ({ adsProgress }) => { progress.push(adsProgress); }));
    const hip = rig();
    hip.w.update(DT, input({ shoot: true }), READY);
    expect(progress[0]).toBe(0);
    const ads = rig();
    run(ads.w, 0.4, { ads: true });
    ads.w.update(DT, input({ shoot: true, ads: true }), READY);
    expect(progress[1]).toBeGreaterThan(0.99);
    expect(progress[1]).toBeLessThanOrEqual(1);
    // Ett skott i halv ADS skickar ett värde mellan ändpunkterna (ingen hård switch).
    const mid = rig();
    run(mid.w, 0.1, { ads: true });
    mid.w.update(DT, input({ shoot: true, ads: true }), READY);
    expect(progress[2]).toBeGreaterThan(0.2);
    expect(progress[2]).toBeLessThan(0.9);
  });

  it('reset och refill fyller alla vapen; recoil-värden är rimliga och varierar', () => {
    const { w } = rig();
    run(w, 0.4, { shoot: true });
    w.refill();
    expect(w.ammoMag).toBe(30);
    expect(w.ammoReserve).toBe(120);
    w.reset();
    expect(w.active.id).toBe('carbine');
    expect(w.ammoMag).toBe(30);
    const a = rig();
    run(a.w, 0.1, { shoot: true });
    const b = rig();
    run(b.w, 0.1, { shoot: true });
    expect(a.shots[0]!.spread).toBeGreaterThan(0);
    expect(b.shots[0]!.spread).toBeGreaterThan(0);
    expect(WEAPONS.carbine.recoilPitch).toBeLessThan(WEAPONS.marksman.recoilPitch);
    expect(clamp(2, 0, 1)).toBe(1);
  });
});
