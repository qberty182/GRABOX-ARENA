import * as THREE from 'three';
import type { WeaponId } from '../data/weapons';

/**
 * Utkastade patronhylsor (brass) från spelarens vapen.
 *
 * En enda InstancedMesh (en draw call) med återanvänd lathe-geometri och
 * material. Varje hylsa följer en liten ballistisk båge, studsar lätt mot
 * marken och tonar bort genom att krympa efter ~2,2–4 s. Poolen är fast
 * (40 platser) och återanvänder den äldsta hylsan när den är full.
 * Världskoordinater – gruppen läggs i world-scenen av Effects.
 */

const GRAVITY = 9.4;
/** Ungefärlig marknivå i world-scenen (hamngolvet ligger på y = 0). */
const GROUND_Y = 0.04;
const CAPACITY = 40;
const SPIN_AXIS = new THREE.Vector3();

interface CasingParams {
  scale: number; sideMin: number; sideMax: number; upMin: number; upMax: number;
  forward: number; spin: number; lifeMin: number; lifeMax: number;
  sideOffset: number; downOffset: number; forwardOffset: number;
}

/** Små presentationsskillnader per vapen – storlek, kastbana och livslängd. */
const PARAMS: Record<WeaponId, CasingParams> = {
  carbine: {
    scale: 1, sideMin: 0.85, sideMax: 1.45, upMin: 1.65, upMax: 2.25, forward: 0.32,
    spin: 13, lifeMin: 2.7, lifeMax: 3.8, sideOffset: 0.15, downOffset: 0.115, forwardOffset: 0.62,
  },
  smg: {
    scale: 0.84, sideMin: 0.95, sideMax: 1.65, upMin: 1.45, upMax: 2.05, forward: 0.28,
    spin: 17, lifeMin: 2.2, lifeMax: 3.2, sideOffset: 0.13, downOffset: 0.105, forwardOffset: 0.6,
  },
  marksman: {
    scale: 1.3, sideMin: 1.05, sideMax: 1.75, upMin: 1.95, upMax: 2.55, forward: 0.3,
    spin: 10, lifeMin: 2.9, lifeMax: 4.0, sideOffset: 0.16, downOffset: 0.12, forwardOffset: 0.64,
  },
};

interface Casing {
  active: boolean; age: number; life: number;
  px: number; py: number; pz: number;
  vx: number; vy: number; vz: number;
  quat: THREE.Quaternion;
  axisX: number; axisY: number; axisZ: number;
  spin: number; scale: number; bounces: number; resting: boolean;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Lathe-profil: bred bottenrand, avsmalnande hylskropp och smal hals. */
function createCasingGeometry(): THREE.LatheGeometry {
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.0104, 0.0),
    new THREE.Vector2(0.0114, 0.0026),
    new THREE.Vector2(0.0102, 0.0058),
    new THREE.Vector2(0.0092, 0.0092),
    new THREE.Vector2(0.009, 0.032),
    new THREE.Vector2(0.0085, 0.0395),
    new THREE.Vector2(0.0066, 0.0455),
    new THREE.Vector2(0.0036, 0.048),
    new THREE.Vector2(0.0, 0.0485),
  ];
  const geometry = new THREE.LatheGeometry(profile, 9);
  // Vertex-färger: ljus mässingsrand → varm hylsa → mörkare hals. En draw call.
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const base = new THREE.Color(0xf3d28c);
  const body = new THREE.Color(0xc99a43);
  const neck = new THREE.Color(0xa8792f);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i += 1) {
    const t = clamp(position.getY(i) / 0.0485, 0, 1);
    if (t < 0.16) c.copy(base).lerp(body, t / 0.16);
    else c.copy(body).lerp(neck, clamp((t - 0.16) / 0.84, 0, 1));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export class CasingPool {
  readonly group = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh;
  private readonly geometry: THREE.LatheGeometry;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly items: Casing[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly delta = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly zero = new THREE.Matrix4().makeScale(0, 0, 0);
  private seed = 0x0c4517;
  private activeCount = 0;
  private hadActive = false;

  constructor() {
    this.group.name = 'fx-casings';
    this.geometry = createCasingGeometry();
    this.material = new THREE.MeshStandardMaterial({
      name: 'fx-casing-brass',
      vertexColors: true,
      color: 0xffffff,
      metalness: 0.88,
      roughness: 0.34,
      emissive: 0x2c200a,
      emissiveIntensity: 0.55,
      envMapIntensity: 1.25,
    });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, CAPACITY);
    this.mesh.name = 'fx-casings-instanced';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    for (let i = 0; i < CAPACITY; i += 1) {
      this.mesh.setMatrixAt(i, this.zero);
      this.items.push({
        active: false, age: 0, life: 1, px: 0, py: -50, pz: 0, vx: 0, vy: 0, vz: 0,
        quat: new THREE.Quaternion(), axisX: 0, axisY: 1, axisZ: 0, spin: 0, scale: 1, bounces: 0, resting: false,
      });
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.mesh);
  }

  /** Antal hylsor som just nu är aktiva (för QA/diagnostik). */
  get liveCount(): number {
    return this.activeCount;
  }

  get capacity(): number {
    return CAPACITY;
  }

  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /**
   * Kasta ut en hylsa från vapnets utkastarport. `ads` (0..1) drar ihop
   * offseten så att hylsan även i ADS lämnar vapnet nära skärmens mitt.
   */
  eject(
    weaponId: WeaponId,
    cameraPos: THREE.Vector3,
    forward: THREE.Vector3,
    right: THREE.Vector3,
    up: THREE.Vector3,
    ads = 0,
  ): void {
    const p = PARAMS[weaponId] ?? PARAMS.carbine;
    const mix = clamp(ads, 0, 1);
    let slot = -1;
    for (let i = 0; i < CAPACITY; i += 1) {
      if (!this.items[i]!.active) { slot = i; break; }
    }
    if (slot < 0) {
      // Poolen är full: återanvänd hylsan som är längst in i sin livstid.
      let oldest = 0;
      for (let i = 1; i < CAPACITY; i += 1) {
        if (this.items[i]!.age / this.items[i]!.life > this.items[oldest]!.age / this.items[oldest]!.life) oldest = i;
      }
      slot = oldest;
    }
    const c = this.items[slot]!;
    const side = p.sideOffset * (1 - 0.55 * mix);
    const down = p.downOffset * (1 - 0.35 * mix);
    const fwdOff = p.forwardOffset - 0.06 * mix;
    c.px = cameraPos.x + forward.x * fwdOff + right.x * side - up.x * down;
    c.py = cameraPos.y + forward.y * fwdOff + right.y * side - up.y * down;
    c.pz = cameraPos.z + forward.z * fwdOff + right.z * side - up.z * down;

    const vSide = p.sideMin + this.rnd() * (p.sideMax - p.sideMin);
    const vUp = p.upMin + this.rnd() * (p.upMax - p.upMin);
    const vFwd = p.forward * (0.75 + this.rnd() * 0.5);
    const wobble = (this.rnd() - 0.5) * 0.24;
    c.vx = right.x * vSide + up.x * vUp + forward.x * vFwd + wobble;
    c.vy = right.y * vSide + up.y * vUp + forward.y * vFwd + wobble * 0.2;
    c.vz = right.z * vSide + up.z * vUp + forward.z * vFwd + wobble;

    // Slumpmässig startorientering och tumlingsaxel.
    c.quat.setFromEuler(this.euler.set(this.rnd() * 6.28, this.rnd() * 6.28, this.rnd() * 6.28));
    const ax = this.rnd() * 2 - 1;
    const ay = this.rnd() * 2 - 1;
    const az = (this.rnd() * 2 - 1) * 0.6 + 0.5;
    const len = Math.hypot(ax, ay, az) || 1;
    c.axisX = ax / len; c.axisY = ay / len; c.axisZ = az / len;
    c.spin = p.spin * (0.65 + this.rnd() * 0.8);
    c.scale = p.scale * (0.92 + this.rnd() * 0.16);
    c.age = 0;
    c.life = p.lifeMin + this.rnd() * (p.lifeMax - p.lifeMin);
    c.bounces = 0;
    c.resting = false;
    c.active = true;
    this.writeMatrix(slot, 1);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(rawDt: number): void {
    const dt = clamp(rawDt, 0, 0.05);
    if (dt <= 0) return;
    let any = false;
    let changed = false;
    let live = 0;
    for (let i = 0; i < CAPACITY; i += 1) {
      const c = this.items[i]!;
      if (!c.active) continue;
      any = true;
      c.age += dt;
      const remain = c.life - c.age;
      if (remain <= 0) {
        c.active = false;
        this.mesh.setMatrixAt(i, this.zero);
        changed = true;
        continue;
      }
      live += 1;
      if (!c.resting) {
        c.vy -= GRAVITY * dt;
        c.px += c.vx * dt;
        c.py += c.vy * dt;
        c.pz += c.vz * dt;
        if (c.py <= GROUND_Y) {
          c.py = GROUND_Y;
          if (c.vy < -0.55 && c.bounces < 3) {
            c.vy = -c.vy * 0.36;
            c.vx *= 0.64;
            c.vz *= 0.64;
            c.spin *= 0.62;
            c.bounces += 1;
          } else {
            c.vy = 0;
            c.vx *= 0.5;
            c.vz *= 0.5;
            c.resting = true;
          }
        }
        // Tumla hylsan; när den vilar rullar den bara lite grand.
        const speed = c.resting ? 0.15 : 1;
        const angle = c.spin * dt * speed;
        if (angle > 1e-5) {
          this.delta.setFromAxisAngle(SPIN_AXIS.set(c.axisX, c.axisY, c.axisZ), angle);
          c.quat.premultiply(this.delta);
        }
      }
      // Krymp bort de sista ~0,3 s så hylsan försvinner mjukt.
      const shrink = remain < 0.3 ? remain / 0.3 : 1;
      this.writeMatrix(i, shrink);
      changed = true;
    }
    this.activeCount = live;
    if (changed || this.hadActive) this.mesh.instanceMatrix.needsUpdate = true;
    this.hadActive = any;
  }

  private writeMatrix(index: number, shrink: number): void {
    const c = this.items[index]!;
    const s = Math.max(0.0001, c.scale * shrink);
    this.dummy.position.set(c.px, c.py, c.pz);
    this.dummy.quaternion.copy(c.quat);
    this.dummy.scale.set(s, s, s);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(index, this.dummy.matrix);
  }

  /** Töm alla hylsor (ny match, meny, paus-återställning). */
  reset(): void {
    for (let i = 0; i < CAPACITY; i += 1) {
      this.items[i]!.active = false;
      this.mesh.setMatrixAt(i, this.zero);
    }
    this.activeCount = 0;
    this.hadActive = false;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.reset();
    this.group.removeFromParent();
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.group.clear();
  }
}
