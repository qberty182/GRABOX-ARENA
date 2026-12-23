import { PLAYER } from '../data/config';
import {
  moveAlongAxis,
  playerOverlaps,
  type PlayerDims,
  type SolidAabb,
} from './collision';
import type { Vec3 } from './types';

export interface StepMoveResult {
  /** True when the full requested move was not possible. */
  blocked: boolean;
  /** True when the controller climbed a low ledge (stair step). */
  stepped: boolean;
}

/**
 * Rörelse längs en horisontell axel med automatisk trappklättring.
 *
 * Först försöks vanlig kollisionssvepning. Om den stoppas och spelaren står på
 * marken provas att lyfta spelaren högst `stepHeight`, fortsätta resten av
 * steget och sedan sjunka ner på ett stöd. Det ger mjuka trappor uppför
 * 0.22–0.28 m höga steg utan ramper, samtidigt som allt högre än steghöjden
 * (t.ex. 1 m-hinder) fortfarande kräver hopp. Vid minsta tvekan återställs
 * positionen till kontaktpunkten så vanlig väggkollision gäller.
 */
export function moveHorizontalWithStep(
  position: Vec3,
  axis: 'x' | 'z',
  delta: number,
  solids: readonly SolidAabb[],
  dims: PlayerDims,
  grounded: boolean,
  stepHeight: number = PLAYER.stepHeight,
): StepMoveResult {
  if (delta === 0 || !Number.isFinite(delta)) return { blocked: false, stepped: false };

  const normal = moveAlongAxis(position, axis, delta, solids, dims);
  if (!normal.hit) return { blocked: false, stepped: false };
  if (!grounded || Math.abs(normal.moved) >= Math.abs(delta) - 1e-6) {
    return { blocked: true, stepped: false };
  }

  const contact = { x: position.x, y: position.y, z: position.z };
  const remaining = delta - normal.moved;
  const startY = contact.y;

  // Lyft. Om det inte finns plats för huvudet ovanför kontaktpunkten avbryts allt.
  position.y = startY + stepHeight;
  if (playerOverlaps(position, solids, dims)) {
    restore(position, contact);
    return { blocked: true, stepped: false };
  }

  const raised = moveAlongAxis(position, axis, remaining, solids, dims);
  if (raised.hit || Math.abs(raised.moved) < Math.abs(remaining) - 1e-6) {
    restore(position, contact);
    return { blocked: true, stepped: false };
  }

  // Sjunk tillbaka ner på ett stöd inom steghöjden. Stöd över startnivån = trappsteg.
  const down = moveAlongAxis(position, 'y', -(stepHeight + 0.02), solids, dims);
  if (!down.hit || !down.solid) {
    restore(position, contact);
    return { blocked: true, stepped: false };
  }
  const top = down.solid.max[1];
  const rise = top - startY;
  if (rise < -0.01 || rise > stepHeight + 0.0001 || playerOverlaps(position, solids, dims)) {
    restore(position, contact);
    return { blocked: true, stepped: false };
  }
  return { blocked: false, stepped: rise > 0.02 };
}

function restore(position: Vec3, contact: { x: number; y: number; z: number }): void {
  position.x = contact.x;
  position.y = contact.y;
  position.z = contact.z;
}
