import * as THREE from 'three';
import { WEAPONS, type WeaponId } from '../data/weapons';
import type { TracerPool } from './combat-fx';
import { BASE_FOV } from './motion';

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/**
 * Spelarens skottspår. Håller mynningspunkten (kamerans bas + höger-/höft-
 * offset som dras mot mitten i ADS), vilket vapen som senast avfyrades och en
 * fallback för skott som inte träffar något alls (t.ex. rakt upp i skyn).
 *
 * Effects äger TracerPool och matar hit() från combat:impact (byPlayer=true)
 * och combat:hit (attackerId=player), som båda emitteras synkront i samma
 * sim-tick som weapon:fired. Inga allokeringar per skott.
 */
export class PlayerShotFx {
  private readonly tracers: TracerPool;
  private readonly muzzle = new THREE.Vector3();
  private readonly aim = new THREE.Vector3(0, 0, -1);
  private weapon: WeaponId = 'carbine';
  private pending = false;
  private ads = 0;

  constructor(tracers: TracerPool) {
    this.tracers = tracers;
  }

  /** 0 = höftläge, 1 = full ADS (härleds ur kamerans FOV). */
  get adsMix(): number {
    return this.ads;
  }

  /** weapon:fired – räkna ut mynningspunkten och markera att ett spår väntar. */
  fired(
    weaponId: WeaponId,
    cameraPos: THREE.Vector3,
    fwd: THREE.Vector3,
    right: THREE.Vector3,
    up: THREE.Vector3,
  ): void {
    this.weapon = weaponId;
    this.aim.copy(fwd);
    this.pending = true;
    this.muzzle.copy(cameraPos)
      .addScaledVector(fwd, 0.62 - 0.13 * this.ads)
      .addScaledVector(right, 0.17 - 0.14 * this.ads)
      .addScaledVector(up, -0.13 + 0.02 * this.ads);
  }

  /** combat:impact (byPlayer) eller combat:hit (attackerId=player): avsluta vid träffpunkten. */
  hit(toX: number, toY: number, toZ: number): void {
    this.pending = false;
    if (![toX, toY, toZ].every(Number.isFinite)) return;
    const scope = this.weapon === 'marksman';
    const smg = this.weapon === 'smg';
    this.fire(
      toX, toY, toZ,
      scope ? 0xfff0c6 : smg ? 0xffc27c : 0xffd79a,
      scope ? 0.046 : smg ? 0.024 : 0.03,
      scope ? 0.11 : smg ? 0.055 : 0.07,
    );
  }

  /** Skott utan träff: spår längs siktlinjen. Anropas före nästa kamerabild. */
  fallback(): void {
    if (!this.pending) return;
    this.pending = false;
    const reach = Math.min(WEAPONS[this.weapon]?.maxRange ?? 90, 80);
    const scope = this.weapon === 'marksman';
    this.fire(
      this.muzzle.x + this.aim.x * reach,
      this.muzzle.y + this.aim.y * reach,
      this.muzzle.z + this.aim.z * reach,
      scope ? 0xfff0c6 : 0xffd79a,
      scope ? 0.046 : 0.026,
      scope ? 0.11 : 0.065,
    );
  }

  /** Håll ADS-blandningen i takt med kamerans FOV (72° höft → 26° fullt skop). */
  syncCamera(fov: number): void {
    if (Number.isFinite(fov)) this.ads = clamp((BASE_FOV - fov) / (BASE_FOV - 26), 0, 1);
  }

  reset(): void {
    this.pending = false;
  }

  private fire(toX: number, toY: number, toZ: number, color: number, width: number, life: number): void {
    // Börja ~1 m framför mynningen: smalare nära kameran men synligt på håll.
    this.tracers.fire(
      this.muzzle.x + this.aim.x, this.muzzle.y + this.aim.y, this.muzzle.z + this.aim.z,
      toX, toY, toZ, color, width, life,
    );
  }
}
