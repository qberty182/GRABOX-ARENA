import * as THREE from 'three';
import { mulberry } from './paint-kit';
import { addChimneys, addShip } from './overcast-backdrop-shipyard';
/** Byggare för overcast-backdrop: kranar, lagerhus, silor m.m. – lågpoly, utanför |x| > 55 eller |z| > 55. */

const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const WARM = [0xffc27a, 0xf2ad66, 0xe8a15c, 0xffd094, 0xd99455, 0xffb066];
const UNLIT = 0x242c31;

export interface StandardLook {
  color: number;
  roughness: number;
  metalness: number;
  envMapIntensity: number;
}

export const LOOKS: Record<string, StandardLook> = {
  steel: { color: 0x323e46, roughness: 0.62, metalness: 0.48, envMapIntensity: 0.45 },
  steelLight: { color: 0x4a575e, roughness: 0.6, metalness: 0.44, envMapIntensity: 0.45 },
  accent: { color: 0x6d4a3a, roughness: 0.7, metalness: 0.24, envMapIntensity: 0.32 },
  brick: { color: 0x59403a, roughness: 0.9, metalness: 0.04, envMapIntensity: 0.22 },
  plaster: { color: 0x747a75, roughness: 0.86, metalness: 0.05, envMapIntensity: 0.22 },
  roof: { color: 0x2c353b, roughness: 0.72, metalness: 0.18, envMapIntensity: 0.32 },
  white: { color: 0x878d8b, roughness: 0.7, metalness: 0.12, envMapIntensity: 0.32 },
  hull: { color: 0x293741, roughness: 0.62, metalness: 0.34, envMapIntensity: 0.36 },
};
/** Byggare som samlar geometri per material (allt konverteras till non-indexed). */
export class Parts {
  readonly lists = new Map<string, THREE.BufferGeometry[]>();
  readonly rnd = mulberry(4901);

  push(key: string, geo: THREE.BufferGeometry): void {
    const list = this.lists.get(key);
    if (list) list.push(geo);
    else this.lists.set(key, [geo]);
  }

  add(key: string, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0): void {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, ONE));
    this.push(key, g);
  }

  box(key: string, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): void {
    this.add(key, new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz);
  }

  cyl(key: string, rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 10): void {
    this.add(key, new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z);
  }

  /** Cylinder mellan två punkter (kranstag, rör, räcken). */
  beam(key: string, ax: number, ay: number, az: number, bx: number, by: number, bz: number, thick: number): void {
    const dir = new THREE.Vector3(bx - ax, by - ay, bz - az);
    const len = dir.length();
    if (len < 1e-4) return;
    const raw = new THREE.CylinderGeometry(thick * 0.55, thick * 0.55, len, 5);
    raw.translate(0, len / 2, 0);
    raw.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()));
    raw.translate(ax, ay, az);
    this.push(key, raw.toNonIndexed());
    raw.dispose();
  }

  pane(x: number, y: number, z: number, w: number, h: number, d: number, color: number, ry = 0): void {
    const g = new THREE.BoxGeometry(w, h, d);
    const c = new THREE.Color(color);
    const count = g.getAttribute('position').count;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.add('window', g, x, y, z, ry);
  }

  warm(x: number, y: number, z: number, w: number, h: number, d: number, chance = 0.82, ry = 0): void {
    const lit = this.rnd() < chance;
    this.pane(x, y, z, w, h, d, lit ? WARM[Math.floor(this.rnd() * WARM.length)]! : UNLIT, ry);
  }
}
/** Lokal → värld-omvandlare för en kran (yaw kring Y). */
function frame(x: number, z: number, yaw: number): (lx: number, ly: number, lz: number) => [number, number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return (lx, ly, lz) => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
}
/** Portalkran med parallellt bomlager, motvikt, kabin, lyftkabel och krok. */
function addCrane(P: Parts, x: number, z: number, yaw: number, height: number, boom: number): void {
  const F = frame(x, z, yaw);
  const B = (key: string, w: number, h: number, d: number, lx: number, ly: number, lz: number): void => {
    const [wx, wy, wz] = F(lx, ly, lz);
    P.box(key, w, h, d, wx, wy, wz, yaw);
  };
  const M = (key: string, ax: number, ay: number, az: number, bx: number, by: number, bz: number, thick: number): void => {
    const a = F(ax, ay, az);
    const b = F(bx, by, bz);
    P.beam(key, a[0], a[1], a[2], b[0], b[1], b[2], thick);
  };
  const W = (lx: number, ly: number, lz: number, w: number, h: number, d: number, chance = 0.92): void => {
    const [wx, wy, wz] = F(lx, ly, lz);
    P.warm(wx, wy, wz, w, h, d, chance, yaw);
  };
  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-2.7, 2.7]) {
      M('steel', sx, 0.4, sz, sx * 0.86, 12, sz * 0.8, 0.62);
      B('steel', 1.3, 0.7, 0.95, sx, 0.35, sz);
    }
    M('steel', sx * 0.93, 6.2, -2.4, sx * 0.93, 6.2, 2.4, 0.36);
    M('steel', sx * 0.88, 11.6, -2.2, sx * 0.88, 11.6, 2.2, 0.42);
  }
  M('steel', -3.9, 6.2, -2.4, 3.9, 6.2, -2.4, 0.4);
  M('steel', -3.9, 6.2, 2.4, 3.9, 6.2, 2.4, 0.4);
  M('steel', -3.8, 7.4, -2.0, 3.8, 10.8, 2.0, 0.24);
  M('steel', 3.8, 7.4, -2.0, -3.8, 10.8, 2.0, 0.24);
  // Svängkrans, torn och topplattform.
  B('steel', 3.4, 0.9, 3.0, 0, 12.35, 0);
  B('steel', 1.7, height - 17.2, 1.7, 0, (12.8 + height - 4.4) / 2, 0);
  M('steelLight', 0, 13.4, -1.1, 0, height - 4.6, 1.1, 0.2);
  M('steelLight', 0, 13.4, 1.1, 0, height - 4.6, -1.1, 0.2);
  B('steel', 2.9, 0.5, 2.9, 0, height - 4.2, 0);
  // A-stativ och stag.
  const apexY = height + 2.4;
  M('steel', 0, height - 4.2, -1.15, 0, apexY, 0, 0.34);
  M('steel', 0, height - 4.2, 1.15, 0, apexY, 0, 0.34);
  B('steel', 2.6, 1.7, 2.3, -2.9, height - 2.9, 0);
  B('accent', 2.1, 2.0, 2.0, 1.7, height - 2.9, 1.5);
  B('steel', 2.32, 0.16, 2.22, 1.7, height - 1.86, 1.5);
  W(1.7, height - 2.55, 2.53, 1.25, 0.68, 0.08, 0.95);
  W(2.79, height - 2.55, 1.5, 0.08, 0.68, 1.1, 0.9);
  // Bom: fyra kordor + diagonalstag + tvärslag.
  const topY = (lx: number): number => height - 1.8 + lx * 0.035;
  const botY = (lx: number): number => topY(lx) - 1.85;
  for (const sz of [-0.6, 0.6]) {
    M('steelLight', 1.0, topY(1), sz, boom, topY(boom), sz, 0.24);
    M('steelLight', 1.0, botY(1), sz, boom * 0.93, botY(boom * 0.93), sz, 0.2);
    for (let lx = 1.4; lx < boom * 0.88; lx += 2.4) {
      M('steel', lx, topY(lx), sz, lx + 2.2, botY(lx + 2.2), sz, 0.13);
      M('steel', lx + 2.2, topY(lx + 2.2), sz, lx + 2.4, botY(lx + 2.4), sz, 0.11);
    }
  }
  for (let lx = 1.0; lx <= boom * 0.93; lx += 3.6) {
    M('steel', lx, topY(lx), -0.6, lx, topY(lx), 0.6, 0.13);
    M('steel', lx, botY(lx), -0.6, lx, botY(lx), 0.6, 0.11);
  }
  // Motvikt.
  for (const sz of [-0.6, 0.6]) {
    M('steelLight', -1.0, height - 2.6, sz, -9.2, height - 2.9, sz, 0.22);
    M('steelLight', -1.0, height - 4.4, sz, -9.2, height - 4.6, sz, 0.18);
  }
  B('steel', 2.9, 1.7, 2.0, -8.0, height - 3.4, 0);
  M('steel', 0, apexY, 0, boom * 0.55, topY(boom * 0.55), 0, 0.09);
  M('steel', 0, apexY, 0, boom * 0.95, topY(boom * 0.95), 0, 0.08);
  M('steel', 0, apexY, 0, -8.6, height - 2.9, 0, 0.1);
  // Lyftvagn, kabel och krok.
  const tx = boom * 0.6;
  B('accent', 1.1, 0.55, 1.3, tx, topY(tx) - 1.95, 0);
  const hookY = Math.max(10.5, height * 0.46);
  M('steel', tx, topY(tx) - 2.1, 0, tx, hookY + 0.9, 0, 0.075);
  B('steel', 0.85, 0.9, 0.6, tx, hookY + 0.45, 0);
  M('steel', tx, hookY, 0, tx, hookY - 0.55, 0, 0.16);
  M('accent', tx - 0.24, hookY - 0.55, 0, tx, hookY - 0.92, 0, 0.13);
  M('accent', tx + 0.24, hookY - 0.55, 0, tx, hookY - 0.92, 0, 0.13);
  // Röda flygfyrar på topp och bomspets.
  const a = F(0, apexY + 0.36, 0);
  P.add('beacon', new THREE.SphereGeometry(0.26, 8, 6), a[0], a[1], a[2]);
  const t = F(boom, topY(boom) + 0.36, 0);
  P.add('beacon', new THREE.SphereGeometry(0.24, 8, 6), t[0], t[1], t[2]);
}
/** Sågtakslagerhus på norra sidan: glasade tandsidor med varma fönsterrader. */
function addSawtooth(P: Parts): void {
  // Flyttat från mitten (x = −12) till den västra flanken så att den öppna
  // kajens mittsektor (x −32..32) får fri sikt mot kranar, fartyg och hav.
  const cx = -52;
  const z = -86;
  const w = 22;
  const d = 12;
  const eave = 15.2;
  const rise = 3.8;
  const teeth = 3;
  P.box('brick', w, eave + 0.9, d, cx, (eave - 0.9) / 2, z);
  P.box('steel', w + 0.5, 1.7, d + 0.5, cx, 0.05, z);
  const tw = w / teeth;
  for (let t = 0; t < teeth; t++) {
    const x0 = cx - w / 2 + t * tw;
    P.box('steel', tw - 0.25, rise, 0.42, x0 + tw / 2, eave + rise / 2, z + d / 2 - 0.15);
    for (let k = 0; k < 4; k++) P.warm(x0 + 1.35 + k * 1.7, eave + 1.9, z + d / 2 + 0.14, 1.25, 1.4, 0.1, 0.86);
    const ang = Math.atan2(-rise, tw);
    P.box('roof', Math.hypot(tw, rise) + 0.2, 0.3, d + 0.6, x0 + tw / 2, eave + rise / 2, z, 0, 0, ang);
  }
  P.box('steel', 1.5, 1.2, 1.5, cx - 6.6, eave + rise + 0.5, z - 2.4);
  P.box('steel', 1.9, 0.2, 1.9, cx - 6.6, eave + rise + 1.15, z - 2.4);
}
/** Sadeltakslagerhus i nordöst med gavel mot torget och två rader varma fönster. */
function addGableWarehouse(P: Parts): void {
  const cx = 53;
  const z = -85;
  const w = 24;
  const d = 12;
  const eave = 15.6;
  const rise = 6.9;
  P.box('brick', w, eave + 0.9, d, cx, (eave - 0.9) / 2, z);
  P.box('steel', w + 0.5, 1.7, d + 0.5, cx, 0.05, z);
  const slope = Math.hypot(w / 2, rise);
  const ang = Math.atan2(rise, w / 2);
  P.box('roof', slope + 0.35, 0.36, d + 0.9, cx - w / 4, eave + rise / 2, z, 0, 0, ang);
  P.box('roof', slope + 0.35, 0.36, d + 0.9, cx + w / 4, eave + rise / 2, z, 0, 0, -ang);
  P.box('steel', 0.4, 0.25, d + 1.0, cx, eave + rise + 0.12, z);
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, rise);
  shape.closePath();
  P.add('brick', new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false }), cx, eave, z + d / 2 - 0.42);
  for (const k of [-2.4, 0, 2.4]) P.warm(cx + k, eave + 2.5, z + d / 2 + 0.14, 1.1, 1.15, 0.1, 0.92);
  for (let k = 0; k < 8; k++) {
    const x = cx - w / 2 + 1.8 + k * 2.92;
    P.warm(x, 14.3, z + d / 2 + 0.06, 1.15, 1.05, 0.1, 0.86);
    P.warm(x, 9.7, z + d / 2 + 0.06, 1.15, 1.05, 0.1, 0.68);
  }
  P.box('steel', 4.2, 4.6, 0.18, cx + 5.4, 2.6, z + d / 2 + 0.05);
  P.box('brick', 1.0, 2.8, 1.0, cx - 6.2, eave + rise * 0.55, z - 2.2);
  P.box('steel', 1.3, 0.18, 1.3, cx - 6.2, eave + rise * 0.55 + 1.48, z - 2.2);
}
/** Östligt magasin med sadeltak, varma fönsterrader och lastport mot väster. */
function addEastWarehouse(P: Parts): void {
  const cx = 73;
  const z = 6;
  const w = 12;
  const d = 24;
  const eave = 13.5;
  const rise = 5.5;
  P.box('plaster', w, eave + 0.9, d, cx, (eave - 0.9) / 2, z);
  P.box('steel', w + 0.5, 1.7, d + 0.5, cx, 0.05, z);
  const slope = Math.hypot(w / 2, rise);
  const ang = Math.atan2(rise, w / 2);
  P.box('roof', slope + 0.3, 0.34, d + 0.8, cx - w / 4, eave + rise / 2, z, 0, 0, ang);
  P.box('roof', slope + 0.3, 0.34, d + 0.8, cx + w / 4, eave + rise / 2, z, 0, 0, -ang);
  P.box('steel', 0.35, 0.22, d + 0.9, cx, eave + rise + 0.11, z);
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, rise);
  shape.closePath();
  for (const gz of [z - d / 2, z + d / 2 - 0.5]) {
    P.add('plaster', new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false }), cx, eave, gz);
  }
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 8; k++) {
      P.warm(cx - w / 2 - 0.02, 5.2 + row * 2.9, z - 10.2 + k * 2.9, 0.12, 1.05, 1.2, row === 2 ? 0.86 : 0.7);
    }
  }
  P.box('steel', 0.2, 4.0, 4.6, cx - w / 2 - 0.05, 2.2, z + 7.4);
  P.box('roof', 0.6, 0.3, 5.2, cx - w / 2 - 0.2, 4.4, z + 7.4);
  P.box('steel', 1.6, 0.9, 5.5, cx, eave + rise * 0.62, z - 2);
  for (const k of [-1.8, 1.8]) P.warm(cx - w / 2 - 0.05, eave + 1.6, z + k, 0.12, 0.7, 1.5, 0.6);
}
/** Silokluster i nordost med katwalk och transportband mot lagerhuset. */
function addSilos(P: Parts): void {
  const specs: readonly (readonly [number, number, number, number])[] = [
    [66, -49, 2.6, 22], [71, -45.5, 3.0, 26], [66.5, -41.5, 2.4, 19],
  ];
  for (const [x, z, r, h] of specs) {
    P.cyl('plaster', r, r, h, x, h / 2, z, 12);
    P.cyl('steel', r + 0.25, r + 0.25, 2.2, x, 0.3, z, 12);
    P.cyl('steel', r + 0.18, r + 0.18, 0.5, x, h - 0.1, z, 12);
    P.cyl('steel', r + 0.12, r + 0.12, 0.28, x, h * 0.55, z, 12);
    P.cyl('roof', 0.12, r + 0.2, 1.9, x, h + 1.0, z, 12);
  }
  P.beam('steel', 66, 22.4, -49, 71, 26.4, -45.5, 0.5);
  P.beam('steel', 66.5, 19.4, -41.5, 71, 25.6, -45.5, 0.55);
  P.box('steel', 2.2, 0.5, 2.2, 66, 22.5, -49);
  P.box('steel', 2.4, 0.5, 2.4, 71, 26.4, -45.5);
  P.beam('steel', 71, 26.4, -45.5, 61.5, 14.6, -78.5, 1.0);
  P.add('beacon', new THREE.SphereGeometry(0.22, 8, 6), 71, 28.4, -45.5);
}
/** Bygg alla kulisseobjekt (kranar, lagerhus, silor, skorstenar, fartyg) i batchen. */
export function populateBackdrop(P: Parts): void {
  addCrane(P, -67, -80, -0.42, 27, 30);
  addCrane(P, 70.5, -88, Math.PI + 0.35, 33, 32);
  addCrane(P, 69, -12, Math.PI / 2 + 0.12, 25, 22);
  addSawtooth(P);
  addGableWarehouse(P);
  addEastWarehouse(P);
  addSilos(P);
  addChimneys(P);
  addShip(P);
}
