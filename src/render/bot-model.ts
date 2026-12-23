import * as THREE from 'three';
import { GroupKit } from './bot-kit';

/**
 * Low-poly tactical soldier built procedurally from boxes, short cylinders and
 * one helmet dome. The dark oil-green / graphite kit is painted through vertex
 * colours; the per-bot accent lives in two small materials (accent gear pieces
 * and a glowing visor) that the avatar can flash when the bot is hit.
 *
 * Local space: feet at the origin, facing -Z, right = +X, ~1.9 m with helmet.
 * Rig groups: root -> torso -> { head, aim (arms + rifle) }, plus legL / legR.
 */

export interface BotRig {
  readonly root: THREE.Group;
  readonly torso: THREE.Group;
  readonly head: THREE.Group;
  readonly aim: THREE.Group;
  readonly legL: THREE.Group;
  readonly legR: THREE.Group;
  readonly accentMaterial: THREE.MeshStandardMaterial;
  readonly visorMaterial: THREE.MeshStandardMaterial;
  dispose(): void;
}

/** Builds one complete soldier; the stage owns the shared base material. */
export function buildBotRig(rawAccent: number, baseMaterial: THREE.Material): BotRig {
  const accent = new THREE.Color(Number.isFinite(rawAccent) ? rawAccent : 0xffd166);

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: accent.clone(),
    emissive: accent.clone(),
    emissiveIntensity: 0.42,
    roughness: 0.46,
    metalness: 0.28,
  });
  accentMaterial.name = 'bot-accent';
  const visorMaterial = new THREE.MeshStandardMaterial({
    color: 0x0a0d10,
    emissive: accent.clone(),
    emissiveIntensity: 2.1,
    roughness: 0.2,
    metalness: 0.45,
  });
  visorMaterial.name = 'bot-visor';
  const mats = { base: baseMaterial, accent: accentMaterial, visor: visorMaterial };

  // --- Torso, belt, pouches and backpack ------------------------------------
  const torsoKit = new GroupKit([0, 0.96, 0]);
  torsoKit.box(0.34, 0.2, 0.23, 0, 1.0, 0, 'navy');
  torsoKit.box(0.385, 0.075, 0.265, 0, 1.085, 0, 'rubber');
  torsoKit.box(0.075, 0.062, 0.03, 0, 1.085, -0.142, 'graphite', { bucket: 'accent' });
  torsoKit.box(0.09, 0.12, 0.075, 0.137, 1.07, -0.128, 'olive');
  torsoKit.box(0.09, 0.12, 0.075, -0.137, 1.07, -0.128, 'olive');
  torsoKit.box(0.07, 0.14, 0.15, 0.213, 1.1, 0.01, 'olive');
  torsoKit.box(0.07, 0.14, 0.15, -0.213, 1.1, 0.01, 'olive');
  torsoKit.box(0.36, 0.24, 0.235, 0, 1.185, 0, 'olive');
  torsoKit.box(0.44, 0.36, 0.27, 0, 1.36, 0, 'olive');
  torsoKit.box(0.34, 0.28, 0.065, 0, 1.35, -0.15, 'graphite');
  torsoKit.box(0.075, 0.26, 0.024, 0, 1.35, -0.193, 'graphite', { bucket: 'accent' });
  torsoKit.box(0.17, 0.06, 0.04, 0, 1.238, -0.174, 'olive');
  torsoKit.box(0.5, 0.13, 0.28, 0, 1.49, 0, 'graphite');
  torsoKit.box(0.17, 0.15, 0.26, 0.285, 1.495, 0, 'graphite', { bucket: 'accent', rot: [0, 0, -0.22] });
  torsoKit.box(0.17, 0.15, 0.26, -0.285, 1.495, 0, 'graphite', { bucket: 'accent', rot: [0, 0, 0.22] });
  torsoKit.box(0.12, 0.05, 0.22, 0.305, 1.57, 0, 'graphite', { rot: [0, 0, -0.22] });
  torsoKit.box(0.12, 0.05, 0.22, -0.305, 1.57, 0, 'graphite', { rot: [0, 0, 0.22] });
  torsoKit.box(0.3, 0.38, 0.17, 0, 1.32, 0.205, 'pack');
  torsoKit.box(0.27, 0.085, 0.185, 0, 1.535, 0.21, 'graphite');
  torsoKit.box(0.08, 0.17, 0.12, 0.19, 1.27, 0.2, 'olive');
  torsoKit.box(0.08, 0.17, 0.12, -0.19, 1.27, 0.2, 'olive');
  torsoKit.box(0.16, 0.1, 0.022, 0.02, 1.4, 0.3, 'graphite', { bucket: 'accent' });
  torsoKit.box(0.07, 0.14, 0.06, -0.11, 1.56, 0.22, 'rubber');
  torsoKit.cylinder(0.008, 0.011, 0.36, -0.125, 1.78, 0.24, 'rubber');
  torsoKit.box(0.22, 0.085, 0.2, 0, 1.565, 0.01, 'graphite');

  // --- Head: balaclava, goggles, helmet with accent stripe ------------------
  const headKit = new GroupKit([0, 1.54, 0]);
  headKit.box(0.11, 0.12, 0.11, 0, 1.57, 0, 'navy');
  headKit.box(0.2, 0.22, 0.21, 0, 1.68, 0.005, 'rubber');
  headKit.box(0.17, 0.1, 0.08, 0, 1.615, -0.105, 'graphite');
  headKit.box(0.235, 0.1, 0.065, 0, 1.7, -0.128, 'graphite');
  headKit.box(0.19, 0.062, 0.035, 0, 1.702, -0.16, 'rubber', { bucket: 'visor' });
  headKit.sphere(0.14, 0, 1.77, 0.005, 'graphite', { scale: [1.06, 0.94, 1.14] });
  headKit.box(0.28, 0.035, 0.13, 0, 1.762, -0.115, 'graphite', { rot: [0.12, 0, 0] });
  headKit.box(0.085, 0.03, 0.3, 0, 1.895, 0.005, 'graphite', { bucket: 'accent' });
  headKit.box(0.22, 0.04, 0.03, 0, 1.785, 0.152, 'graphite', { bucket: 'accent' });
  headKit.box(0.05, 0.085, 0.09, 0.132, 1.7, 0, 'graphite');
  headKit.box(0.05, 0.085, 0.09, -0.132, 1.7, 0, 'graphite');
  headKit.box(0.014, 0.014, 0.15, -0.085, 1.64, -0.12, 'rubber');

  // --- Legs: one rigid group per leg, pivoting at the hip -------------------
  const buildLeg = (sign: 1 | -1): GroupKit => {
    const x = 0.105 * sign;
    const kit = new GroupKit([x, 0.96, 0]);
    kit.box(0.16, 0.42, 0.19, x, 0.765, 0, 'olive');
    kit.box(0.172, 0.055, 0.205, x, 0.69, 0, 'rubber');
    kit.box(0.15, 0.13, 0.105, x, 0.55, -0.075, 'graphite');
    kit.box(0.13, 0.4, 0.15, x, 0.335, 0.005, 'navy');
    kit.box(0.05, 0.17, 0.022, x, 0.35, -0.082, 'graphite', { bucket: 'accent' });
    kit.box(0.14, 0.13, 0.28, x, 0.075, -0.035, 'rubber');
    kit.box(0.13, 0.085, 0.085, x, 0.06, -0.195, 'graphite');
    kit.box(0.15, 0.035, 0.3, x, 0.02, -0.04, 'rubber');
    if (sign === 1) kit.box(0.085, 0.125, 0.145, x + 0.1, 0.84, 0.01, 'rubber');
    return kit;
  };
  const legLKit = buildLeg(-1);
  const legRKit = buildLeg(1);

  // --- Arms + rifle: one aim rig that pitches around the shoulders ----------
  const aimKit = new GroupKit([0, 1.45, 0]);
  const rx = 0.105;
  aimKit.box(0.062, 0.085, 0.34, rx, 1.3, -0.42, 'steel');
  aimKit.box(0.07, 0.03, 0.3, rx, 1.355, -0.43, 'graphite');
  aimKit.box(0.06, 0.072, 0.25, rx, 1.3, -0.62, 'olive');
  aimKit.box(0.03, 0.03, 0.25, rx, 1.305, -0.72, 'graphite');
  aimKit.box(0.05, 0.05, 0.075, rx, 1.305, -0.845, 'graphite');
  aimKit.box(0.05, 0.085, 0.19, rx, 1.285, -0.155, 'rubber');
  aimKit.box(0.07, 0.105, 0.035, rx, 1.285, -0.055, 'rubber');
  aimKit.box(0.045, 0.11, 0.06, rx, 1.212, -0.3, 'rubber', { rot: [0.28, 0, 0] });
  aimKit.box(0.045, 0.16, 0.075, rx, 1.205, -0.395, 'graphite', { rot: [0.22, 0, 0] });
  aimKit.box(0.072, 0.078, 0.03, rx, 1.3, -0.565, 'graphite', { bucket: 'accent' });
  aimKit.box(0.035, 0.048, 0.09, rx, 1.372, -0.46, 'graphite');
  aimKit.box(0.024, 0.024, 0.024, rx, 1.392, -0.478, 'rubber', { bucket: 'visor' });

  // Right arm: shoulder -> elbow -> grip.
  aimKit.limb([0.27, 1.48, 0.02], [0.335, 1.295, -0.12], 0.115, 0.125, 'olive');
  aimKit.box(0.115, 0.095, 0.11, 0.332, 1.295, -0.125, 'graphite');
  aimKit.limb([0.335, 1.295, -0.12], [0.13, 1.235, -0.275], 0.105, 0.115, 'olive');
  aimKit.box(0.088, 0.1, 0.12, 0.122, 1.23, -0.282, 'rubber', { rot: [0.35, 0, 0] });
  // Left arm: shoulder -> elbow -> handguard.
  aimKit.limb([-0.27, 1.48, 0.02], [-0.2, 1.28, -0.27], 0.115, 0.125, 'olive');
  aimKit.box(0.115, 0.095, 0.11, -0.195, 1.28, -0.275, 'graphite');
  aimKit.limb([-0.2, 1.28, -0.27], [0.045, 1.3, -0.59], 0.105, 0.115, 'olive');
  aimKit.box(0.085, 0.09, 0.12, 0.055, 1.3, -0.598, 'rubber', { rot: [0, 0, -0.35] });

  const torsoBuilt = torsoKit.build('torso', mats);
  const headBuilt = headKit.build('head', mats);
  const aimBuilt = aimKit.build('aim', mats);
  const legLBuilt = legLKit.build('leg-l', mats);
  const legRBuilt = legRKit.build('leg-r', mats);

  const root = new THREE.Group();
  root.name = 'bot-rig';
  root.rotation.order = 'YXZ';

  const torso = torsoBuilt.group;
  torso.position.set(0, 0.96, 0);
  const head = headBuilt.group;
  head.position.set(0, 1.54 - 0.96, 0);
  const aim = aimBuilt.group;
  aim.position.set(0, 1.45 - 0.96, 0);
  const legL = legLBuilt.group;
  legL.position.set(-0.105, 0.96, 0);
  const legR = legRBuilt.group;
  legR.position.set(0.105, 0.96, 0);

  torso.add(head, aim);
  root.add(torso, legL, legR);

  const geometries: THREE.BufferGeometry[] = [
    ...torsoBuilt.geometries,
    ...headBuilt.geometries,
    ...aimBuilt.geometries,
    ...legLBuilt.geometries,
    ...legRBuilt.geometries,
  ];

  // Wider stance so the silhouette reads as a planted soldier, not a plank.
  legL.rotation.z = 0.035;
  legR.rotation.z = -0.035;

  return {
    root,
    torso,
    head,
    aim,
    legL,
    legR,
    accentMaterial,
    visorMaterial,
    dispose(): void {
      root.removeFromParent();
      root.clear();
      for (const geo of geometries) geo.dispose();
      geometries.length = 0;
      accentMaterial.dispose();
      visorMaterial.dispose();
    },
  };
}
