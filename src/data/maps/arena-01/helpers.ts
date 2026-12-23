import type { BoxRole, MapBox, SurfaceKind } from '../../types';

export type Extra = { solid?: boolean; tone?: number };

/** Box whose bottom rests on the arena floor (y = 0). */
export function onFloor(
  id: string,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  role: BoxRole,
  surface: SurfaceKind,
  extra: Extra = {},
): MapBox {
  return { id, position: [x, h / 2, z], size: [w, h, d], role, surface, ...extra };
}

/** Box given by its centre (x, y, z) in metres. */
export function at(
  id: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  role: BoxRole,
  surface: SurfaceKind,
  extra: Extra = {},
): MapBox {
  return { id, position: [x, y, z], size: [w, h, d], role, surface, ...extra };
}

/** Purely visual strip/panel mounted on a surface. Never collides. */
export function trim(
  id: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  surface: SurfaceKind = 'hazard',
  extra: Extra = {},
): MapBox {
  return at(id, x, y, z, w, h, d, 'trim', surface, { solid: false, ...extra });
}

/** Emissive orange lamp bar. Never collides. */
export function lamp(id: string, x: number, y: number, z: number, w: number, h: number, d: number): MapBox {
  return at(id, x, y, z, w, h, d, 'beacon', 'hazard', { solid: false });
}

/** Printed steel crate (textured by role 'crate'). */
export function crate(id: string, x: number, z: number, w: number, h: number, d: number, tone: number): MapBox {
  return onFloor(id, x, z, w, h, d, 'crate', 'metal', { tone });
}

/** Stepped concrete barrier: base + narrower top + hazard tape. Total height 1.0 m. */
export function barrier(id: string, x: number, z: number, len: number, axis: 'x' | 'z', tone: number): MapBox[] {
  const depth = 0.9;
  // Top sits on the base: y = 0.42 + 0.58 / 2 = 0.71 → top surface exactly 1.0 m.
  if (axis === 'x') {
    return [
      onFloor(`${id}-base`, x, z, len, 0.42, depth, 'cover', 'concrete', { tone }),
      at(`${id}-top`, x, 0.71, z, len, 0.58, depth * 0.62, 'cover', 'concrete', { tone: tone + 0.06 }),
      trim(`${id}-tape`, x, 0.92, z, len - 0.12, 0.12, depth * 0.62 + 0.05, 'hazard', { tone: 0.7 }),
    ];
  }
  return [
    onFloor(`${id}-base`, x, z, depth, 0.42, len, 'cover', 'concrete', { tone }),
    at(`${id}-top`, x, 0.71, z, depth * 0.62, 0.58, len, 'cover', 'concrete', { tone: tone + 0.06 }),
    trim(`${id}-tape`, x, 0.92, z, depth * 0.62 + 0.05, 0.12, len - 0.12, 'hazard', { tone: 0.7 }),
  ];
}
