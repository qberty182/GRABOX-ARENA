import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { WeaponId } from '../data/weapons';
import type { V3, VMPalette } from './viewmodel-materials';

/**
 * GRÅBOX — small geometry kit for the first-person weapons.
 *
 * Local space convention for every weapon: bore runs along Z, muzzle toward
 * -Z, stock toward +Z, +Y up, +X is the shooter's right. All geometry built
 * through the kit is tracked for `dispose()`, and every mesh is a child of a
 * group that the viewmodel owns.
 */

export interface PartOpts {
  rot?: V3;
  name?: string;
}
export interface RBoxOpts extends PartOpts {
  /** Corner rounding radius (clamped to half the smallest side). */
  r?: number;
  seg?: 1 | 2;
}
export interface CylOpts extends PartOpts {
  axis?: 'x' | 'y' | 'z';
  seg?: number;
  open?: boolean;
}
export interface TorusOpts extends PartOpts {
  arc?: number;
  seg?: number;
  tubular?: number;
}
export interface SphereOpts extends PartOpts {
  seg?: number;
  scale?: V3;
}

export interface MuzzleFlashHandle {
  /** level 0..~1; drives visibility, scale, material opacity and the light. */
  set(level: number, time: number): void;
}

/**
 * En ledad förstapersonsarm: handen poseras i vapnets lokala rum och
 * ärmen sträcks från handleden till armbågen. `hand` och `sleeve` är syskon
 * under vapengruppen så att de följer vapnets rörelser men kan animeras
 * oberoende av varandra (t.ex. när vänsterhanden greppar magasinet).
 */
export interface ArmRig {
  /** Handgruppens origo = handgreppets ankarpunkt i vapnets lokala rum. */
  hand: THREE.Group;
  /** Ärmgrupp med +Y längs underarmen; skalas i Y till aktuell längd. */
  sleeve: THREE.Group;
  /** Handledens position i handgruppens lokala rum. */
  wristLocal: V3;
  /** Armbågens viloläge i vapnets lokala rum. */
  elbow: V3;
  /** Handens viloposition/rotation i vapnets lokala rum. */
  restPos: V3;
  restRot: V3;
}

/** Ett rörligt slutstycke/mantelhandtag (gruppen ligger i vapnets lokala rum). */
export interface BoltRig {
  group: THREE.Group;
  /** Translation vid fullt tillbakadraget läge. */
  travel: V3;
}

/** Ankarpunkter för vänsterhanden när den lämnar handskyddet under omladdning. */
export interface ReloadHandPose {
  magPos: V3;
  magRot: V3;
  chargePos: V3;
  chargeRot: V3;
}

/** Everything the orchestrator needs to pose and animate one weapon. */
export interface WeaponRig {
  id: WeaponId;
  group: THREE.Group;
  /** Animated magazine group (local origin at the magwell); null if fixed. */
  magazine: THREE.Object3D | null;
  /** Magazine drop delta (position offset + Euler delta) at full removal. */
  magDrop: { offset: V3; rot: V3 };
  /** Ledade armar (höger på pistolgreppet, vänster på handskyddet). */
  arms?: { right: ArmRig; left: ArmRig };
  /** Animerdbart slutstycke/mantelhandtag. */
  bolt?: BoltRig | null;
  /** Handpositioner för magasinsgrepp och mantel/slutstycke. */
  reloadPose?: ReloadHandPose;
  hipPos: V3;
  hipRot: V3;
  adsPos: V3;
  adsRot: V3;
  /** Local sight-line point that is placed at `adsTarget` when aiming. */
  aim: V3;
  adsTarget: V3;
  flash: MuzzleFlashHandle;
  /** Recoil multiplier for fireKick (SMG light, marksman heavy). */
  kick: number;
  /** Root is hidden from this ADS value upward (marksman scope hand-off). */
  hideAtAds: number | null;
  /** Optional release hook for a loaded GLB rig (procedural rigs live in the kit). */
  dispose?(): void;
}

export class VMKit {
  readonly geoms: THREE.BufferGeometry[] = [];
  readonly mat: VMPalette;

  constructor(mat: VMPalette) {
    this.mat = mat;
  }

  private put(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    material: THREE.Material,
    pos: V3,
    rot?: V3,
    name?: string,
  ): THREE.Mesh {
    this.geoms.push(geo);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  /** Plain box — cheap detail geometry (rail teeth, ports, trims). */
  box(parent: THREE.Object3D, material: THREE.Material, size: V3, pos: V3, opts: PartOpts = {}): THREE.Mesh {
    return this.put(parent, new THREE.BoxGeometry(size[0], size[1], size[2]), material, pos, opts.rot, opts.name);
  }

  /** Rounded box — receivers, furniture, gloves. seg 2 only for hero shapes. */
  rbox(parent: THREE.Object3D, material: THREE.Material, size: V3, pos: V3, opts: RBoxOpts = {}): THREE.Mesh {
    const [w, h, d] = size;
    const radius = Math.min(opts.r ?? 0.008, Math.min(w, h, d) * 0.48);
    return this.put(parent, new RoundedBoxGeometry(w, h, d, opts.seg ?? 1, radius), material, pos, opts.rot, opts.name);
  }

  private axisRot(axis: CylOpts['axis'], rot?: V3): [number, number, number] {
    const base: [number, number, number] = axis === 'z' ? [Math.PI / 2, 0, 0] : axis === 'x' ? [0, 0, -Math.PI / 2] : [0, 0, 0];
    if (!rot) return base;
    return [base[0] + rot[0], base[1] + rot[1], base[2] + rot[2]];
  }

  /** Cylinder; `axis: 'z'` points its +Y (rTop) end toward +Z. */
  cyl(
    parent: THREE.Object3D,
    material: THREE.Material,
    rTop: number,
    rBot: number,
    len: number,
    pos: V3,
    opts: CylOpts = {},
  ): THREE.Mesh {
    const geo = new THREE.CylinderGeometry(rTop, rBot, len, opts.seg ?? 12, 1, opts.open ?? false);
    return this.put(parent, geo, material, pos, this.axisRot(opts.axis, opts.rot), opts.name);
  }

  capsule(parent: THREE.Object3D, material: THREE.Material, radius: number, length: number, pos: V3, opts: CylOpts = {}): THREE.Mesh {
    const geo = new THREE.CapsuleGeometry(radius, length, 4, opts.seg ?? 8);
    return this.put(parent, geo, material, pos, this.axisRot(opts.axis, opts.rot), opts.name);
  }

  /**
   * Mjuk, rundad lem mellan två punkter: kapsel med halvklotformade ändar och
   * valfri avsmalning (rA → rB) — fingrar, tummar och handleder utan platta
   * cylinderändar. Normalerna räknas fram för mjuk skuggning.
   */
  softRod(parent: THREE.Object3D, material: THREE.Material, a: V3, b: V3, rA: number, rB: number = rA,
    opts: { seg?: number; cap?: number; name?: string } = {}): THREE.Mesh {
    const start = new THREE.Vector3(a[0], a[1], a[2]);
    const end = new THREE.Vector3(b[0], b[1], b[2]);
    const dir = end.clone().sub(start);
    const len = Math.max(0.0004, dir.length());
    const seg = opts.seg ?? 10, cap = opts.cap ?? 4, body = 2;
    // Stationer längs +Y, från undre polen (y = −rA) till övre polen (y = len + rB).
    const stations: Array<[number, number]> = [];
    for (let i = 0; i <= cap; i++) {
      const ang = -Math.PI / 2 + (i / cap) * (Math.PI / 2);
      stations.push([Math.sin(ang) * rA, Math.cos(ang) * rA]);
    }
    for (let i = 1; i <= body; i++) {
      const t = i / body;
      stations.push([len * t, rA + (rB - rA) * t]);
    }
    for (let i = 1; i <= cap; i++) {
      const ang = (i / cap) * (Math.PI / 2);
      stations.push([len + Math.sin(ang) * rB, Math.cos(ang) * rB]);
    }
    const positions: number[] = [], indices: number[] = [], ringStart: number[] = [], ringCount: number[] = [];
    for (const [y, r] of stations) {
      ringStart.push(positions.length / 3);
      if (r < 1e-5) { ringCount.push(1); positions.push(0, y, 0); } else {
        ringCount.push(seg);
        for (let k = 0; k < seg; k++) {
          const ang = (k / seg) * Math.PI * 2;
          positions.push(Math.cos(ang) * r, y, Math.sin(ang) * r);
        }
      }
    }
    for (let i = 0; i < stations.length - 1; i++) {
      const aStart = ringStart[i];
      const bStart = ringStart[i + 1];
      const aSingle = ringCount[i] === 1;
      const bSingle = ringCount[i + 1] === 1;
      for (let k = 0; k < seg; k++) {
        const k2 = (k + 1) % seg;
        const a0 = aSingle ? aStart : aStart + k, a1 = aSingle ? aStart : aStart + k2;
        const b0 = bSingle ? bStart : bStart + k, b1 = bSingle ? bStart : bStart + k2;
        if (aSingle) indices.push(a0, b0, b1);
        else if (bSingle) indices.push(a0, b0, a1);
        else indices.push(a0, b0, b1, a0, b1, a1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    if (opts.name) mesh.name = opts.name;
    parent.add(mesh);
    this.geoms.push(geo);
    return mesh;
  }

  /** Tapered rod between two points (arms, struts, bipod legs, fingers). */
  rod(
    parent: THREE.Object3D,
    material: THREE.Material,
    a: V3,
    b: V3,
    rA: number,
    rB: number = rA,
    opts: { seg?: number; name?: string } = {},
  ): THREE.Mesh {
    const start = new THREE.Vector3(a[0], a[1], a[2]);
    const end = new THREE.Vector3(b[0], b[1], b[2]);
    const dir = end.clone().sub(start);
    const length = Math.max(0.0001, dir.length());
    const geo = new THREE.CylinderGeometry(rB, rA, length, opts.seg ?? 10, 1);
    this.geoms.push(geo);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    if (opts.name) mesh.name = opts.name;
    parent.add(mesh);
    return mesh;
  }

  /** Torus in the XY plane (hole along Z) by default; use rot for other planes. */
  torus(parent: THREE.Object3D, material: THREE.Material, radius: number, tube: number, pos: V3, opts: TorusOpts = {}): THREE.Mesh {
    const geo = new THREE.TorusGeometry(radius, tube, opts.seg ?? 8, opts.tubular ?? 20, opts.arc ?? Math.PI * 2);
    return this.put(parent, geo, material, pos, opts.rot, opts.name);
  }

  sphere(parent: THREE.Object3D, material: THREE.Material, radius: number, pos: V3, opts: SphereOpts = {}): THREE.Mesh {
    const seg = opts.seg ?? 12;
    const geo = new THREE.SphereGeometry(radius, seg, Math.max(6, Math.round(seg * 0.7)));
    const mesh = this.put(parent, geo, material, pos, opts.rot, opts.name);
    if (opts.scale) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
    return mesh;
  }

  /** Flat disc (lens caps, bore shadow); faces +Z unless rotated. */
  disc(parent: THREE.Object3D, material: THREE.Material, radius: number, pos: V3, opts: PartOpts & { seg?: number } = {}): THREE.Mesh {
    const geo = new THREE.CircleGeometry(radius, opts.seg ?? 20);
    return this.put(parent, geo, material, pos, opts.rot, opts.name);
  }

  /** Picatinny-style rail: a base bar with evenly spaced raised lugs. */
  rail(parent: THREE.Object3D, material: THREE.Material, pos: V3, length: number, opts: { width?: number } = {}): void {
    const w = opts.width ?? 0.034;
    this.box(parent, material, [w, 0.010, length], pos);
    const count = Math.max(2, Math.round(length / 0.022));
    const pitch = length / count;
    for (let i = 0; i < count; i++) {
      const z = pos[2] - length / 2 + pitch * (i + 0.5);
      this.box(parent, material, [w + 0.004, 0.007, pitch * 0.56], [pos[0], pos[1] + 0.0085, z]);
    }
  }
}

/** Smoothstep helper shared by the weapon builders. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
