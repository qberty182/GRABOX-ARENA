import * as THREE from 'three';
import type { VMKit, WeaponRig } from './viewmodel-kit';
import { addMuzzleFlash } from './viewmodel-fx';
import { addLeftHand, addRightHand } from './viewmodel-hands';
import type { V3 } from './viewmodel-materials';

/**
 * M9 Vessla — compact, fast-handling submachine gun.
 *
 * Squat receiver with sand-coloured vented shroud, stubby barrel and
 * compensator, collapsed twin-strut stock with a sand cheek pad, short
 * straight magazine, vertical foregrip and simple concentric ring sights with
 * a glowing orange front tip. Built around the sight line y = 0.090.
 * Local origin: receiver centre. Overall length ~0.66 m.
 */
export function buildSmg(kit: VMKit): WeaponRig {
  const m = kit.mat;
  const group = new THREE.Group();
  group.name = 'vm-smg';
  const body = new THREE.Group();
  body.name = 'vm-smg-body';
  group.add(body);

  // ---- Receiver, lower, panels ------------------------------------------------
  kit.rbox(body, m.steel, [0.060, 0.054, 0.215], [0, 0.028, -0.020], { r: 0.011, seg: 2, name: 'receiver' });
  kit.rbox(body, m.polymer, [0.054, 0.048, 0.170], [0, -0.022, -0.008], { r: 0.010, seg: 1, name: 'lower' });
  for (const s of [-1, 1]) {
    kit.box(body, m.olive, [0.004, 0.020, 0.064], [s * 0.0265, -0.020, -0.004]);
    kit.cyl(body, m.steelMid, 0.0040, 0.0040, 0.004, [s * 0.0305, 0.030, 0.050], { axis: 'x', seg: 8 });
    kit.cyl(body, m.steelMid, 0.0040, 0.0040, 0.004, [s * 0.0305, 0.030, -0.012], { axis: 'x', seg: 8 });
  }
  kit.box(body, m.steelMid, [0.062, 0.004, 0.190], [0, 0.0555, -0.025]); // worn top seam
  // Ejection port, bolt handle, charging handle, selector (shooter's right).
  kit.box(body, m.bore, [0.004, 0.018, 0.058], [0.0295, 0.036, -0.030]);
  const bolt = new THREE.Group();
  bolt.name = 'vm-smg-bolt';
  body.add(bolt);
  kit.box(bolt, m.steelBright, [0.006, 0.011, 0.036], [0.0315, 0.037, -0.018], { name: 'bolt-carrier' });
  kit.rod(bolt, m.steelBright, [0.030, 0.044, 0.020], [0.050, 0.044, 0.020], 0.0052, 0.0052, { name: 'charging-handle' });
  kit.cyl(bolt, m.steelDark, 0.0085, 0.0085, 0.026, [0.049, 0.044, 0.020], { axis: 'x', seg: 10, name: 'charging-knob' });
  kit.box(bolt, m.accent, [0.003, 0.008, 0.012], [0.0348, 0.037, -0.002]);
  kit.cyl(body, m.steelMid, 0.0085, 0.0085, 0.010, [0.030, -0.020, 0.044], { axis: 'x', seg: 12 });
  kit.box(body, m.steelMid, [0.006, 0.008, 0.026], [0.0345, -0.020, 0.056]);
  kit.box(body, m.accentGlow, [0.004, 0.004, 0.004], [0.0375, -0.020, 0.070]);
  kit.rail(body, m.steelDark, [0, 0.057, -0.085], 0.066);

  // ---- Rear ring sight ---------------------------------------------------------
  kit.box(body, m.steelDark, [0.030, 0.024, 0.036], [0, 0.069, 0.030]);
  kit.box(body, m.steelDark, [0.038, 0.008, 0.028], [0, 0.082, 0.030]);
  kit.box(body, m.steelDark, [0.006, 0.022, 0.014], [-0.022, 0.080, 0.030], { rot: [0, 0, 0.18] });
  kit.box(body, m.steelDark, [0.006, 0.022, 0.014], [0.022, 0.080, 0.030], { rot: [0, 0, -0.18] });
  kit.torus(body, m.steelDark, 0.019, 0.0036, [0, 0.090, 0.030], { seg: 8, tubular: 20, name: 'rear-ring' });
  kit.torus(body, m.steelMid, 0.0192, 0.0012, [0, 0.090, 0.0332], { seg: 6, tubular: 16 });
  kit.cyl(body, m.steelMid, 0.0062, 0.0062, 0.008, [0.027, 0.076, 0.030], { axis: 'x', seg: 12 });
  kit.cyl(body, m.accent, 0.0034, 0.0034, 0.003, [0.0315, 0.076, 0.030], { axis: 'x', seg: 10 });

  // ---- Front ring sight with glowing orange tip --------------------------------
  kit.box(body, m.steelDark, [0.022, 0.024, 0.020], [0, 0.064, -0.252]);
  kit.torus(body, m.steelDark, 0.0185, 0.0030, [0, 0.090, -0.252], { seg: 8, tubular: 18, name: 'front-ring' });
  kit.box(body, m.steelDark, [0.0060, 0.032, 0.005], [0, 0.079, -0.252]);
  kit.box(body, m.accentGlow, [0.0076, 0.0076, 0.0076], [0, 0.0905, -0.252], { name: 'front-dot' });

  // ---- Vented handguard ---------------------------------------------------------
  kit.box(body, m.steelMid, [0.052, 0.050, 0.022], [0, 0.026, -0.135]);
  kit.rbox(body, m.sand, [0.058, 0.060, 0.135], [0, 0.026, -0.200], { r: 0.016, seg: 2, name: 'handguard' });
  for (const s of [-1, 1]) {
    for (const z of [-0.168, -0.204, -0.240]) {
      kit.box(body, m.steelDark, [0.004, 0.016, 0.026], [s * 0.0285, 0.028, z]);
    }
    kit.box(body, m.steelMid, [0.003, 0.003, 0.105], [s * 0.0285, 0.048, -0.195]);
  }
  kit.rail(body, m.steelDark, [0, 0.058, -0.188], 0.100);
  kit.rbox(body, m.accent, [0.061, 0.063, 0.011], [0, 0.026, -0.262], { r: 0.006, seg: 1, name: 'accent-band' });

  // ---- Barrel and compensator ---------------------------------------------------
  kit.cyl(body, m.steelMid, 0.0105, 0.0105, 0.075, [0, 0.026, -0.295], { axis: 'z', seg: 12, name: 'barrel' });
  kit.cyl(body, m.steelDark, 0.0185, 0.0195, 0.052, [0, 0.026, -0.346], { axis: 'z', seg: 12, name: 'compensator' });
  kit.cyl(body, m.accent, 0.0194, 0.0194, 0.007, [0, 0.026, -0.322], { axis: 'z', seg: 12 });
  kit.cyl(body, m.steelMid, 0.0155, 0.0155, 0.010, [0, 0.026, -0.371], { axis: 'z', seg: 12 });
  kit.cyl(body, m.bore, 0.0085, 0.0085, 0.003, [0, 0.026, -0.3765], { axis: 'z', seg: 12 });
  for (const s of [-1, 1]) {
    for (const z of [-0.337, -0.354]) kit.box(body, m.bore, [0.005, 0.009, 0.008], [s * 0.0170, 0.026, z]);
  }

  // ---- Magwell, trigger group, pistol grip --------------------------------------
  kit.rbox(body, m.polymer, [0.050, 0.042, 0.068], [0, -0.050, -0.082], { r: 0.008, seg: 1, name: 'magwell' });
  kit.box(body, m.steelDark, [0.010, 0.034, 0.008], [0, -0.082, -0.006]);
  kit.box(body, m.steelDark, [0.014, 0.006, 0.074], [0, -0.101, 0.028]);
  kit.box(body, m.steelDark, [0.010, 0.028, 0.008], [0, -0.088, 0.062]);
  kit.box(body, m.steelBright, [0.007, 0.028, 0.007], [0, -0.082, 0.016], { rot: [0.28, 0, 0], name: 'trigger' });
  kit.rbox(body, m.grip, [0.040, 0.108, 0.052], [0, -0.094, 0.104], { r: 0.013, seg: 2, rot: [-0.28, 0, 0], name: 'pistol-grip' });
  kit.box(body, m.glovePad, [0.015, 0.084, 0.016], [0, -0.086, 0.128], { rot: [-0.28, 0, 0] });
  kit.box(body, m.accent, [0.020, 0.007, 0.011], [0, -0.146, 0.120], { rot: [-0.28, 0, 0] });

  // ---- Vertical foregrip --------------------------------------------------------
  kit.box(body, m.sand, [0.042, 0.016, 0.052], [0, -0.004, -0.190]);
  kit.rbox(body, m.grip, [0.046, 0.086, 0.048], [0, -0.042, -0.192], { r: 0.014, seg: 2, rot: [-0.22, 0, 0], name: 'foregrip' });
  kit.box(body, m.accent, [0.049, 0.010, 0.051], [0, -0.079, -0.200], { rot: [-0.22, 0, 0] });

  // ---- Collapsed twin-strut stock (low cheek line: clears the ADS view) ----------
  kit.box(body, m.steelDark, [0.046, 0.046, 0.026], [0, 0.016, 0.096]);
  kit.cyl(body, m.steelMid, 0.008, 0.008, 0.048, [0, 0.014, 0.100], { axis: 'y', seg: 10 });
  for (const s of [-1, 1]) {
    kit.rod(body, m.steelMid, [s * 0.028, 0.020, 0.104], [s * 0.028, 0.026, 0.248], 0.0062, 0.0062, { seg: 10 });
    kit.rod(body, m.steelDark, [s * 0.021, -0.024, 0.104], [s * 0.028, 0.006, 0.242], 0.0050, 0.0050, { seg: 8 });
  }
  kit.rbox(body, m.sand, [0.044, 0.020, 0.086], [0, 0.024, 0.190], { r: 0.009, seg: 1, name: 'cheek-pad' });
  kit.rbox(body, m.olive, [0.060, 0.090, 0.026], [0, 0.004, 0.252], { r: 0.010, seg: 1, name: 'butt-plate' });
  kit.rbox(body, m.rubber, [0.062, 0.094, 0.018], [0, 0.002, 0.270], { r: 0.008, seg: 1, name: 'butt-pad' });
  for (const y of [-0.018, 0.010, 0.036]) kit.box(body, m.bore, [0.056, 0.005, 0.005], [0, y, 0.2795]);
  kit.box(body, m.accent, [0.061, 0.012, 0.010], [0, -0.010, 0.233]);
  kit.torus(body, m.steelMid, 0.011, 0.003, [0.0, -0.046, 0.256], { rot: [0, Math.PI / 2, 0], seg: 5, tubular: 10 });

  // ---- Magazine group (origin at the magwell lip; animated on reload) ----------
  const mag = new THREE.Group();
  mag.name = 'vm-smg-mag';
  mag.position.set(0, -0.070, -0.082);
  body.add(mag);
  kit.rbox(mag, m.steelDark, [0.036, 0.082, 0.056], [0, -0.034, 0.002], { r: 0.007, seg: 1, rot: [0.06, 0, 0], name: 'mag-upper' });
  kit.rbox(mag, m.steelDark, [0.035, 0.078, 0.052], [0, -0.102, -0.012], { r: 0.007, seg: 1, rot: [0.20, 0, 0], name: 'mag-lower' });
  kit.box(mag, m.accent, [0.039, 0.014, 0.056], [0, -0.147, -0.028], { rot: [0.20, 0, 0], name: 'mag-base' });
  for (const s of [-1, 1]) kit.box(mag, m.steelMid, [0.004, 0.030, 0.036], [s * 0.0185, -0.034, 0.000], { rot: [0.06, 0, 0] });
  kit.box(mag, m.brass, [0.026, 0.010, 0.038], [0, 0.004, 0.002]);

  // ---- Articulated arms and sleeves ----------------------------------------------
  const rightArm = addRightHand(kit, group, { at: [0.0, -0.084, 0.106], rot: [-0.28, 0.02, 0.0], elbow: [0.17, -0.44, 0.18] });
  const leftArm = addLeftHand(kit, group, { at: [0.000, -0.062, -0.193], rot: [-0.08, 0.03, 0.05], elbow: [-0.18, -0.45, 0.0] });

  // ---- Sight line, muzzle, pose ---------------------------------------------------
  const aim: V3 = [0, 0.090, 0.030];
  const adsTarget: V3 = [0, 0, -0.28];
  const flash = addMuzzleFlash(kit, group, [0, 0.026, -0.382], 0.72);

  return {
    id: 'smg',
    group,
    magazine: mag,
    magDrop: { offset: [0.010, -0.30, 0.02], rot: [0.22, 0.04, 0.34] },
    arms: { right: rightArm, left: leftArm },
    bolt: { group: bolt, travel: [0, 0, 0.046] },
    reloadPose: {
      magPos: [-0.004, -0.156, -0.128],
      magRot: [1.26, 0.06, 0.12],
      // Handen kommer uppifrån och omsluter laddhandtaget (höger sida).
      chargePos: [0.043, 0.064, 0.031],
      chargeRot: [3.20, 0.10, -0.80],
    },
    hipPos: [0.19, -0.12, -0.43],
    hipRot: [0.032, 0.118, -0.082],
    adsPos: [adsTarget[0] - aim[0], adsTarget[1] - aim[1], adsTarget[2] - aim[2]],
    adsRot: [0, 0, 0],
    aim,
    adsTarget,
    flash,
    kick: 0.6,
    hideAtAds: null,
  };
}
