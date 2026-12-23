import * as THREE from 'three';
import type { WeaponId } from '../data/weapons';
import { WEAPONS } from '../data/weapons';
import type { SpriteBurst, TracerPool } from './combat-fx';

/**
 * Skottspår från botar kapas så här långt från spelarens öga. En stråle som
 * passerar 3 m från kameran blir annars ~11 px bred och läses som en laser;
 * vid 4,6 m med den smalare bredden nedan blir den ~5 px.
 */
const NEAR_CUT = 4.6;

interface Point {
  x: number;
  y: number;
  z: number;
}

/**
 * Botarnas skottspår och lilla mynningsblomma. Utbrutet ur Effects för att
 * hålla effektklassen fokuserad; beteendet är detsamma som tidigare (samma
 * färger, bredder och livslängder per vapen). Inga allokeringar per skott.
 */
export class BotShotFx {
  private readonly tracers: TracerPool;
  private readonly sparks: SpriteBurst;

  constructor(tracers: TracerPool, sparks: SpriteBurst) {
    this.tracers = tracers;
    this.sparks = sparks;
  }

  fire(weaponId: WeaponId, from: Point, to: Point, cameraPos: THREE.Vector3): void {
    if (!from || !to) return;
    const weapon = WEAPONS[weaponId];
    const scope = weapon?.scope === true;
    const smg = weapon?.id === 'smg';
    const color = scope ? 0xfff0c2 : smg ? 0xffb35c : 0xffcb82;
    // Spår nära kameran kapas helt (börjar först vid NEAR_CUT) så en bot som
    // skjuter över/strax intill spelaren aldrig målar en bred vit stråle.
    const span = this.trimNearCamera(from.x, from.y, from.z, to.x, to.y, to.z, cameraPos);
    if (!span) return;
    // Smal box i världen: ~5–6 px vid kameran, ~0,8–1,2 px på 30–40 m. Något
    // lägre opacitet än spelarens egna spår så fiendens eld inte dominerar bilden.
    const width = scope ? 0.058 : smg ? 0.032 : 0.04;
    const fired = this.tracers.fire(
      span.from.x, span.from.y, span.from.z, span.to.x, span.to.y, span.to.z,
      color, width, scope ? 0.11 : 0.07, scope ? 0.8 : 0.74,
    );
    if (!fired) return;
    // Liten mynningsblomma vid botens pipa; spåret självt säljer skottet.
    this.sparks.spawn({
      x: from.x, y: from.y, z: from.z,
      color: scope ? 0xffe2a6 : 0xffb765, size: scope ? 0.6 : 0.4,
      grow: 0.9, life: 0.05, opacity: 0.85,
    });
  }

  /**
   * Kortar ett spår som passerar inom NEAR_CUT från kameran. Skytten inuti
   * bubblan → spåret börjar där strålen lämnar bubblan; annars slutar det där
   * strålen först går in i bubblan. Hela segmentet innanför bubblan → null.
   */
  private trimNearCamera(
    fx: number, fy: number, fz: number,
    tx: number, ty: number, tz: number,
    c: THREE.Vector3,
  ): { from: Point; to: Point } | null {
    const r = NEAR_CUT;
    const dx = tx - fx;
    const dy = ty - fy;
    const dz = tz - fz;
    const ox = fx - c.x;
    const oy = fy - c.y;
    const oz = fz - c.z;
    const a = dx * dx + dy * dy + dz * dz;
    if (a < 1e-6) return null;
    const cc = ox * ox + oy * oy + oz * oz - r * r;
    const b = 2 * (ox * dx + oy * dy + oz * dz);
    const disc = b * b - 4 * a * cc;
    if (cc <= 0) {
      // Skytten står inuti bubblan: rita först från utgångspunkten till målet.
      const exit = (-b + Math.sqrt(Math.max(0, disc))) / (2 * a);
      if (!(exit > 0) || exit >= 1) return null;
      return {
        from: { x: fx + dx * exit, y: fy + dy * exit, z: fz + dz * exit },
        to: { x: tx, y: ty, z: tz },
      };
    }
    const start = { x: fx, y: fy, z: fz };
    if (disc <= 0) return { from: start, to: { x: tx, y: ty, z: tz } };
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (!(t > 0) || t >= 1) return { from: start, to: { x: tx, y: ty, z: tz } };
    return {
      from: start,
      to: { x: fx + dx * t, y: fy + dy * t, z: fz + dz * t },
    };
  }
}
