import * as THREE from 'three';
import type { VMKit, WeaponRig } from './viewmodel-kit';
import { addMuzzleFlash } from './viewmodel-fx';
import { addLeftHand, addRightHand } from './viewmodel-hands';
import { attachSight } from './viewmodel-sights';
import type { V3 } from './viewmodel-materials';

/**
 * RX-7 Marksman — long, heavy precision rifle with a big scope.
 *
 * Long olive handguard with walnut side panels, heavy stepped barrel and a
 * slotted muzzle brake, folded bipod slung under the fore-end, walnut cheek
 * rest on an adjustable skeleton stock, bolt handle, 8-round box magazine and
 * a Blender-authored 30 mm scope GLB (chamfered tube and bells, sunshade,
 * coated lenses, turrets, integral two-ring mount) riding the receiver rail.
 * The scope axis at y = 0.120 is the aim line. The root sinks away over ADS 0.41–0.55 and is
 * hidden at ADS ≥ 0.55, exactly where the HUD scope overlay takes over (the
 * HUD shows its vignette/lens once adsProgress > 0.55). Overall length ~1.30 m.
 */
export function buildMarksman(kit: VMKit): WeaponRig {
  const m = kit.mat;
  const group = new THREE.Group();
  group.name = 'vm-marksman';
  const body = new THREE.Group();
  body.name = 'vm-marksman-body';
  group.add(body);

  // ---- Receiver, lower, bolt, controls -----------------------------------------
  kit.rbox(body, m.steel, [0.058, 0.070, 0.280], [0, 0.006, 0.030], { r: 0.010, seg: 2, name: 'receiver' });
  kit.rbox(body, m.steelDark, [0.056, 0.034, 0.180], [0, -0.040, 0.020], { r: 0.008, seg: 1, name: 'lower' });
  kit.rbox(body, m.steel, [0.060, 0.050, 0.088], [0, -0.050, -0.048], { r: 0.008, seg: 1, name: 'magwell' });
  kit.box(body, m.steelMid, [0.062, 0.004, 0.250], [0, 0.0405, 0.028]);
  // Ejection port + bolt body, and the bolt handle on the shooter's right.
  // The bright bolt body and handle are grouped so the action can cycle.
  kit.box(body, m.bore, [0.004, 0.020, 0.074], [0.0285, 0.018, 0.028]);
  const bolt = new THREE.Group();
  bolt.name = 'vm-marksman-bolt';
  body.add(bolt);
  kit.box(bolt, m.steelBright, [0.007, 0.013, 0.046], [0.0305, 0.019, 0.044], { name: 'bolt-body' });
  // Left-side bolt handle (left-handed action): the support hand can work the
  // bolt where the first-person camera actually sees it — on the receiver's
  // left flank, clear of the scope, rail and cheek rest — and the fire cycle
  // stays readable as well.
  kit.rod(bolt, m.steelBright, [-0.028, 0.018, 0.050], [-0.058, 0.004, 0.070], 0.0060, 0.0060, { name: 'bolt-handle' });
  kit.sphere(bolt, m.steelDark, 0.0136, [-0.063, 0.002, 0.074], { seg: 12, name: 'bolt-knob' });
  kit.box(bolt, m.accent, [0.004, 0.008, 0.012], [0.034, 0.018, 0.060]);
  kit.cyl(body, m.steelMid, 0.0085, 0.0085, 0.010, [0.030, 0.018, 0.100], { axis: 'x', seg: 12 });
  kit.cyl(body, m.steelDark, 0.0175, 0.0195, 0.034, [0, 0.018, 0.186], { axis: 'z', seg: 14 });
  kit.sphere(body, m.accentGlow, 0.0048, [0, 0.018, 0.204], { seg: 8 });
  // Selector and action screws.
  kit.cyl(body, m.steelMid, 0.008, 0.008, 0.010, [0.029, -0.012, 0.088], { axis: 'x', seg: 12 });
  kit.box(body, m.steelMid, [0.006, 0.008, 0.026], [0.0335, -0.012, 0.100]);
  kit.box(body, m.accentGlow, [0.004, 0.004, 0.004], [0.0365, -0.012, 0.113]);
  for (const z of [0.060, -0.010, -0.060]) {
    for (const s of [-1, 1]) kit.cyl(body, m.steelMid, 0.0045, 0.0045, 0.004, [s * 0.0295, -0.030, z], { axis: 'x', seg: 8 });
  }

  // ---- Trigger group and pistol grip ---------------------------------------------
  kit.box(body, m.steelDark, [0.010, 0.036, 0.008], [0, -0.074, -0.010]);
  kit.box(body, m.steelDark, [0.014, 0.006, 0.078], [0, -0.095, 0.026]);
  kit.box(body, m.steelDark, [0.010, 0.030, 0.008], [0, -0.084, 0.064]);
  kit.box(body, m.steelBright, [0.007, 0.028, 0.007], [0, -0.074, 0.012], { rot: [0.28, 0, 0], name: 'trigger' });
  kit.rbox(body, m.grip, [0.042, 0.122, 0.056], [0, -0.101, 0.112], { r: 0.014, seg: 2, rot: [-0.32, 0, 0], name: 'pistol-grip' });
  kit.box(body, m.glovePad, [0.016, 0.094, 0.018], [0, -0.095, 0.138], { rot: [-0.32, 0, 0] });
  kit.box(body, m.accent, [0.022, 0.008, 0.012], [0, -0.158, 0.122], { rot: [-0.32, 0, 0] });

  // ---- Adjustable skeleton stock with walnut cheek rest -------------------------
  kit.box(body, m.steelDark, [0.052, 0.068, 0.022], [0, 0.008, 0.180]);
  kit.rbox(body, m.olive, [0.046, 0.040, 0.250], [0, 0.028, 0.292], { r: 0.012, seg: 2, name: 'stock-spine' });
  kit.rbox(body, m.wood, [0.052, 0.034, 0.180], [0, 0.060, 0.270], { r: 0.012, seg: 2, name: 'cheek-rest' });
  for (const s of [-1, 1]) {
    kit.cyl(body, m.steelMid, 0.0075, 0.0075, 0.012, [s * 0.030, 0.058, 0.300], { axis: 'x', seg: 12 });
    kit.cyl(body, m.accent, 0.0038, 0.0038, 0.003, [s * 0.037, 0.058, 0.300], { axis: 'x', seg: 8 });
  }
  kit.box(body, m.steelDark, [0.036, 0.032, 0.240], [0, -0.046, 0.300], { rot: [0.08, 0, 0], name: 'stock-strut' });
  kit.rbox(body, m.olive, [0.052, 0.150, 0.032], [0, 0.000, 0.430], { r: 0.010, seg: 1, name: 'butt-plate' });
  kit.rbox(body, m.rubber, [0.054, 0.156, 0.020], [0, 0.000, 0.454], { r: 0.008, seg: 1, name: 'butt-pad' });
  for (const y of [-0.052, 0.000, 0.052]) kit.box(body, m.bore, [0.048, 0.006, 0.005], [0, y, 0.4655]);
  kit.box(body, m.accent, [0.047, 0.012, 0.010], [0, -0.060, 0.430]);
  kit.cyl(body, m.steelMid, 0.016, 0.016, 0.014, [0.026, -0.048, 0.372], { axis: 'x', seg: 14 });
  kit.cyl(body, m.accent, 0.008, 0.008, 0.004, [0.035, -0.048, 0.372], { axis: 'x', seg: 10 });
  kit.torus(body, m.steelMid, 0.012, 0.0032, [0.027, -0.056, 0.330], { rot: [0, Math.PI / 2, 0], seg: 6, tubular: 14 });

  // ---- Handguard with walnut side panels, M-LOK slots, top rail ------------------
  kit.cyl(body, m.steelMid, 0.030, 0.030, 0.032, [0, 0.006, -0.118], { axis: 'z', seg: 16 });
  kit.rbox(body, m.olive, [0.064, 0.066, 0.300], [0, 0.006, -0.285], { r: 0.016, seg: 2, name: 'handguard' });
  for (const s of [-1, 1]) {
    kit.rbox(body, m.wood, [0.008, 0.036, 0.180], [s * 0.0315, 0.012, -0.295], { r: 0.004, seg: 1 });
    for (const z of [-0.180, -0.250, -0.320, -0.390]) {
      kit.box(body, m.steelDark, [0.004, 0.010, 0.030], [s * 0.0325, -0.012, z]);
    }
    kit.box(body, m.steelMid, [0.003, 0.003, 0.250], [s * 0.0325, 0.033, -0.285]);
  }
  kit.rail(body, m.steelDark, [0, 0.043, -0.285], 0.300);
  kit.rbox(body, m.accent, [0.067, 0.069, 0.012], [0, 0.006, -0.428], { r: 0.006, seg: 1, name: 'accent-band' });
  kit.box(body, m.steelDark, [0.050, 0.052, 0.016], [0, 0.006, -0.442]);

  // ---- Heavy stepped barrel and slotted muzzle brake ------------------------------
  kit.cyl(body, m.steelMid, 0.0165, 0.0165, 0.130, [0, 0.006, -0.505], { axis: 'z', seg: 12, name: 'barrel-rear' });
  kit.cyl(body, m.steelMid, 0.0128, 0.0128, 0.170, [0, 0.006, -0.650], { axis: 'z', seg: 12, name: 'barrel-front' });
  kit.cyl(body, m.steelDark, 0.0185, 0.0185, 0.020, [0, 0.006, -0.578], { axis: 'z', seg: 12 });
  kit.cyl(body, m.steelDark, 0.0205, 0.0215, 0.022, [0, 0.006, -0.731], { axis: 'z', seg: 12 });
  kit.cyl(body, m.steelDark, 0.0230, 0.0230, 0.080, [0, 0.006, -0.778], { axis: 'z', seg: 12, name: 'muzzle-brake' });
  kit.cyl(body, m.accent, 0.0237, 0.0237, 0.008, [0, 0.006, -0.748], { axis: 'z', seg: 12 });
  kit.cyl(body, m.steelMid, 0.0190, 0.0190, 0.012, [0, 0.006, -0.822], { axis: 'z', seg: 12 });
  kit.cyl(body, m.bore, 0.0100, 0.0100, 0.003, [0, 0.006, -0.8285], { axis: 'z', seg: 12 });
  for (const s of [-1, 1]) {
    for (const z of [-0.762, -0.782, -0.800]) kit.box(body, m.bore, [0.006, 0.011, 0.010], [s * 0.021, 0.006, z]);
  }
  for (const z of [-0.770, -0.792]) kit.box(body, m.bore, [0.011, 0.006, 0.010], [0, 0.027, z]);

  // ---- Folded bipod under the fore-end ---------------------------------------------
  kit.box(body, m.steelDark, [0.046, 0.024, 0.040], [0, -0.036, -0.405], { name: 'bipod-pivot' });
  kit.cyl(body, m.steelMid, 0.0070, 0.0070, 0.056, [0, -0.041, -0.405], { axis: 'x', seg: 12 });
  for (const s of [-1, 1]) {
    kit.rod(body, m.steelDark, [s * 0.022, -0.044, -0.414], [s * 0.037, -0.052, -0.642], 0.0055, 0.0052, { seg: 8, name: 'bipod-leg' });
    kit.rod(body, m.steelMid, [s * 0.037, -0.052, -0.642], [s * 0.037, -0.049, -0.668], 0.0042, 0.0040, { seg: 8 });
    kit.box(body, m.rubber, [0.014, 0.012, 0.026], [s * 0.037, -0.050, -0.676]);
    kit.cyl(body, m.accent, 0.0042, 0.0042, 0.003, [s * 0.030, -0.041, -0.405], { axis: 'x', seg: 8 });
  }
  kit.rod(body, m.steelMid, [-0.030, -0.049, -0.556], [0.030, -0.049, -0.556], 0.0035, 0.0035, { seg: 8 });

  // ---- Scope rail + riser ------------------------------------------------------------
  // The riser lifts the Picatinny rail off the receiver (top y 0.041) to the
  // rail top at y 0.076, where the scope's integral mount base sits (local
  // y −0.044 at mount origin y 0.120). Rail/riser span z −0.120…+0.160, so
  // the whole mount (world z −0.117…+0.063) is supported. Rings, tube, bells,
  // lenses and turrets are the rx7-scope GLB below.
  kit.rbox(body, m.steelDark, [0.040, 0.022, 0.280], [0, 0.049, 0.020], { r: 0.006, seg: 2, name: 'rail-riser' });
  kit.rail(body, m.steelDark, [0, 0.064, 0.020], 0.280);

  // ---- Magazine group (origin at the magwell lip; animated on reload) --------------
  const mag = new THREE.Group();
  mag.name = 'vm-marksman-mag';
  mag.position.set(0, -0.070, -0.050);
  body.add(mag);
  kit.rbox(mag, m.steelDark, [0.040, 0.096, 0.070], [0, -0.045, 0.002], { r: 0.006, seg: 1, rot: [0.06, 0, 0], name: 'mag-body' });
  kit.box(mag, m.accent, [0.043, 0.014, 0.074], [0, -0.098, -0.004], { rot: [0.06, 0, 0], name: 'mag-base' });
  for (const s of [-1, 1]) kit.box(mag, m.steelMid, [0.004, 0.042, 0.012], [s * 0.0205, -0.048, 0.002], { rot: [0.06, 0, 0] });
  kit.box(mag, m.brass, [0.028, 0.012, 0.050], [0, 0.004, 0.002]);

  // ---- Articulated arms and sleeves ---------------------------------------------------
  const rightArm = addRightHand(kit, group, { at: [0.0, -0.088, 0.112], rot: [-0.32, 0.02, 0.0], elbow: [0.18, -0.48, 0.20] });
  const leftArm = addLeftHand(kit, group, { at: [-0.001, -0.041, -0.300], rot: [-0.04, 0.0, 0.05], elbow: [-0.20, -0.48, 0.02] });

  // ---- Scope: Blender-GLB med optiska axeln i origin ---------------------------------
  // Mount origin: optical axis (y 0.120) at z −0.025; the GLB's own origin is
  // that axis, so the lens centres stay coaxial with `aim` (0, 0.120, 0.180).
  const scopeMount = new THREE.Group();
  scopeMount.name = 'vm-marksman-scope-mount';
  scopeMount.position.set(0, 0.120, -0.025);
  group.add(scopeMount);
  const scopeSight = attachSight('rx7-scope', scopeMount, kit);

  // ---- Sight line, muzzle, pose ---------------------------------------------------------
  const aim: V3 = [0, 0.120, 0.180];
  const adsTarget: V3 = [0, 0, -0.34];
  const flash = addMuzzleFlash(kit, group, [0, 0.006, -0.830], 1.45);

  return {
    id: 'marksman',
    group,
    magazine: mag,
    magDrop: { offset: [0.010, -0.30, 0.02], rot: [0.22, 0.04, 0.38] },
    arms: { right: rightArm, left: leftArm },
    bolt: { group: bolt, travel: [0.004, 0, 0.082] },
    reloadPose: {
      magPos: [-0.004, -0.152, -0.104],
      magRot: [1.26, 0.06, 0.14],
      // Vänster hand kommer uppifrån och lägger sig över lådans vänstra sida
      // med fingrarna runt det vänstra slutstyckshandtaget.
      chargePos: [-0.0274, 0.034, 0.0605],
      chargeRot: [3.15, 0.05, 0.55],
    },
    hipPos: [0.18, -0.135, -0.465],
    hipRot: [0.025, 0.1, -0.075],
    adsPos: [adsTarget[0] - aim[0], adsTarget[1] - aim[1], adsTarget[2] - aim[2]],
    adsRot: [0, 0, 0],
    aim,
    adsTarget,
    flash,
    kick: 1.55,
    hideAtAds: 0.55,
    dispose(): void {
      scopeSight.dispose();
    },
  };
}
