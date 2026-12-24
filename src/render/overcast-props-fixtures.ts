import * as THREE from 'three';
import type {
  BollardAnchor,
  CabinetAnchor,
  ConduitDrop,
  ConduitRun,
  DressingPoint,
  HawserSpan,
  OverWallHawser,
  RopeCoil,
} from '../data/maps/harbor-01/overcast-dressing-anchors';

/**
 * Procedurell geometri för overcast-props: gjutjärnspollare, tampar,
 * elskåp, konduktörer och nedstigningsrör. Allt byggs i världskoordinater och
 * läggs i en batch per material; overcast-props.ts slår ihop och ritar.
 */

export type PropBatchKey = 'iron' | 'rust' | 'steel' | 'copper' | 'wood' | 'tarp' | 'blue' | 'rope' | 'buoy' | 'led';
export type PropBatch = Map<PropBatchKey, THREE.BufferGeometry[]>;

const UNIT = new THREE.Vector3(1, 1, 1);

export function createPropBatch(): PropBatch {
  return new Map();
}

export function pushProp(batch: PropBatch, key: PropBatchKey, geo: THREE.BufferGeometry): void {
  const list = batch.get(key);
  if (list) list.push(geo);
  else batch.set(key, [geo]);
}

export const boxGeo = (w: number, h: number, d: number): THREE.BoxGeometry => new THREE.BoxGeometry(w, h, d);
export const cylGeo = (rt: number, rb: number, h: number, seg = 10): THREE.CylinderGeometry => new THREE.CylinderGeometry(rt, rb, h, seg, 1);
export const sphereGeo = (r: number, ws = 10, hs = 7): THREE.SphereGeometry => new THREE.SphereGeometry(r, ws, hs);
export const torusGeo = (r: number, tube: number, rs = 6, ts = 14, arc = Math.PI * 2): THREE.TorusGeometry => new THREE.TorusGeometry(r, tube, rs, ts, arc);

/** Rotera + förflytta en geometri i världen (yaw först, sedan X/Z-tilt). */
export function placeGeo(geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0): THREE.BufferGeometry {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, UNIT));
  return geo;
}

export function rootMatrix(x: number, y: number, z: number, yaw = 0): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
}

/** Lägg en lokal geometri under en ankarmatris och i batchen. */
export function localProp(
  batch: PropBatch,
  key: PropBatchKey,
  geo: THREE.BufferGeometry,
  root: THREE.Matrix4,
  x = 0,
  y = 0,
  z = 0,
  ry = 0,
  rx = 0,
  rz = 0,
): void {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  geo.applyMatrix4(root.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, UNIT)));
  pushProp(batch, key, geo);
}

/** Tjock, tvinnad tågvirkestubbe (UV skalas så repet får rätt densitet). */
export function ropeTube(points: readonly DressingPoint[], radius: number, tension = 0.5): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'catmullrom', tension);
  const len = curve.getLength();
  const geo = new THREE.TubeGeometry(curve, Math.max(14, Math.round(len * 5)), radius, 6, false);
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len * 1.7, uv.getY(i) * 2);
  uv.needsUpdate = true;
  return geo;
}

/** Tunga gjutjärnspollare med fotfläns, hals, svampformigt huvud och rostslitage. */
export function buildBollards(batch: PropBatch, anchors: readonly BollardAnchor[]): void {
  for (const a of anchors) {
    const root = rootMatrix(a.x, 0, a.z, a.yaw);
    const add = (key: PropBatchKey, geo: THREE.BufferGeometry, y: number, ry = 0): void => localProp(batch, key, geo, root, 0, y, 0, ry);
    add('iron', cylGeo(0.235, 0.265, 0.075, 14), 0.038);
    add('rust', cylGeo(0.25, 0.27, 0.026, 14), 0.013);
    add('iron', cylGeo(0.17, 0.215, 0.16, 12), 0.155);
    add('rust', cylGeo(0.179, 0.19, 0.05, 12), 0.1);
    add('iron', cylGeo(0.135, 0.162, 0.5, 12), 0.485);
    add('rust', cylGeo(0.146, 0.153, 0.075, 12), 0.37);
    add('iron', cylGeo(0.168, 0.156, 0.07, 12), 0.775);
    const head = sphereGeo(0.2, 12, 8);
    head.scale(1, 0.74, 1);
    add('iron', head, 0.88);
    add('rust', torusGeo(0.178, 0.014, 5, 14).rotateX(Math.PI / 2), 0.9);
    add('iron', cylGeo(0.135, 0.186, 0.1, 12), 0.975);
    const cap = sphereGeo(0.11, 10, 6);
    cap.scale(1, 0.6, 1);
    add('iron', cap, 1.04);
    add('iron', boxGeo(0.11, 0.11, 0.34), 0.68); // förtöjningsöra
  }
}

/** Slaka tampar mellan pollar, övermuren-tampar och coilade rep på däcket. */
export function buildHawsers(
  batch: PropBatch,
  spans: readonly HawserSpan[],
  overWall: readonly OverWallHawser[],
  coils: readonly RopeCoil[],
): void {
  for (const span of spans) {
    const pts: DressingPoint[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const s = Math.sin(Math.PI * t);
      pts.push([
        span.fromX + (span.toX - span.fromX) * t + s * 0.05,
        0.93 - span.sag * Math.pow(s, 1.15),
        span.fromZ + (span.toZ - span.fromZ) * t - s * 0.05,
      ]);
    }
    pushProp(batch, 'rope', ropeTube(pts, 0.042));
  }
  for (const line of overWall) {
    pushProp(batch, 'rope', ropeTube(line.points, 0.05));
  }
  for (const coil of coils) {
    const pts: DressingPoint[] = [];
    const count = Math.ceil(coil.turns * 13);
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const ang = 0.7 + t * coil.turns * Math.PI * 2;
      const r = coil.radius * (0.42 + 0.58 * t);
      pts.push([coil.x + Math.cos(ang) * r, 0.05 + 0.06 * t, coil.z + Math.sin(ang) * r]);
    }
    pushProp(batch, 'rope', ropeTube(pts, 0.04, 0.35));
  }
}

/** Väggmonterade elskåp med luckdetaljer, kopparjordning och pulserande LED. */
export function buildCabinets(batch: PropBatch, anchors: readonly CabinetAnchor[]): void {
  for (const a of anchors) {
    const root = rootMatrix(a.x, a.y, a.z, a.rotationY);
    const add = (key: PropBatchKey, geo: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0): void =>
      localProp(batch, key, geo, root, x, y, z, ry, rx);
    const w = a.width;
    const h = a.height;
    const d = a.depth;
    add('steel', boxGeo(w, h, d), 0, 0, 0);
    add('steel', boxGeo(w + 0.1, 0.055, d + 0.1), 0, h / 2 + 0.026, 0); // regnhuva
    add('iron', boxGeo(w + 0.05, 0.07, d + 0.05), 0, -h / 2 - 0.035, 0); // sockel
    add('iron', boxGeo(0.034, 0.24, 0.05), w * 0.3, 0.02, d / 2 + 0.03); // handtag
    add('iron', boxGeo(0.05, 0.09, 0.036), -w / 2 + 0.04, 0.35, d / 2 + 0.022);
    add('iron', boxGeo(0.05, 0.09, 0.036), -w / 2 + 0.04, -0.32, d / 2 + 0.022);
    add('steel', cylGeo(0.036, 0.036, 0.1, 8), w * 0.22, -h / 2 - 0.075, d * 0.14); // kabelförskruvning
    add('rust', boxGeo(w * 0.9, 0.035, 0.012), 0, -h / 2 + 0.06, d / 2 + 0.01); // rostig underkant
    const led = sphereGeo(0.024, 8, 6);
    localProp(batch, 'led', led, root, w * 0.34, h * 0.3, d / 2 + 0.03);
    // Katodskydd: kopparrör från skåpets botten ned i marken + jordplatta.
    const earthLen = a.y - h / 2;
    if (earthLen > 0.2) {
      add('copper', cylGeo(0.017, 0.017, earthLen, 6), -w / 2 - 0.07, -(h / 2 + earthLen / 2), d * 0.08);
      add('copper', boxGeo(0.16, 0.05, 0.16), -w / 2 - 0.07, -a.y + 0.026, d * 0.08);
      add('iron', boxGeo(0.08, 0.06, 0.11), -w / 2 - 0.07, -h / 2 + 0.2, d * 0.08);
    }
  }
}

/** Parallella konduktörer, klammer, dosor och nedstigningsrör längs kajmuren. */
export function buildConduits(batch: PropBatch, runs: readonly ConduitRun[], drops: readonly ConduitDrop[], workshopX = 32.1): void {
  for (const run of runs) {
    const len = run.x1 - run.x0;
    const mid = (run.x0 + run.x1) / 2;
    const geo = cylGeo(run.radius, run.radius, len, 8).rotateZ(Math.PI / 2);
    placeGeo(geo, mid, run.y, run.z);
    pushProp(batch, run.material, geo);
    for (const t of [0.06, 0.5, 0.94]) {
      const clamp = boxGeo(0.055, 0.46, 0.11);
      placeGeo(clamp, run.x0 + len * t, 3.5, run.z + 0.01);
      pushProp(batch, 'iron', clamp);
    }
  }
  // Kopplingsdosor härleds ur de faktiska rörsträckorna (en dosa per
  // sträcka och fästpunkt) – inga hårdkodade x som kan bli hängande i luften
  // när kajmuren öppnas.
  const boxed = new Set<string>();
  for (const run of runs) {
    if (run.material !== 'steel') continue;
    const key = `${run.x0}:${run.x1}`;
    if (boxed.has(key)) continue;
    boxed.add(key);
    const len = run.x1 - run.x0;
    for (const t of [0.06, 0.5, 0.94]) {
      const box = boxGeo(0.18, 0.24, 0.11);
      placeGeo(box, run.x0 + len * t, run.y - 0.22, run.z - 0.005);
      pushProp(batch, 'steel', box);
    }
  }
  for (const drop of drops) {
    const len = drop.y1 - drop.y0;
    const pipe = cylGeo(drop.radius, drop.radius, len, 8);
    placeGeo(pipe, drop.x, drop.y0 + len / 2, drop.z);
    pushProp(batch, 'steel', pipe);
    const brackets = len > 1.2 ? [drop.y0 + 0.55, drop.y0 + len - 0.35] : [drop.y0 + len * 0.5];
    for (const y of brackets) {
      const b = boxGeo(0.075, 0.05, 0.09);
      placeGeo(b, drop.x, y, drop.z + 0.03);
      pushProp(batch, 'iron', b);
    }
  }
  // Verkstadsfasad: kort horisontell rörbunt ovanför elskåpet.
  for (const [y, r] of [[2.44, 0.034], [2.54, 0.03]] as const) {
    const pipe = cylGeo(r, r, 1.7, 8).rotateZ(Math.PI / 2);
    placeGeo(pipe, workshopX - 0.65, y, -21.78);
    pushProp(batch, y > 2.5 ? 'copper' : 'steel', pipe);
  }
  for (const x of [workshopX - 1.3, workshopX + 0.95]) {
    const b = boxGeo(0.055, 0.28, 0.09);
    placeGeo(b, x, 2.48, -21.78);
    pushProp(batch, 'iron', b);
  }
}
