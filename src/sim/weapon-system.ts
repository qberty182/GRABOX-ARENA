import { events } from '../core/events';
import { PLAYER } from '../data/config';
import {
  DEFAULT_WEAPON,
  WEAPON_ORDER,
  WEAPONS,
  type WeaponDef,
  type WeaponId,
} from '../data/weapons';
import type { PlayerInputFrame, WeaponSlotInfo } from './types';

/** Skott som simuleringen ska skicka iväg; spridningen är redan uträknad. */
export interface ShotIntent {
  weapon: WeaponDef;
  spread: number;
}

export interface WeaponUserState {
  alive: boolean;
  sprinting: boolean;
  crouching: boolean;
  speed: number;
}

interface AmmoState {
  mag: number;
  reserve: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Spelarens vapenmaskin: ammo, omladdning, vapenbyte, ADS, sprint-sänkning,
 * eldhastighet, spridning och rekyl. Ren simulering; skottet skickas vidare via
 * `onShot`-callbacken så MatchController kan göra hitscan och skada.
 */
export class WeaponSystem {
  private readonly rng: () => number;
  private readonly onShot: (intent: ShotIntent) => void;
  private readonly ammo = new Map<WeaponId, AmmoState>();
  private activeIndex = 0;
  private fireTimer = 0;
  private switchTimer = 0;
  private reloadTimer = 0;
  private reloadTotal = 0;
  private triggerLatched = false;
  private adsWanted = false;
  private adsT = 0;
  private sprintT = 0;
  private spreadPx = 12;

  constructor(rng: () => number, onShot: (intent: ShotIntent) => void) {
    this.rng = rng;
    this.onShot = onShot;
    this.reset();
  }

  get active(): WeaponDef {
    return WEAPONS[WEAPON_ORDER[this.activeIndex] ?? DEFAULT_WEAPON];
  }

  get ammoMag(): number {
    return this.ammo.get(this.active.id)?.mag ?? 0;
  }

  get ammoReserve(): number {
    return this.ammo.get(this.active.id)?.reserve ?? 0;
  }

  get reloading(): boolean {
    return this.reloadTimer > 0;
  }

  get reloadProgress(): number {
    return this.reloadTimer > 0 && this.reloadTotal > 0
      ? clamp01(1 - this.reloadTimer / this.reloadTotal)
      : 0;
  }

  get adsActive(): boolean {
    return this.adsWanted;
  }

  get switching(): boolean {
    return this.switchTimer > 0;
  }

  get adsProgress(): number {
    return this.adsT;
  }

  get sprintAmount(): number {
    return this.sprintT;
  }

  get reticleSpread(): number {
    return this.spreadPx;
  }

  get slots(): WeaponSlotInfo[] {
    return WEAPON_ORDER.map((id, i) => ({
      id,
      slot: i,
      name: WEAPONS[id].name,
      shortName: WEAPONS[id].shortName,
      active: i === this.activeIndex,
    }));
  }

  /** Ny match: alla vapen fylls på och karbinen blir aktiv. */
  reset(): void {
    this.ammo.clear();
    for (const id of WEAPON_ORDER) {
      const def = WEAPONS[id];
      this.ammo.set(id, { mag: def.magazineSize, reserve: def.startingReserve });
    }
    this.activeIndex = 0;
    this.fireTimer = 0;
    this.switchTimer = 0;
    this.reloadTimer = 0;
    this.reloadTotal = 0;
    this.triggerLatched = false;
    this.adsWanted = false;
    this.adsT = 0;
    this.sprintT = 0;
    this.spreadPx = 12;
  }

  /** Respawn: fyll på alla vapen men behåll senast valda vapnet. */
  refill(): void {
    for (const id of WEAPON_ORDER) {
      const def = WEAPONS[id];
      this.ammo.set(id, { mag: def.magazineSize, reserve: def.startingReserve });
    }
    this.reloadTimer = 0;
    this.reloadTotal = 0;
    this.switchTimer = 0;
    this.fireTimer = 0;
    this.triggerLatched = false;
    this.adsWanted = false;
    this.adsT = 0;
    this.sprintT = 0;
  }

  update(dt: number, frame: PlayerInputFrame, state: WeaponUserState): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const def = this.active;
    const alive = state.alive;

    // --- taggade engångsval (före ev. skott) --------------------------------
    const requested = typeof frame.slot === 'number' ? frame.slot : null;
    const cycle = frame.cycle === -1 || frame.cycle === 1 ? frame.cycle : 0;
    if (alive && requested !== null && requested >= 0 && requested < WEAPON_ORDER.length) {
      this.selectIndex(requested);
    } else if (alive && cycle !== 0) {
      this.selectIndex((this.activeIndex + cycle + WEAPON_ORDER.length) % WEAPON_ORDER.length);
    }
    if (alive && frame.reload === true) this.startReload();
    const shoot = frame.shoot === true;
    const triggerEdge = shoot && !this.triggerLatched;
    this.triggerLatched = shoot;

    this.fireTimer = Math.max(0, this.fireTimer - dt);
    this.switchTimer = Math.max(0, this.switchTimer - dt);

    // --- omladdning ----------------------------------------------------------
    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      if (this.reloadTimer === 0) this.finishReload();
    }

    // --- ADS: avbryts av sprint, vapenbyte och omladdning --------------------
    this.adsWanted = alive && frame.ads === true && !state.sprinting && this.switchTimer <= 0 && this.reloadTimer <= 0;
    const adsStep = dt / Math.max(0.04, def.adsTime);
    this.adsT = clamp01(this.adsT + (this.adsWanted ? adsStep : -adsStep * 1.45));

    // --- snabb vapensänkning vid sprint; mjukt upp igen ----------------------
    const sprintTarget = alive && state.sprinting ? 1 : 0;
    const sprintRate = sprintTarget > this.sprintT ? 18 : 9;
    this.sprintT = clamp01(this.sprintT + (sprintTarget - this.sprintT) * (1 - Math.exp(-dt * sprintRate)));
    if (Math.abs(sprintTarget - this.sprintT) < 0.002) this.sprintT = sprintTarget;

    // --- spridning (används både för träff och HUD-crosshair) -----------------
    const adsEase = this.adsT * this.adsT * (3 - 2 * this.adsT);
    const baseSpread = def.spreadHip + (def.spreadAds - def.spreadHip) * adsEase;
    const moveFactor = clamp01(state.speed / PLAYER.walkSpeed);
    const moving = def.moveSpread * moveFactor * (1 - 0.5 * adsEase);
    const stanceFactor = state.crouching && !state.sprinting ? 0.72 : 1;
    const sprintPenalty = this.sprintT > 0.35 ? 1.7 : 1;
    const spread = (baseSpread + moving) * stanceFactor * sprintPenalty;
    this.spreadPx = Math.max(5, Math.min(44, 5 + spread * 600));

    if (!alive) return;

    // --- skott -----------------------------------------------------------------
    const ready = this.switchTimer <= 0 && this.reloadTimer <= 0;
    const wantsShot = def.automatic ? shoot : triggerEdge;
    if (!ready || !wantsShot) return;
    if (this.ammoMag <= 0) {
      // Torrklick en gång, sedan automatisk omladdning om reserv finns kvar.
      // Manuell R fungerar alltid och avbryter inget mitt i en pågående laddning.
      if (triggerEdge || (def.automatic && this.fireTimer <= 0)) {
        events.emit('weapon:empty', { weaponId: def.id });
        this.fireTimer = 0.2;
        if (this.ammoReserve > 0) this.startReload();
      } else if (this.fireTimer <= 0) {
        this.fireTimer = 0.2;
      }
      return;
    }
    if (this.fireTimer > 0) return;
    this.shoot(def, spread);
  }

  private selectIndex(index: number): void {
    if (index === this.activeIndex) return;
    const prevAdsT = this.adsT;
    this.reloadTimer = 0;
    this.reloadTotal = 0;
    this.activeIndex = index;
    this.switchTimer = this.active.switchTime;
    this.fireTimer = 0;
    this.adsWanted = false;
    this.adsT = prevAdsT;
    this.triggerLatched = true;
    events.emit('weapon:switched', { weaponId: this.active.id, slot: this.activeIndex });
  }

  private startReload(): void {
    const def = this.active;
    const current = this.ammo.get(def.id);
    if (!current || this.reloadTimer > 0 || this.switchTimer > 0) return;
    if (current.mag >= def.magazineSize || current.reserve <= 0) return;
    this.reloadTimer = def.reloadTime;
    this.reloadTotal = def.reloadTime;
    this.adsWanted = false;
    events.emit('weapon:reload-start', { weaponId: def.id, duration: def.reloadTime });
  }

  private finishReload(): void {
    const def = this.active;
    const current = this.ammo.get(def.id);
    if (!current) return;
    const need = def.magazineSize - current.mag;
    const take = Math.min(need, current.reserve);
    current.mag += take;
    current.reserve -= take;
    this.reloadTotal = 0;
    events.emit('weapon:reload-end', { weaponId: def.id, ammoMag: current.mag });
  }

  private shoot(def: WeaponDef, spread: number): void {
    const current = this.ammo.get(def.id);
    if (!current) return;
    current.mag -= 1;
    this.fireTimer = 60 / def.fireRate;
    const recoilPitch = def.recoilPitch * (0.85 + this.rng() * 0.3);
    const recoilYaw = (this.rng() * 2 - 1) * def.recoilYaw;
    const viewKick = def.viewKick * (0.85 + this.rng() * 0.3);
    events.emit('weapon:fired', {
      weaponId: def.id,
      adsProgress: this.adsT,
      ammoMag: current.mag,
      magazineSize: def.magazineSize,
      viewKick,
      recoilPitch,
      recoilYaw,
    });
    this.onShot({ weapon: def, spread });
  }
}
