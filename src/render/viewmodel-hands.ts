import * as THREE from 'three';
import type { ArmRig, VMKit } from './viewmodel-kit';
import type { V3 } from './viewmodel-materials';

/**
 * GRÅBOX — handske- och ärmrigg för förstapersonsvapnen.
 *
 * Varje arm är två syskon i vapnets lokala rum:
 *  - `hand`: handsken (handflata, ledade fingrar, tumme, knogskydd) med sitt
 *    origo i grepp-/handskyddsankaret;
 *  - `sleeve`: en mjuk, avsmalnande ripstop-ärm byggd längs +Y och sträckt från
 *    handleden till en fast armbåge. Att ärmen är fristående låter viewmodelen
 *    flytta vänsterhanden till magasinet och manteln medan ärmen fortsätter
 *    naturligt ut ur bild.
 *
 * Alla fingrar, tummar och knogar är rundade kapslar (`softRod`) med sfäriska
 * leder — inga platta cylinderändar. Handflatorna är mjukt rundade lådor
 * (seg 2) med skyddande handskpads, sömmar och orange detalj som matchar
 * vapnens accentfärg. Ärmen har rullad krage, mjukt veckade ringar, resårband
 * med spänne och förstärkt armbåge.
 *
 * Handgeometrin är byggd kring greppankaret: höger hand omsluter pistolgreppet
 * med pekfingret på avtryckaren, vänster hand håller under handskyddet med
 * fingrarna tätt runt dess vänstra sida och tummen på höger sida.
 */

export interface HandSpot {
  /** Weapon-local placement of the hand's grip origin. */
  at: V3;
  /** Weapon-local Euler rotation of the hand. */
  rot: V3;
  /** Weapon-local point where the forearm leaves the frame. */
  elbow: V3;
}

const UP = new THREE.Vector3(0, 1, 0);
const RIGHT_WRIST: V3 = [0.050, -0.034, 0.052];
const LEFT_WRIST: V3 = [-0.018, -0.020, 0.054];

function localPoint(at: V3, rot: V3, p: V3): [number, number, number] {
  const v = new THREE.Vector3(p[0], p[1], p[2]).applyEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
  return [at[0] + v.x, at[1] + v.y, at[2] + v.z];
}

/**
 * Tapered sleeve in unit-length space (+Y = wrist → elbow). The viewmodel
 * scales Y to the current wrist-to-elbow distance; radii stay in metres.
 * Flat ends are hidden: the cuff starts behind the wrist sphere (inside the
 * glove) and the fabric ends beyond the elbow, out of frame. Rolled cuff,
 * folds and the elastic band are torus rings so they stay soft and rounded.
 */
function buildSleeve(kit: VMKit, parent: THREE.Object3D, rWrist: number, rElbow: number, side: 'left' | 'right'): THREE.Group {
  const m = kit.mat;
  const g = new THREE.Group();
  g.name = `vm-sleeve-${side}`;
  parent.add(g);

  // Rolled cuff: a soft, slightly flared glove cuff that starts inside the
  // wrist sphere (no exposed pipe mouth) and hands over to the fabric.
  kit.rod(g, m.sleeveDark, [0, -0.024, 0], [0, 0.074, 0], rWrist + 0.006, rWrist + 0.009, { seg: 16, name: 'sleeve-cuff' });
  kit.torus(g, m.sleeveDark, rWrist + 0.0105, 0.0070, [0, 0.022, 0], { rot: [Math.PI / 2, 0, 0], seg: 7, tubular: 22, name: 'sleeve-cuff-roll' });
  kit.torus(g, m.rubber, rWrist + 0.0092, 0.0026, [0, 0.064, 0], { rot: [Math.PI / 2, 0, 0], seg: 5, tubular: 20, name: 'sleeve-seam' });

  // Main ripstop fabric, gently tapered from the cuff to the elbow.
  kit.rod(g, m.sleeve, [0, 0.070, 0], [0, 1.0, 0], rWrist + 0.009, rElbow, { seg: 18, name: 'sleeve-fabric' });

  // Soft cloth folds: slim torus rings that break up the tube silhouette.
  for (const t of [0.25, 0.50, 0.76]) {
    const r = THREE.MathUtils.lerp(rWrist + 0.009, rElbow, t) + 0.0015;
    kit.torus(g, m.sleeve, r, 0.0068, [0, t, 0], { rot: [Math.PI / 2, 0, 0], seg: 6, tubular: 22 });
  }

  // Elastic utility band with a small rounded buckle and orange pull tab.
  const bandT = 0.335;
  const bandR = THREE.MathUtils.lerp(rWrist + 0.009, rElbow, bandT) + 0.0020;
  kit.torus(g, m.sleeveDark, bandR, 0.0088, [0, bandT, 0], { rot: [Math.PI / 2, 0, 0], seg: 7, tubular: 24, name: 'sleeve-band' });
  kit.rbox(g, m.polymer, [0.013, 0.030, 0.011], [bandR * 0.92, bandT, 0.0], { r: 0.0035, seg: 1 });
  kit.rbox(g, m.accent, [0.006, 0.017, 0.006], [bandR * 0.96, bandT, 0.013], { r: 0.002, seg: 1 });

  // Dark elbow reinforcement, continuing past the frame.
  kit.rod(g, m.sleeveDark, [0, 0.90, 0], [0, 1.06, 0], rElbow + 0.001, rElbow + 0.004, { seg: 14, name: 'sleeve-elbow' });
  return g;
}

/** Place the sleeve from the hand's current wrist to its fixed elbow. */
export function poseSleeve(arm: ArmRig): void {
  const wrist = new THREE.Vector3(arm.wristLocal[0], arm.wristLocal[1], arm.wristLocal[2])
    .applyEuler(arm.hand.rotation)
    .add(arm.hand.position);
  const elbow = new THREE.Vector3(arm.elbow[0], arm.elbow[1], arm.elbow[2]);
  const dir = elbow.sub(wrist);
  const len = Math.max(0.18, dir.length());
  dir.normalize();
  arm.sleeve.position.copy(wrist);
  arm.sleeve.quaternion.setFromUnitVectors(UP, dir);
  arm.sleeve.scale.set(1, len, 1);
}

/** Rundad finger/tumme: mjuka kapselsegment + sfäriska leder och fingertopp. */
function fingerChain(kit: VMKit, parent: THREE.Object3D, points: V3[], radii: number[]): void {
  const m = kit.mat;
  for (let i = 0; i < points.length - 1; i++) {
    kit.softRod(parent, m.glove, points[i], points[i + 1], radii[i] ?? 0.01, radii[i + 1] ?? 0.01, { seg: 10 });
  }
  for (let i = 1; i < points.length; i++) {
    const p = points[i] ?? [0, 0, 0];
    const r = radii[i] ?? 0.01;
    kit.sphere(parent, m.glove, r * (i === points.length - 1 ? 0.98 : 0.94), p, { seg: 10 });
  }
}

function finishArm(kit: VMKit, parent: THREE.Object3D, hand: THREE.Group, wrist: V3, elbow: V3, rot: V3, rWrist: number, rElbow: number, at: V3, side: 'left' | 'right'): ArmRig {
  // Rundad handled som går in i handsken (ersätter den gamla platta muffen).
  kit.sphere(hand, kit.mat.glove, rWrist, wrist, { seg: 14, scale: [0.92, 1.06, 1.0], name: 'glove-wrist' });
  kit.rbox(hand, kit.mat.sleeveDark, [0.016, 0.020, 0.030], [wrist[0] - 0.004, wrist[1] - 0.006, wrist[2] + 0.006], { r: 0.006, seg: 1, rot: [0, 0.2, 0] });
  const sleeve = buildSleeve(kit, parent, rWrist, rElbow, side);
  const arm: ArmRig = { hand, sleeve, wristLocal: wrist, elbow, restPos: at, restRot: rot };
  poseSleeve(arm);
  return arm;
}

export function addRightHand(kit: VMKit, parent: THREE.Object3D, spot: HandSpot): ArmRig {
  const m = kit.mat;
  const g = new THREE.Group();
  g.name = 'vm-hand-right';
  g.position.set(spot.at[0], spot.at[1], spot.at[2]);
  g.rotation.set(spot.rot[0], spot.rot[1], spot.rot[2]);
  parent.add(g);

  // Mjukt rundad handflata mot greppets högra sida + skyddsplatta på handryggen.
  kit.rbox(g, m.glove, [0.036, 0.092, 0.080], [0.038, 0.000, 0.008], { r: 0.015, seg: 2, rot: [0.02, -0.06, 0.02], name: 'palm-right' });
  kit.rbox(g, m.glovePad, [0.011, 0.058, 0.062], [0.0570, 0.004, 0.008], { r: 0.005, seg: 1, rot: [0.02, -0.06, 0.02] });
  kit.rbox(g, m.accent, [0.0035, 0.010, 0.030], [0.0630, 0.015, 0.008], { r: 0.0016, seg: 1, rot: [0.02, -0.06, 0.02] });
  // Knogskydd med två mörka sömmar.
  kit.rbox(g, m.glovePad, [0.013, 0.028, 0.064], [0.0555, 0.036, -0.008], { r: 0.006, seg: 1, rot: [0.05, -0.08, 0.05] });
  for (const z of [-0.028, -0.002]) kit.rbox(g, m.rubber, [0.003, 0.020, 0.0045], [0.0630, 0.037, z], { r: 0.0012, seg: 1, rot: [0.05, -0.08, 0.05] });

  // Tre fingrar som omsluter pistolgreppets framsida (mjuka bågar, rundade leder).
  const rows: Array<[number, number]> = [[-0.031, 0.0094], [-0.007, 0.0102], [0.018, 0.0108]];
  for (const [y, r] of rows) {
    fingerChain(kit, g, [
      [0.046, y + 0.002, -0.004],
      [0.0355, y + 0.001, -0.032],
      [0.012, y, -0.040],
      [-0.014, y, -0.034],
      [-0.0265, y + 0.001, -0.021],
    ], [r * 0.98, r, r * 0.95, r * 0.88, r * 0.76]);
    // Liten knogskudde över fingerroten.
    kit.rbox(g, m.glovePad, [0.016, 0.013, 0.015], [0.0455, y + 0.004, -0.009], { r: 0.005, seg: 1, rot: [0.08, 0, 0] });
  }

  // Pekfinger: från pekfingerknogen mjukt nedåt/framåt till avtryckaren.
  fingerChain(kit, g, [
    [0.045, 0.040, 0.004],
    [0.037, 0.034, -0.029],
    [0.023, 0.021, -0.058],
    [0.009, 0.005, -0.079],
    [0.003, -0.007, -0.087],
  ], [0.0104, 0.0099, 0.0093, 0.0087, 0.0080]);
  kit.rbox(g, m.glovePad, [0.017, 0.013, 0.020], [0.047, 0.045, 0.000], { r: 0.005, seg: 1, rot: [0.05, 0, 0] });

  // Tumme: från tumroten bakom greppet, runt den vänstra sidan.
  kit.sphere(g, m.glove, 0.0170, [-0.002, 0.040, 0.040], { seg: 12, scale: [1.05, 1.0, 1.12], name: 'thenar-right' });
  fingerChain(kit, g, [
    [0.000, 0.046, 0.040],
    [-0.023, 0.041, 0.029],
    [-0.0315, 0.025, 0.007],
    [-0.0325, 0.008, -0.012],
    [-0.029, -0.001, -0.020],
  ], [0.0140, 0.0126, 0.0116, 0.0106, 0.0096]);

  return finishArm(kit, parent, g, RIGHT_WRIST, spot.elbow, spot.rot, 0.035, 0.052, spot.at, 'right');
}

export function addLeftHand(kit: VMKit, parent: THREE.Object3D, spot: HandSpot): ArmRig {
  const m = kit.mat;
  const g = new THREE.Group();
  g.name = 'vm-hand-left';
  g.position.set(spot.at[0], spot.at[1], spot.at[2]);
  g.rotation.set(spot.rot[0], spot.rot[1], spot.rot[2]);
  parent.add(g);

  // Handflata under handskyddet; tät kontakt med stockens undersida.
  kit.rbox(g, m.glove, [0.062, 0.036, 0.090], [0.0, -0.001, 0.0], { r: 0.015, seg: 2, name: 'palm-left' });
  kit.rbox(g, m.glovePad, [0.052, 0.012, 0.064], [0.0, -0.021, -0.004], { r: 0.005, seg: 1 });
  kit.rbox(g, m.accent, [0.030, 0.004, 0.008], [0.0, -0.0272, 0.028], { r: 0.0015, seg: 1 });
  // Handlovsrem och en mjuk knogskudde längs handflatans vänsterkant.
  kit.rbox(g, m.sleeveDark, [0.050, 0.016, 0.024], [0.0, -0.006, 0.048], { r: 0.007, seg: 1 });
  kit.rbox(g, m.glovePad, [0.012, 0.024, 0.078], [-0.0275, 0.004, 0.0], { r: 0.005, seg: 1 });

  // Fyra fingrar som omsluter handskyddets vänstra sida, tätt mot stocken.
  const zs = [-0.031, -0.010, 0.011, 0.032];
  const fr = [0.0093, 0.0101, 0.0106, 0.0097];
  zs.forEach((z, i) => {
    const r = fr[i] ?? 0.0100;
    fingerChain(kit, g, [
      [-0.020, -0.010, z],
      [-0.0370, 0.004, z - 0.002],
      [-0.0380, 0.024, z - 0.003],
      [-0.0345, 0.042, z - 0.004],
    ], [r, r, r * 0.94, r * 0.80]);
    kit.rbox(g, m.glovePad, [0.010, 0.016, 0.014], [-0.0418, 0.031, z - 0.003], { r: 0.004, seg: 1, rot: [0, 0, 0.10] });
  });

  // Tumme runt handskyddets högra sida, pekande framåt.
  kit.sphere(g, m.glove, 0.0165, [0.026, 0.000, 0.037], { seg: 12, scale: [1.05, 1.0, 1.1], name: 'thenar-left' });
  fingerChain(kit, g, [
    [0.032, 0.002, 0.036],
    [0.040, 0.015, 0.020],
    [0.0400, 0.031, 0.002],
    [0.0365, 0.042, -0.011],
  ], [0.0128, 0.0120, 0.0110, 0.0098]);

  return finishArm(kit, parent, g, LEFT_WRIST, spot.elbow, spot.rot, 0.034, 0.050, spot.at, 'left');
}

/** Convenience for standalone previews/tests: wrist position at the hand's rest pose. */
export function restWrist(spot: HandSpot, side: 'left' | 'right'): [number, number, number] {
  return localPoint(spot.at, spot.rot, side === 'right' ? RIGHT_WRIST : LEFT_WRIST);
}
