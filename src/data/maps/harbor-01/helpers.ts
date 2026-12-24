import type { BoxRole, FinishKind, MapBox, SurfaceKind } from '../../types';

export type Extra = {
  solid?: boolean;
  tone?: number;
  finish?: FinishKind;
  invisible?: boolean;
};

export type Side = 'n' | 's' | 'e' | 'w';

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

/** Ren dekorationsbox (rör inte kollisionen). */
export function decor(
  id: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  finish?: FinishKind,
  extra: Extra = {},
): MapBox {
  return at(id, x, y, z, w, h, d, 'trim', 'concrete', { solid: false, finish, ...extra });
}

/** Liten ljuslåga/dekorlampa (solid:false). */
export function lamp(id: string, x: number, y: number, z: number, w = 0.26, h = 0.28, d = 0.26): MapBox {
  return at(id, x, y, z, w, h, d, 'beacon', 'hazard', { solid: false });
}

/** Standardiserad betongbarriär: 0.95 m hög, 0.7 m bred och valfri längd. */
export function barrier(
  id: string,
  x: number,
  z: number,
  len: number,
  axis: 'x' | 'z',
  finish: FinishKind = 'trimStone',
  tone = 0.6,
): MapBox[] {
  const w = axis === 'x' ? len : 0.7;
  const d = axis === 'x' ? 0.7 : len;
  return [
    at(`${id}-body`, x, 0.42, z, w, 0.84, d, 'cover', 'concrete', { finish, tone }),
    at(`${id}-foot`, x, 0.07, z, w + 0.16, 0.14, d + 0.16, 'cover', 'concrete', { finish: 'trimStone', tone: tone - 0.12 }),
    at(`${id}-cap`, x, 0.88, z, Math.max(0.4, w - 0.14), 0.12, Math.max(0.4, d - 0.14), 'cover', 'concrete', { finish, tone: tone + 0.08 }),
  ];
}

/** Tryck en enkel trälåda/kartonglåda på golvet (topp ≤ 1 m). */
export function crate(
  id: string,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  tone = 0.5,
  finish: FinishKind = 'crate',
): MapBox {
  return onFloor(id, x, z, w, h, d, 'crate', 'metal', { tone, finish });
}

/** Färgglad fraktcontainer (solid) med ribbdekor som icke-solid ram. */
export function container(
  id: string,
  x: number,
  z: number,
  w: number,
  d: number,
  finish: FinishKind,
  tone = 0.62,
): MapBox[] {
  const h = 2.6;
  return [
    onFloor(id, x, z, w, h, d, 'container', 'metal', { tone, finish }),
    decor(`${id}-roof`, x, h + 0.04, z, w + 0.08, 0.1, d + 0.08, 'iron', { tone: 0.42 }),
  ];
}

/** Trappa längs X som klättrar i +X-riktning. 12 steg à 0.25 m; sista planet är målet. */
export function stairsX(
  prefix: string,
  xFront: number,
  zCenter: number,
  width: number,
  finish: FinishKind = 'wood',
  steps = 12,
  rise = 0.25,
  tread = 0.6,
): MapBox[] {
  const out: MapBox[] = [];
  for (let i = 0; i < steps; i++) {
    const top = rise * (i + 1);
    const x = xFront + tread * (i + 0.5);
    out.push(
      at(`${prefix}-${i}`, x, top / 2, zCenter, tread, top, width, 'stair', 'concrete', {
        finish,
        tone: 0.62 + (i % 3) * 0.03,
      }),
    );
  }
  return out;
}

/** Trappa längs Z. `dir` = +1 klättrar mot +Z, -1 mot -Z. */
export function stairsZ(
  prefix: string,
  zFront: number,
  xCenter: number,
  width: number,
  dir: 1 | -1,
  finish: FinishKind = 'wood',
  steps = 12,
  rise = 0.25,
  tread = 0.6,
): MapBox[] {
  const out: MapBox[] = [];
  for (let i = 0; i < steps; i++) {
    const top = rise * (i + 1);
    const z = zFront + dir * tread * (i + 0.5);
    out.push(
      at(`${prefix}-${i}`, xCenter, top / 2, z, width, top, tread, 'stair', 'concrete', {
        finish,
        tone: 0.62 + (i % 3) * 0.03,
      }),
    );
  }
  return out;
}

/** Enkel dekorativt räcke: toppräcke, fotlist och stolpar, alla solida med tunn profil. */
export function railing(
  prefix: string,
  axis: 'x' | 'z',
  fixed: number,
  from: number,
  to: number,
  baseY: number,
  finish: FinishKind = 'iron',
  height = 1.02,
): MapBox[] {
  const len = Math.abs(to - from);
  const center = (from + to) / 2;
  let piece = 0;
  const atAxis = (a: number, y: number, w: number, h: number, t: number): MapBox =>
    axis === 'x'
      ? at(`${prefix}-${piece++}`, a, y, fixed, w, h, t, 'rail', 'metal', { finish, tone: 0.42 })
      : at(`${prefix}-${piece++}`, fixed, y, a, t, h, w, 'rail', 'metal', { finish, tone: 0.42 });
  const out: MapBox[] = [
    atAxis(center, baseY + height - 0.05, len, 0.08, 0.08),
    atAxis(center, baseY + 0.14, len, 0.07, 0.05),
  ];
  const count = Math.max(2, Math.round(len / 1.15));
  for (let i = 0; i <= count; i++) {
    const a = from + ((to - from) * i) / count;
    out.push(atAxis(a, baseY + height / 2, 0.1, height, 0.1));
  }
  return out;
}
