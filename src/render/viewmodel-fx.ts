import * as THREE from 'three';
import type { MuzzleFlashHandle, VMKit } from './viewmodel-kit';
import type { V3 } from './viewmodel-materials';

/**
 * Additive muzzle flash for the first-person weapons: a hot core cone, a
 * wider flare cone, crossed glow sprites (one canvas burst texture) and a
 * short-lived PointLight. The flash level comes from the renderer's 0..1
 * `muzzleFlash`; the renderer already keeps it short, so this file only adds
 * a little flicker and fade so the light never pops.
 *
 * Materials are shared from the palette (only one weapon is visible at a
 * time, so the active flash handle is the only one writing opacities).
 */
export function addMuzzleFlash(kit: VMKit, parent: THREE.Object3D, at: V3, scale: number): MuzzleFlashHandle {
  const m = kit.mat;
  const group = new THREE.Group();
  group.name = 'vm-muzzle-flash';
  group.position.set(at[0], at[1], at[2]);
  group.visible = false;
  parent.add(group);

  const add = <T extends THREE.BufferGeometry>(geo: T, mat: THREE.Material, z: number, rot: V3): void => {
    kit.geoms.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0, z);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.frustumCulled = false;
    group.add(mesh);
  };

  // Flame cones: apex forward (-Z), base at the muzzle. ConeGeometry points
  // its apex toward +Y, so rotate X by -90 degrees.
  add(new THREE.ConeGeometry(0.030 * scale, 0.150 * scale, 8, 1, true), m.flashCone, -0.052 * scale, [-Math.PI / 2, 0, 0]);
  add(new THREE.ConeGeometry(0.055 * scale, 0.060 * scale, 10, 1, true), m.flashCore, -0.022 * scale, [-Math.PI / 2, 0, 0]);

  // Crossed glow sprites facing the camera: three in the XY plane plus one
  // edge-on plane to give the burst some volume in the centre.
  const size = 0.265 * scale;
  for (let i = 0; i < 3; i++) {
    add(new THREE.PlaneGeometry(size, size), m.flashGlow, -0.070 * scale, [0, 0, (i * Math.PI) / 3]);
  }
  add(new THREE.PlaneGeometry(size * 0.9, size * 0.9), m.flashGlow, -0.070 * scale, [0, Math.PI / 2, 0]);

  // The light lives on the weapon rig (not inside the flash group) so it stays
  // in the visible light list at intensity 0 while idle. Toggling a light on
  // every shot would change the light count and recompile every material's
  // shader variant on the first shot; this keeps the light count constant.
  const light = new THREE.PointLight(0xffb060, 0, 1.7, 2);
  light.position.set(at[0], at[1] + 0.01, at[2] - 0.09 * scale);
  light.name = 'vm-muzzle-light';
  parent.add(light);

  return {
    set(level: number, time: number): void {
      const f = Math.max(0, Math.min(1.15, level));
      const on = f > 0.015;
      group.visible = on;
      if (!on) {
        light.intensity = 0;
        return;
      }
      const s = (0.78 + 0.36 * Math.min(1, f)) * (0.86 + 0.14 * Math.sin(time * 173.0 + 1.3) * Math.sin(time * 97.7));
      group.scale.setScalar(s);
      group.rotation.z = Math.sin(time * 143.0) * 0.65;
      m.flashCore.opacity = Math.min(1, 0.5 + f * 0.8);
      m.flashCone.opacity = Math.min(1, 0.34 + f * 0.62);
      m.flashGlow.opacity = Math.min(1, 0.42 + f * 0.7);
      light.intensity = f * 1.5 * scale;
    },
  };
}
