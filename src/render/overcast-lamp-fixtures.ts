import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  WARNING_RED,
  warningBeacons,
  type FloodlightHead,
  type FloodlightMastAnchor,
  type SodiumLampAnchor,
} from '../data/maps/harbor-01/overcast-lamp-anchors';

/**
 * Procedurgeometri för overcast-lamps: gooseneck-armaturer, stolplyktor,
 * fasadlyktor, låga amberlyktor samt floodlightmastar med tvärbalk, stag och
 * strålkastarhuvuden. Allt bakas in i tre delade batcher (järn, emalj, linser)
 * så hela armatur- och mastlagret blir tre draw calls. Ingen kollision, inga
 * externa assets – bara three-primitiv.
 */

export interface OvercastFixtureGeometry {
  /** Mörkt smidesjärn: fästen, armar, stolpar, master, stag och lyktstommar. */
  iron: THREE.BufferGeometry;
  /** Emaljerade kåpor/hattar (dubbelsidiga så insidan fångar lampglöden). */
  enamel: THREE.BufferGeometry;
  /** Ljusa linser/glaskupor; HDR-ton i vertexfärger (linjär arbetsrymd). */
  lens: THREE.BufferGeometry;
}

type Bucket = THREE.BufferGeometry[];
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const UNIT = new THREE.Vector3(1, 1, 1);

/** Placera en primitiv i lokalrummet: translation + Euler-rotation + skala. */
function placed(
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = sx,
  sz = sx,
): THREE.BufferGeometry {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
  return geo;
}

/** Cylinder mellan två världspunkter (stag, hängare, diagonala knän). */
function strut(from: readonly [number, number, number], to: readonly [number, number, number], radius: number): THREE.BufferGeometry {
  const a = new THREE.Vector3(from[0], from[1], from[2]);
  const b = new THREE.Vector3(to[0], to[1], to[2]);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir.normalize());
  const geo = new THREE.CylinderGeometry(radius, radius, len, 6);
  geo.applyMatrix4(new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), q, UNIT));
  return geo;
}

/** Lins med HDR-vertexfärg: `color` (sRGB-hex) gånger `hdr` i linjär rymd. */
function tintedLens(geo: THREE.BufferGeometry, color: number, hdr: number, base: THREE.Matrix4 | null = null): THREE.BufferGeometry {
  if (base) geo.applyMatrix4(base);
  const c = new THREE.Color(color);
  const count = geo.attributes.position!.count;
  const rgb = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    rgb[i * 3] = c.r * hdr;
    rgb[i * 3 + 1] = c.g * hdr;
    rgb[i * 3 + 2] = c.b * hdr;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  return geo;
}

function commit(local: Bucket, base: THREE.Matrix4 | null, target: Bucket): void {
  for (const geo of local) {
    if (base) geo.applyMatrix4(base);
    target.push(geo);
  }
  local.length = 0;
}

function merge(bucket: Bucket): THREE.BufferGeometry {
  if (bucket.length === 0) return new THREE.BufferGeometry();
  const merged = mergeGeometries(bucket, false);
  for (const geo of bucket) geo.dispose();
  bucket.length = 0;
  return merged ?? new THREE.BufferGeometry();
}

/* -------------------------------------------------------------------------- */
/* 1. Väggarmatur med svanhals och emaljerad kåpa (norra kajmuren)            */
/* -------------------------------------------------------------------------- */

function addBracketLamp(a: SodiumLampAnchor, iron: Bucket, enamel: Bucket, lens: Bucket): void {
  const arm = a.arm;
  const mountY = a.armRise;
  const li: Bucket = [];
  const le: Bucket = [];
  const ll: Bucket = [];

  // Väggplatta med fyra bultar.
  li.push(placed(new THREE.BoxGeometry(0.28, 0.46, 0.07), 0, mountY, -arm + 0.02));
  for (const dx of [-0.09, 0.09]) {
    for (const dy of [-0.17, 0.17]) {
      li.push(placed(new THREE.SphereGeometry(0.026, 6, 4), dx, mountY + dy, -arm + 0.065));
    }
  }
  // Svanhals: ut från väggen, upp i en mjuk böj och ned i kåpans hals.
  const goose = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, mountY - 0.06, -arm + 0.06),
    new THREE.Vector3(0, mountY, -arm + 0.34),
    new THREE.Vector3(0, mountY - 0.02, -arm + 0.64),
    new THREE.Vector3(0, mountY - 0.24, -arm * 0.45),
    new THREE.Vector3(0, 0.32, -0.22),
    new THREE.Vector3(0, 0.22, -0.06),
  ]);
  li.push(new THREE.TubeGeometry(goose, 16, 0.034, 6, false));
  // Gängad hals, topplock och ring runt kåpans mynning.
  li.push(placed(new THREE.CylinderGeometry(0.085, 0.105, 0.09, 12), 0, 0.225, -0.035));
  li.push(placed(new THREE.CylinderGeometry(0.085, 0.125, 0.075, 12), 0, 0.21, 0));
  le.push(placed(new THREE.CylinderGeometry(0.08, 0.335, 0.28, 20, 1, true), 0, 0.06, 0));
  li.push(placed(new THREE.TorusGeometry(0.335, 0.02, 6, 24), 0, -0.08, 0, Math.PI / 2));
  // Glödlins: lite utskjutande frostad natriumkupa under kåpan.
  const bulb = new THREE.SphereGeometry(0.092, 14, 10);
  bulb.scale(1, 1.14, 1);
  ll.push(tintedLens(placed(bulb, 0, -0.045, 0), a.color, 3.3));
  // Liten glashals mellan kåpans topp och kupan.
  li.push(placed(new THREE.CylinderGeometry(0.04, 0.058, 0.1, 8), 0, 0.12, 0));

  const yaw = Math.atan2(a.outward[0], a.outward[1]);
  const base = new THREE.Matrix4().makeRotationY(yaw).setPosition(a.position[0], a.position[1], a.position[2]);
  commit(li, base, iron);
  commit(le, base, enamel);
  commit(ll, base, lens);
}

/* -------------------------------------------------------------------------- */
/* 2. Klassisk stolplykta norr om stadsporten                                 */
/* -------------------------------------------------------------------------- */

function addPostLamp(a: SodiumLampAnchor, iron: Bucket, enamel: Bucket, lens: Bucket): void {
  const [x, y, z] = a.position;
  const poleTop = y - 0.22;
  // Gjuten fot, skaft och krage.
  iron.push(placed(new THREE.CylinderGeometry(0.2, 0.27, 0.44, 10), x, 0.22, z));
  iron.push(placed(new THREE.CylinderGeometry(0.25, 0.27, 0.1, 10), x, 0.5, z));
  iron.push(placed(new THREE.CylinderGeometry(0.055, 0.085, poleTop - 0.52, 10), x, 0.52 + (poleTop - 0.52) / 2, z));
  iron.push(placed(new THREE.CylinderGeometry(0.13, 0.1, 0.1, 10), x, poleTop + 0.03, z));
  // Lyktstomme: fyra hörnstolpar och två fyrkantiga ramar.
  const half = 0.155;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      iron.push(placed(new THREE.BoxGeometry(0.03, 0.4, 0.03), x + sx * half, y, z + sz * half));
    }
  }
  for (const yy of [y - 0.2, y + 0.2]) {
    iron.push(placed(new THREE.BoxGeometry(0.34, 0.035, 0.035), x, yy, z - half));
    iron.push(placed(new THREE.BoxGeometry(0.34, 0.035, 0.035), x, yy, z + half));
    iron.push(placed(new THREE.BoxGeometry(0.035, 0.035, 0.34), x - half, yy, z));
    iron.push(placed(new THREE.BoxGeometry(0.035, 0.035, 0.34), x + half, yy, z));
  }
  // Frostad amberkupa.
  lens.push(tintedLens(placed(new THREE.BoxGeometry(0.27, 0.36, 0.27), x, y, z), a.color, 2.7));
  // Fyrkantig pyramidhatt och spira.
  enamel.push(placed(new THREE.ConeGeometry(0.275, 0.24, 4), x, y + 0.34, z, 0, Math.PI / 4));
  iron.push(placed(new THREE.SphereGeometry(0.042, 8, 6), x, y + 0.47, z));
  iron.push(placed(new THREE.CylinderGeometry(0.014, 0.022, 0.14, 6), x, y + 0.54, z));
}

/* -------------------------------------------------------------------------- */
/* 3. Fasadlykta på kajhotellet (korg med pyramidhatt)                        */
/* -------------------------------------------------------------------------- */

function addFacadeLantern(a: SodiumLampAnchor, iron: Bucket, enamel: Bucket, lens: Bucket): void {
  const arm = a.arm;
  const mountY = a.armRise;
  const li: Bucket = [];
  const le: Bucket = [];
  const ll: Bucket = [];

  // Väggplatta med bultar.
  li.push(placed(new THREE.BoxGeometry(0.2, 0.4, 0.07), 0, mountY, -arm + 0.02));
  for (const dx of [-0.065, 0.065]) {
    for (const dy of [-0.14, 0.14]) {
      li.push(placed(new THREE.SphereGeometry(0.021, 6, 4), dx, mountY + dy, -arm + 0.06));
    }
  }
  // Smidesarm som böjer ut från väggen och slutar i lyktans hatt.
  const scroll = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, mountY - 0.16, -arm + 0.06),
    new THREE.Vector3(0, mountY, -arm + 0.32),
    new THREE.Vector3(0, mountY, -0.3),
    new THREE.Vector3(0, 0.43, -0.03),
  ]);
  li.push(new THREE.TubeGeometry(scroll, 12, 0.026, 6, false));
  // Korg: fyra hörnstolpar, ramar, glasskåpa och tak.
  const half = 0.15;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      li.push(placed(new THREE.BoxGeometry(0.028, 0.36, 0.028), sx * half, 0, sz * half));
    }
  }
  for (const yy of [-0.18, 0.18]) {
    li.push(placed(new THREE.BoxGeometry(0.33, 0.032, 0.032), 0, yy, -half));
    li.push(placed(new THREE.BoxGeometry(0.33, 0.032, 0.032), 0, yy, half));
    li.push(placed(new THREE.BoxGeometry(0.032, 0.032, 0.33), -half, yy, 0));
    li.push(placed(new THREE.BoxGeometry(0.032, 0.032, 0.33), half, yy, 0));
  }
  ll.push(tintedLens(placed(new THREE.BoxGeometry(0.25, 0.32, 0.25), 0, 0, 0), a.color, 2.5));
  // Fyrkantig plåthatt, toppkula och droppe under korgen.
  li.push(placed(new THREE.ConeGeometry(0.285, 0.2, 4), 0, 0.3, 0, 0, Math.PI / 4));
  li.push(placed(new THREE.SphereGeometry(0.042, 8, 6), 0, 0.44, 0));
  li.push(placed(new THREE.ConeGeometry(0.05, 0.13, 6), 0, -0.27, 0, Math.PI));

  const yaw = Math.atan2(a.outward[0], a.outward[1]);
  const base = new THREE.Matrix4().makeRotationY(yaw).setPosition(a.position[0], a.position[1], a.position[2]);
  commit(li, base, iron);
  commit(le, base, enamel);
  commit(ll, base, lens);
}

/* -------------------------------------------------------------------------- */
/* 4. Låg amberlykta ovanpå en förtöjningspollare                             */
/* -------------------------------------------------------------------------- */

function addQuayMarker(a: SodiumLampAnchor, iron: Bucket, lens: Bucket): void {
  const [x, y, z] = a.position;
  // Passar ovanpå den befintliga pollaren (topp y = 0.84): fot y-0.15.
  iron.push(placed(new THREE.BoxGeometry(0.27, 0.06, 0.27), x, y - 0.15, z));
  iron.push(placed(new THREE.BoxGeometry(0.24, 0.03, 0.24), x, y - 0.215, z));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      iron.push(placed(new THREE.BoxGeometry(0.024, 0.22, 0.024), x + sx * 0.1, y, z + sz * 0.1));
    }
  }
  lens.push(tintedLens(placed(new THREE.BoxGeometry(0.17, 0.2, 0.17), x, y, z), a.color, 2.2));
  iron.push(placed(new THREE.ConeGeometry(0.19, 0.14, 4), x, y + 0.17, z, 0, Math.PI / 4));
  iron.push(placed(new THREE.SphereGeometry(0.028, 6, 4), x, y + 0.26, z));
}

/* -------------------------------------------------------------------------- */
/* 5. Floodlightmastar och strålkastarhuvuden                                 */
/* -------------------------------------------------------------------------- */

function addFloodHead(head: FloodlightHead, iron: Bucket, lens: Bucket): void {
  const holder = new THREE.Object3D();
  holder.position.set(head.position[0], head.position[1], head.position[2]);
  holder.lookAt(head.target[0], head.target[1], head.target[2]);
  holder.updateMatrix();
  const base = holder.matrix;
  const local: Bucket = [];

  // Hölje, bakre kylflänsar, frontram och visir.
  local.push(placed(new THREE.BoxGeometry(0.74, 0.44, 0.34), 0, 0, -0.07));
  local.push(placed(new THREE.BoxGeometry(0.7, 0.36, 0.035), 0, 0, 0.075));
  local.push(placed(new THREE.BoxGeometry(0.82, 0.045, 0.28), 0, 0.245, 0.14, 0.16));
  local.push(placed(new THREE.BoxGeometry(0.03, 0.36, 0.24), -0.385, 0.05, 0.12));
  local.push(placed(new THREE.BoxGeometry(0.03, 0.36, 0.24), 0.385, 0.05, 0.12));
  for (const fy of [-0.13, 0, 0.13]) {
    local.push(placed(new THREE.BoxGeometry(0.52, 0.035, 0.1), 0, fy, -0.28));
  }
  commit(local, base, iron);
  // Varm natriumlins i fronten.
  lens.push(tintedLens(placed(new THREE.BoxGeometry(0.6, 0.3, 0.045), 0, 0, 0.1), head.color, 3.6));
}

function addMast(m: FloodlightMastAnchor, iron: Bucket, lens: Bucket): void {
  const bx = m.base[0];
  const bz = m.base[1];
  const h = m.height;
  // Taperad stålstolpe från 1 m under marken till toppen, med fotplatta.
  iron.push(placed(new THREE.CylinderGeometry(0.105, 0.24, h + 1, 10), bx, (h - 1) / 2, bz));
  iron.push(placed(new THREE.CylinderGeometry(0.44, 0.52, 0.36, 12), bx, 0.18, bz));
  iron.push(placed(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 10), bx, m.crossbarY - 0.02, bz));
  // Tvärbalk.
  const barLen = m.armHalf * 2 + 0.36;
  if (m.armAxis === 'x') {
    iron.push(placed(new THREE.CylinderGeometry(0.07, 0.07, barLen, 8), bx, m.crossbarY, bz, 0, 0, Math.PI / 2));
  } else {
    iron.push(placed(new THREE.CylinderGeometry(0.07, 0.07, barLen, 8), bx, m.crossbarY, bz, Math.PI / 2, 0, 0));
  }
  // Diagonala knän från stolpen ut till balkens ändar.
  for (const s of [-1, 1]) {
    const tip: [number, number, number] = m.armAxis === 'x'
      ? [bx + s * (m.armHalf - 0.12), m.crossbarY - 0.08, bz]
      : [bx, m.crossbarY - 0.08, bz + s * (m.armHalf - 0.12)];
    iron.push(strut([bx, m.crossbarY - 1.5, bz], tip, 0.032));
  }
  // Blixtstång och liten fyrkrage högst upp.
  iron.push(placed(new THREE.CylinderGeometry(0.085, 0.12, 0.14, 8), bx, h - 0.02, bz));
  iron.push(placed(new THREE.CylinderGeometry(0.022, 0.045, 0.72, 6), bx, h + 0.28, bz));
  iron.push(placed(new THREE.CylinderGeometry(0.06, 0.075, 0.12, 8), bx, h + 0.62, bz));
  // Röd fyrlins högst upp (glödbillboarden i overcast-lamps lägger halon runt).
  lens.push(tintedLens(placed(new THREE.SphereGeometry(0.085, 8, 6), bx, h + 0.68, bz), WARNING_RED, 3.2));
  // Stag: tunna vajrar från strax under tvärbalken till markfästena.
  for (const stay of m.stays) {
    iron.push(strut([bx, m.crossbarY - 0.7, bz], [stay[0], 0.06, stay[1]], 0.022));
  }
  // Hängare + strålkastarhuvuden.
  for (const head of m.heads) {
    iron.push(strut(
      [head.position[0], head.position[1] + 0.2, head.position[2]],
      [head.position[0], m.crossbarY, head.position[2]],
      0.032,
    ));
    addFloodHead(head, iron, lens);
  }
}

/* -------------------------------------------------------------------------- */
/* Publik byggare                                                             */
/* -------------------------------------------------------------------------- */

/** Bygg alla armaturer, pollarlyktor och master till tre delade geometrier. */
export function buildOvercastFixtureGeometry(
  lamps: readonly SodiumLampAnchor[],
  masts: readonly FloodlightMastAnchor[],
): OvercastFixtureGeometry {
  const iron: Bucket = [];
  const enamel: Bucket = [];
  const lens: Bucket = [];
  for (const lamp of lamps) {
    if (lamp.kind === 'quay-wall') addBracketLamp(lamp, iron, enamel, lens);
    else if (lamp.kind === 'street-post') addPostLamp(lamp, iron, enamel, lens);
    else if (lamp.kind === 'facade-lantern') addFacadeLantern(lamp, iron, enamel, lens);
    else addQuayMarker(lamp, iron, lens);
  }
  for (const mast of masts) addMast(mast, iron, lens);
  // Fyrlinser + små rörstumpar på de handplacerade varningsljusen (kran, fyr,
  // Lotsutkiken) så de får en skarp kärna i dimman utöver den additiva halon.
  for (const beacon of warningBeacons) {
    const [bx, by, bz] = beacon.position;
    const stem = Math.max(0.08, by - beacon.mountY);
    iron.push(placed(new THREE.CylinderGeometry(0.028, 0.045, stem, 6), bx, by - stem / 2, bz));
    lens.push(tintedLens(placed(new THREE.SphereGeometry(0.05 + beacon.size * 0.035, 10, 8), bx, by, bz), beacon.color, 3.2));
  }
  return { iron: merge(iron), enamel: merge(enamel), lens: merge(lens) };
}
