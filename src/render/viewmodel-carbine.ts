import * as THREE from 'three';
import type { VMKit, WeaponRig } from './viewmodel-kit';
import { addMuzzleFlash } from './viewmodel-fx';
import { addLeftHand, addRightHand } from './viewmodel-hands';
import { attachSight } from './viewmodel-sights';
import type { V3 } from './viewmodel-materials';

/**
 * VK-72 Karbin — all-round automatic carbine (AR/AK hybrid).
 *
 * Olive free-float handguard with dark vents, curved 30-round magazine,
 * skeletonised adjustable stock, gloved hands and fabric sleeves. The rear
 * ghost ring and the hooded front post with its glowing orange tip are the
 * Blender-authored GLBs in `viewmodel-sights.ts` (mounted on the sight line;
 * the procedure only paints them in, and keeps a tiny fallback for a missing
 * file). Local origin: receiver centre / bore axis. Overall length ~1.06 m.
 */
export function buildCarbine(kit: VMKit): WeaponRig {
  const m = kit.mat;
  const group = new THREE.Group();
  group.name = 'vm-carbine';
  const body = new THREE.Group();
  body.name = 'vm-carbine-body';
  group.add(body);

  // ---- Receiver, dust cover, controls ---------------------------------------
  kit.rbox(body, m.steel, [0.064, 0.072, 0.235], [0, -0.008, -0.025], { r: 0.010, seg: 2, name: 'receiver' });
  kit.rbox(body, m.steel, [0.058, 0.030, 0.200], [0, 0.040, -0.035], { r: 0.012, seg: 1, name: 'dust-cover' });
  for (let i = 0; i < 4; i++) kit.box(body, m.steelMid, [0.060, 0.006, 0.010], [0, 0.0565, -0.110 + i * 0.034]);
  kit.box(body, m.steelMid, [0.066, 0.004, 0.214], [0, 0.029, -0.026]); // worn seam between receiver and cover
  // Ejection port, bolt carrier, charging handle (shooter's right). The
  // carrier/handle live in their own group so the viewmodel can cycle them.
  kit.box(body, m.bore, [0.004, 0.021, 0.064], [0.0325, 0.011, -0.046]);
  const bolt = new THREE.Group();
  bolt.name = 'vm-carbine-bolt';
  body.add(bolt);
  kit.box(bolt, m.steelBright, [0.007, 0.012, 0.040], [0.0345, 0.012, -0.032], { name: 'bolt-carrier' });
  kit.rod(bolt, m.steelBright, [0.031, 0.036, 0.002], [0.058, 0.036, 0.002], 0.0055, 0.0055, { name: 'charging-handle' });
  kit.cyl(bolt, m.steelDark, 0.0095, 0.0095, 0.030, [0.055, 0.036, 0.002], { axis: 'x', seg: 10, name: 'charging-knob' });
  kit.box(bolt, m.accent, [0.003, 0.009, 0.014], [0.0358, 0.012, -0.014]);
  // Selector, index dot, receiver rivets.
  kit.cyl(body, m.steelMid, 0.0085, 0.0085, 0.010, [0.033, -0.040, 0.036], { axis: 'x', seg: 12 });
  kit.box(body, m.steelMid, [0.006, 0.009, 0.030], [0.0375, -0.040, 0.049]);
  kit.box(body, m.accentGlow, [0.004, 0.004, 0.004], [0.0405, -0.040, 0.064]);
  for (const z of [0.040, -0.010, -0.070]) {
    for (const x of [-0.0325, 0.0325]) kit.cyl(body, m.steelMid, 0.0042, 0.0042, 0.004, [x, -0.030, z], { axis: 'x', seg: 8 });
  }

  // ---- Handguard: olive shell, vent slots, top rail, orange band -------------
  kit.cyl(body, m.steelMid, 0.031, 0.031, 0.030, [0, 0.004, -0.152], { axis: 'z', seg: 12 });
  kit.rbox(body, m.olive, [0.066, 0.072, 0.280], [0, 0.004, -0.295], { r: 0.015, seg: 2, name: 'handguard' });
  for (const s of [-1, 1]) {
    for (const z of [-0.200, -0.255, -0.310, -0.365]) {
      kit.box(body, m.steelDark, [0.004, 0.017, 0.040], [s * 0.0325, 0.002, z]);
    }
    kit.box(body, m.steelMid, [0.003, 0.003, 0.240], [s * 0.0335, 0.033, -0.300]);
  }
  kit.rail(body, m.steelDark, [0, 0.044, -0.295], 0.255);
  kit.rbox(body, m.accent, [0.0695, 0.0755, 0.013], [0, 0.004, -0.421], { r: 0.006, seg: 1, name: 'accent-band' });
  kit.box(body, m.steelMid, [0.068, 0.004, 0.008], [0, 0.040, -0.404]);

  // ---- Barrel, gas block and slotted muzzle brake -----------------------------
  kit.box(body, m.steelDark, [0.030, 0.034, 0.032], [0, 0.018, -0.458]);
  kit.cyl(body, m.steelMid, 0.0125, 0.0125, 0.150, [0, 0.006, -0.510], { axis: 'z', seg: 12, name: 'barrel' });
  kit.cyl(body, m.steelDark, 0.020, 0.021, 0.026, [0, 0.006, -0.588], { axis: 'z', seg: 12 });
  kit.cyl(body, m.steelDark, 0.0225, 0.0225, 0.066, [0, 0.006, -0.633], { axis: 'z', seg: 12, name: 'muzzle-brake' });
  kit.cyl(body, m.accent, 0.0232, 0.0232, 0.009, [0, 0.006, -0.606], { axis: 'z', seg: 12 });
  kit.cyl(body, m.steelMid, 0.019, 0.019, 0.012, [0, 0.006, -0.669], { axis: 'z', seg: 12 });
  kit.cyl(body, m.bore, 0.0108, 0.0108, 0.003, [0, 0.006, -0.6755], { axis: 'z', seg: 12 });
  for (const s of [-1, 1]) {
    for (const z of [-0.622, -0.640, -0.655]) kit.box(body, m.bore, [0.006, 0.010, 0.009], [s * 0.0205, 0.006, z]);
  }
  for (const z of [-0.625, -0.646]) kit.box(body, m.bore, [0.010, 0.006, 0.009], [0, 0.027, z]);

  // ---- Lower receiver, magwell, trigger group ---------------------------------
  kit.rbox(body, m.steelDark, [0.058, 0.038, 0.160], [0, -0.052, -0.015], { r: 0.008, seg: 1 });
  kit.rbox(body, m.steel, [0.060, 0.054, 0.086], [0, -0.062, -0.062], { r: 0.008, seg: 1, name: 'magwell' });
  kit.box(body, m.steelMid, [0.010, 0.032, 0.016], [0.032, -0.074, -0.024], { rot: [0, 0, -0.12] });
  kit.box(body, m.accent, [0.004, 0.008, 0.008], [0.0385, -0.074, -0.024]);
  kit.box(body, m.steelDark, [0.010, 0.038, 0.008], [0, -0.086, -0.012]);
  kit.box(body, m.steelDark, [0.014, 0.006, 0.078], [0, -0.107, 0.024]);
  kit.box(body, m.steelDark, [0.010, 0.030, 0.008], [0, -0.092, 0.060]);
  kit.box(body, m.steelBright, [0.007, 0.030, 0.007], [0, -0.086, 0.012], { rot: [0.28, 0, 0], name: 'trigger' });

  // ---- Pistol grip ------------------------------------------------------------
  kit.rbox(body, m.grip, [0.042, 0.126, 0.058], [0, -0.112, 0.100], { r: 0.014, seg: 2, rot: [-0.30, 0, 0], name: 'pistol-grip' });
  kit.box(body, m.glovePad, [0.016, 0.098, 0.018], [0, -0.104, 0.126], { rot: [-0.30, 0, 0] });
  kit.box(body, m.accent, [0.022, 0.008, 0.012], [0, -0.168, 0.117], { rot: [-0.30, 0, 0] });

  // ---- Collapsible stock on a buffer tube (low comb so ADS stays uncluttered) --
  kit.cyl(body, m.steelDark, 0.0145, 0.0145, 0.200, [0, 0.022, 0.190], { axis: 'z', seg: 12 });
  kit.rbox(body, m.polymer, [0.050, 0.074, 0.190], [0, -0.028, 0.278], { r: 0.016, seg: 2, name: 'stock' });
  kit.rbox(body, m.olive, [0.052, 0.024, 0.150], [0, 0.022, 0.255], { r: 0.010, seg: 1, name: 'cheek-rest' });
  for (const s of [-1, 1]) kit.box(body, m.bore, [0.004, 0.028, 0.085], [s * 0.0255, -0.036, 0.262]);
  kit.box(body, m.accent, [0.030, 0.004, 0.042], [0, 0.0345, 0.300]);
  kit.rbox(body, m.rubber, [0.048, 0.118, 0.026], [0, -0.028, 0.380], { r: 0.009, seg: 1, name: 'butt-pad' });
  for (const y of [-0.068, -0.032, 0.004]) kit.box(body, m.bore, [0.044, 0.005, 0.006], [0, y, 0.394]);
  kit.box(body, m.accent, [0.053, 0.018, 0.010], [0, -0.010, 0.360], { name: 'stock-band' });
  kit.box(body, m.steelDark, [0.022, 0.014, 0.058], [0, -0.070, 0.222]);
  kit.box(body, m.accent, [0.016, 0.006, 0.014], [0, -0.077, 0.246]);
  kit.torus(body, m.steelMid, 0.012, 0.0032, [0.026, -0.074, 0.342], { rot: [0, Math.PI / 2, 0], seg: 5, tubular: 10 });
  kit.box(body, m.steelMid, [0.050, 0.060, 0.014], [0, -0.004, 0.098]);

  // ---- Magazine group (origin at the magwell lip; animated on reload) ---------
  const mag = new THREE.Group();
  mag.name = 'vm-carbine-mag';
  mag.position.set(0, -0.086, -0.060);
  body.add(mag);
  kit.rbox(mag, m.steelDark, [0.038, 0.076, 0.060], [0, -0.036, 0.001], { r: 0.007, seg: 1, rot: [0.10, 0, 0], name: 'mag-upper' });
  kit.rbox(mag, m.steelDark, [0.037, 0.070, 0.057], [0, -0.100, -0.014], { r: 0.007, seg: 1, rot: [0.27, 0, 0], name: 'mag-mid' });
  kit.rbox(mag, m.steelDark, [0.036, 0.062, 0.054], [0, -0.157, -0.037], { r: 0.007, seg: 1, rot: [0.43, 0, 0], name: 'mag-lower' });
  kit.box(mag, m.accent, [0.040, 0.014, 0.058], [0, -0.191, -0.054], { rot: [0.43, 0, 0], name: 'mag-base' });
  for (const s of [-1, 1]) kit.box(mag, m.steelMid, [0.004, 0.056, 0.009], [s * 0.0195, -0.100, -0.013], { rot: [0.27, 0, 0] });
  kit.box(mag, m.brass, [0.026, 0.012, 0.040], [0, 0.002, 0.002]); // top cartridge hint inside the well

  // ---- Articulated arms and sleeves --------------------------------------------
  const rightArm = addRightHand(kit, group, { at: [0.0, -0.100, 0.102], rot: [-0.30, 0.02, 0.0], elbow: [0.18, -0.45, 0.20] });
  const leftArm = addLeftHand(kit, group, { at: [-0.001, -0.040, -0.302], rot: [-0.05, 0.01, 0.06], elbow: [-0.20, -0.46, 0.02] });

  // ---- Sights: Blender-GLB:er monterade på siktlinjen --------------------------
  // GLB-origo = siktlinjen: bakre ringens öppningscentrum (z 0,018) och främre
  // kornprickens centrum (z −0,500), båda på vapen-y 0,098. Samma punkt som
  // `aim`, så ADS placerar ringen exakt på skärmens mitt.
  const rearMount = new THREE.Group();
  rearMount.name = 'vm-carbine-rear-sight-mount';
  rearMount.position.set(0, 0.098, 0.018);
  group.add(rearMount);
  const frontMount = new THREE.Group();
  frontMount.name = 'vm-carbine-front-sight-mount';
  frontMount.position.set(0, 0.098, -0.500);
  group.add(frontMount);
  const rearSight = attachSight('vk72-rear-sight', rearMount, kit);
  const frontSight = attachSight('vk72-front-sight', frontMount, kit);

  // ---- Sight line, muzzle, pose -------------------------------------------------
  const aim: V3 = [0, 0.098, 0.018];
  const adsTarget: V3 = [0, 0, -0.30];
  const flash = addMuzzleFlash(kit, group, [0, 0.006, -0.678], 1.0);

  return {
    id: 'carbine',
    group,
    magazine: mag,
    magDrop: { offset: [0.012, -0.33, 0.02], rot: [0.24, 0.05, 0.38] },
    arms: { right: rightArm, left: leftArm },
    bolt: { group: bolt, travel: [0, 0, 0.052] },
    reloadPose: {
      magPos: [-0.004, -0.222, -0.112],
      magRot: [1.26, 0.06, 0.12],
      // Handen kommer uppifrån och omsluter laddhandtaget (höger sida) med
      // handryggen mot kameran; tummen vilar mot lådans sida.
      chargePos: [0.044, 0.062, 0.040],
      chargeRot: [3.20, 0.10, -0.80],
    },
    hipPos: [0.205, -0.118, -0.50],
    hipRot: [0.030, 0.100, -0.085],
    adsPos: [adsTarget[0] - aim[0], adsTarget[1] - aim[1], adsTarget[2] - aim[2]],
    adsRot: [0, 0, 0],
    aim,
    adsTarget,
    flash,
    kick: 0.9,
    hideAtAds: null,
    dispose(): void {
      rearSight.dispose();
      frontSight.dispose();
    },
  };
}
