import { HARBOR_AUTHORED_LAYOUT, HARBOR_AUTHORED_SPECS, HARBOR_COMPASS } from './harbor-authored-layout';
import { mulberry, type Ctx } from './paint-kit';

type Pt = readonly [number, number];
type RGB = readonly [number, number, number];

// Blekta, nedkylda pigment (samma som harbor-floor-tools) för den våta marken.
const CREAM = '#d7d5c9';
const WARM = '#d99a5d';

/**
 * Markvariation kring kompassrosen och de nya hamnpropsen. Ritas på samma
 * märkningscanvas som kompassrosen (efter trafik och patina) och slits sedan
 * tillsammans med den i harbor-floor. Allt genereras deterministiskt (seed
 * 9041) och består av mjuka, oregelbundna lager – inga hårda cirklar:
 *  1. flisor/skrap i den gamla kompassfärgen (destination-out)
 *  2. blekt, gammal ytterring och radiala märken
 *  3. patina, fukt och nött stendamm kring rosen
 *  4. nötta gångstråk (mörk gruskant + ljusare slitet mittparti) runt rosen
 *  5. oljespill, rost och markslitage under varje ny prop (från layouten)
 *  6. tunna sprickor med ljus kant, skidbågar och korta skrap
 */
export function paintCompassGroundWear(
  mc: Ctx,
  px: (x: number) => number,
  pz: (z: number) => number,
  ppm: number,
): void {
  const rnd = mulberry(9041);
  const C = HARBOR_COMPASS;

  /** Mjuk, vridbar oval fläck (radial falloff i lokala canvasenheter). */
  const soft = (x: number, z: number, rx: number, rz: number, rgb: RGB, alpha: number, rot = 0): void => {
    mc.save();
    mc.translate(px(x), pz(z));
    mc.rotate(rot);
    mc.scale(rx * ppm, rz * ppm);
    const g = mc.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`);
    g.addColorStop(0.55, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(alpha * 0.58).toFixed(3)})`);
    g.addColorStop(0.82, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(alpha * 0.17).toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    mc.fillStyle = g;
    mc.fillRect(-1, -1, 2, 2);
    mc.restore();
  };

  const sampleCurve = (pts: readonly Pt[], steps = 10): Pt[] => {
    const out: Pt[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)]!;
      const p1 = pts[i]!;
      const p2 = pts[i + 1]!;
      const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const t2 = t * t;
        const t3 = t2 * t;
        out.push([
          0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        ]);
      }
    }
    out.push(pts[pts.length - 1]!);
    return out;
  };

  /** Nött stråk: många överlappande mjuka ovaler längs en mjuk kurva. */
  const trail = (pts: readonly Pt[], width: number, rgb: RGB, alpha: number): void => {
    const samples = sampleCurve(pts, 10);
    samples.forEach(([x, z], i) => {
      const t = i / (samples.length - 1);
      const taper = 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
      const r = width * taper * (0.85 + rnd() * 0.3);
      soft(
        x + (rnd() - 0.5) * 0.08, z + (rnd() - 0.5) * 0.08,
        r, r * (0.78 + rnd() * 0.16),
        rgb, alpha * (0.65 + rnd() * 0.55), rnd() * 0.5,
      );
    });
  };

  const polyline = (pts: readonly Pt[], wM: number, color: string, alpha: number): void => {
    mc.save();
    mc.strokeStyle = color;
    mc.globalAlpha = alpha;
    mc.lineWidth = wM * ppm;
    mc.lineCap = 'round';
    mc.lineJoin = 'round';
    mc.beginPath();
    pts.forEach(([x, z], i) => (i === 0 ? mc.moveTo(px(x), pz(z)) : mc.lineTo(px(x), pz(z))));
    mc.stroke();
    mc.restore();
  };

  const arc = (radius: number, a0: number, a1: number, wM: number, color: string, alpha: number): void => {
    mc.save();
    mc.strokeStyle = color;
    mc.globalAlpha = alpha;
    mc.lineWidth = wM * ppm;
    mc.lineCap = 'round';
    mc.beginPath();
    mc.arc(px(C.x), pz(C.z), radius * ppm, a0, a1);
    mc.stroke();
    mc.restore();
  };

  const crackPath = (pts: readonly Pt[], wM: number, alpha: number): void => {
    polyline(pts.map(([x, z]) => [x + 0.028, z + 0.032] as Pt), wM * 0.8, '#c2c6c0', alpha * 0.28);
    polyline(pts, wM, '#141a1e', alpha);
  };

  /** Spricka med en liten förgrening; vandrar ojämnt mellan a och b. */
  const crack = (a: Pt, b: Pt, wM: number, alpha: number): void => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const n = Math.max(3, Math.round(len / 0.34));
    const pts: Pt[] = [a];
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const off = (rnd() - 0.5) * 0.26 * (0.35 + t);
      pts.push([a[0] + dx * t + nx * off, a[1] + dz * t + nz * off]);
    }
    pts.push(b);
    crackPath(pts, wM, alpha);
    if (rnd() < 0.72) {
      const k = 1 + Math.floor(rnd() * (pts.length - 1));
      const [sx, sz] = pts[k]!;
      const ang = Math.atan2(dz, dx) + (rnd() < 0.5 ? 1 : -1) * (0.55 + rnd() * 0.5);
      const l = 0.28 + rnd() * 0.5;
      crackPath([
        [sx, sz],
        [sx + Math.cos(ang) * l * 0.52 + (rnd() - 0.5) * 0.1, sz + Math.sin(ang) * l * 0.52 + (rnd() - 0.5) * 0.1],
        [sx + Math.cos(ang) * l, sz + Math.sin(ang) * l],
      ], wM * 0.62, alpha * 0.8);
    }
  };

  /** Oljefläck: utsträckt, oregelbunden smet av långsmala flikar – ingen mörk cirkel. */
  const oil = (x: number, z: number, r: number, strength: number): void => {
    const smear = rnd() * Math.PI;
    for (let i = 0; i < 11; i++) {
      const a = rnd() * Math.PI * 2;
      const d = rnd() * r * 0.62;
      const el = 0.3 + rnd() * 0.7;
      soft(x + Math.cos(a) * d, z + Math.sin(a) * d, r * (0.22 + rnd() * 0.4) * el, r * (0.12 + rnd() * 0.22), [30, 26, 21], strength * (0.34 + rnd() * 0.5), smear + (rnd() - 0.5) * 1.1);
    }
    // Oljig, varm hinna i ena änden – mjuk och låg, utan ljus ring.
    soft(x + Math.cos(smear) * r * 0.34, z + Math.sin(smear) * r * 0.34, r * 0.42, r * 0.18, [70, 66, 56], strength * 0.24, smear);
    soft(x - Math.cos(smear) * r * 0.3, z - Math.sin(smear) * r * 0.3, r * 0.2, r * 0.1, [142, 148, 148], strength * 0.1, smear + 0.2);
    // Ett par små, utdragna droppar i spridningsriktningen.
    for (let i = 0; i < 3; i++) {
      const a = smear + (rnd() - 0.5) * 1.6;
      const d = r * (0.82 + rnd() * 0.6);
      soft(x + Math.cos(a) * d, z + Math.sin(a) * d, r * (0.05 + rnd() * 0.07), r * (0.03 + rnd() * 0.04), [30, 26, 21], strength * (0.42 + rnd() * 0.3), a);
    }
  };

  // --- 1. Slit befintlig kompassfärg: små flisor längs ringen och inuti ------
  mc.save();
  mc.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2;
    const r = C.radius + (rnd() - 0.5) * 0.26;
    soft(C.x + Math.cos(a) * r, C.z + Math.sin(a) * r, 0.06 + rnd() * 0.14, 0.05 + rnd() * 0.1, [0, 0, 0], 0.24 + rnd() * 0.34, rnd() * Math.PI);
  }
  for (const [a0, a1, r, al] of [[0.18, 0.62, 2.55, 0.22], [1.55, 1.92, 2.55, 0.16], [3.35, 3.95, 2.55, 0.2], [4.6, 5.2, 2.55, 0.18], [2.5, 2.8, 1.2, 0.16], [5.3, 5.6, 2.05, 0.14]] as const) {
    arc(r, a0, a1, 0.09, '#000', al);
  }
  for (let i = 0; i < 12; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 0.7 + rnd() * 1.6;
    soft(C.x + Math.cos(a) * r, C.z + Math.sin(a) * r, 0.08 + rnd() * 0.16, 0.04 + rnd() * 0.08, [0, 0, 0], 0.12 + rnd() * 0.2, rnd() * Math.PI);
  }
  mc.restore();

  // --- 2. Gammal, blekt målad ytterring + radiala märken ----------------------
  for (let i = 0; i < 46; i++) {
    if (rnd() < 0.42) continue;
    const a = (i / 46) * Math.PI * 2 + rnd() * 0.05;
    const len = 0.03 + rnd() * 0.055;
    arc(3.42 + (rnd() - 0.5) * 0.05, a, a + len, 0.06, i % 5 === 0 ? WARM : CREAM, 0.13 + rnd() * 0.15);
  }
  for (let i = 0; i < 24; i++) {
    if (rnd() < 0.34) continue;
    const a = (i / 24) * Math.PI * 2 - Math.PI / 2 + (rnd() - 0.5) * 0.02;
    const r0 = 3.08 + rnd() * 0.07;
    const r1 = 3.45 + rnd() * 0.12;
    polyline(
      [[C.x + Math.cos(a) * r0, C.z + Math.sin(a) * r0], [C.x + Math.cos(a) * r1, C.z + Math.sin(a) * r1]],
      0.055, i === 0 ? WARM : CREAM, 0.15 + rnd() * 0.17,
    );
  }

  // --- 3. Patina, fukt och nött stendamm kring rosen --------------------------
  soft(0.2, 32.0, 3.4, 2.1, [38, 46, 52], 0.07, 0.2);
  soft(-1.3, 32.8, 2.1, 1.7, [32, 42, 48], 0.075, -0.4);
  soft(1.9, 31.6, 2.2, 1.3, [52, 62, 68], 0.065, 0.5);
  for (const [a, rr, ax, az, al, rot] of [[0.6, 3.1, 0.7, 0.34, 0.11, 0.5], [2.2, 3.3, 0.55, 0.32, 0.09, -0.3], [3.6, 2.95, 0.5, 0.4, 0.085, 0.2], [4.8, 3.35, 0.75, 0.34, 0.09, -0.6], [5.6, 3.1, 0.45, 0.28, 0.08, 0.4]] as const) {
    soft(C.x + Math.cos(a) * rr, C.z + Math.sin(a) * rr, ax, az, [46, 58, 56], al, rot);
  }
  soft(-1.7, 33.9, 0.95, 0.52, [186, 190, 188], 0.065, 0.4);
  soft(2.1, 34.3, 0.8, 0.45, [190, 194, 192], 0.055, -0.3);

  // --- 4. Nötta gångstråk runt rosen (mörk gruskant + ljusare slitet parti) ---
  const trails: readonly (readonly Pt[])[] = [
    [[0.3, 36.5], [-0.5, 35.2], [-1.8, 34.2], [-3.6, 33.5], [-5.8, 33.2], [-7.8, 33.5], [-9.4, 34.4]],
    [[-0.3, 36.4], [0.7, 35.1], [2.0, 34.1], [3.8, 33.6], [5.9, 33.4], [7.9, 33.7], [9.4, 34.5]],
    [[-0.8, 29.8], [-1.6, 30.4], [-2.4, 31.1], [-2.8, 32.0]],
    [[0.8, 29.8], [1.6, 30.4], [2.4, 31.1], [2.8, 32.0]],
    [[-8.9, 31.2], [-7.1, 31.8], [-5.2, 32.6], [-3.6, 33.2]],
    [[8.9, 31.2], [7.1, 31.8], [5.2, 32.6], [3.6, 33.2]],
    [[-6.4, 34.7], [-8.2, 33.8], [-10.0, 32.9], [-11.5, 31.9]],
    [[6.4, 34.6], [8.2, 33.7], [10.0, 32.9], [11.5, 32.0]],
  ];
  for (const pts of trails) {
    trail(pts, 0.82, [34, 44, 50], 0.055);
    trail(pts, 0.46, [184, 188, 186], 0.072);
  }
  for (const [a0, a1] of [[0.5, 1.35], [1.55, 2.2], [2.35, 3.0]] as const) {
    const pts: Pt[] = [];
    for (let k = 0; k <= 6; k++) {
      const a = a0 + ((a1 - a0) * k) / 6 + (rnd() - 0.5) * 0.04;
      const r = 2.95 + (rnd() - 0.5) * 0.12;
      pts.push([C.x + Math.cos(a) * r, C.z + Math.sin(a) * r]);
    }
    trail(pts, 0.4, [36, 46, 52], 0.044);
    trail(pts, 0.24, [184, 188, 186], 0.048);
  }

  // --- 5. Olja, rost och markslitage under de nya propsen ---------------------
  for (const p of HARBOR_AUTHORED_LAYOUT) {
    const spec = HARBOR_AUTHORED_SPECS[p.kind];
    const s = p.scale ?? 1;
    const c = Math.cos(p.yaw);
    const sn = Math.sin(p.yaw);
    if (p.kind === 'cableDrum') {
      oil(p.x + (rnd() - 0.5) * 0.24, p.z + (rnd() - 0.5) * 0.24, 0.78 * s, 0.32);
      const ang = rnd() * Math.PI * 2;
      for (let k = 0; k < 3; k++) {
        soft(p.x + Math.cos(ang) * (0.8 + k * 0.19) * s, p.z + Math.sin(ang) * (0.8 + k * 0.19) * s, (0.12 - k * 0.028) * s, (0.05 - k * 0.01) * s, [32, 28, 23], 0.15 - k * 0.04, ang);
      }
    } else if (p.kind === 'scrapPile') {
      soft(p.x, p.z, 1.3 * s, 0.92 * s, [44, 42, 36], 0.15, p.yaw);
      soft(p.x + 0.18, p.z - 0.08, 0.92 * s, 0.62 * s, [108, 68, 42], 0.1, p.yaw + 0.3);
      soft(p.x - 0.35, p.z + 0.3, 0.55 * s, 0.4 * s, [20, 24, 26], 0.16, p.yaw - 0.4);
    } else if (p.kind === 'corrugatedBarrier') {
      for (const u of [-1.02, -0.58, -0.1, 0.42, 0.86, 1.1]) {
        soft(p.x + u * c * s, p.z - u * sn * s + 0.14, 0.56 * s, 0.3 * s, [42, 44, 42], 0.14, p.yaw);
        if (rnd() < 0.55) soft(p.x + u * c * s + 0.08, p.z - u * sn * s - 0.1, 0.36 * s, 0.2 * s, [108, 68, 40], 0.075, p.yaw + 0.3);
      }
    } else if ((p.y ?? 0) < 0.1) {
      soft(p.x + 0.26, p.z + 0.2, 0.82 * s, 0.64 * s, [34, 42, 48], 0.17, p.yaw);
      soft(p.x - 0.16, p.z + 0.3, 0.46 * s, 0.32 * s, [20, 26, 30], 0.16, p.yaw + 0.4);
    }
    // Lite stendamm/grus som sprids runt varje klunga.
    for (let i = 0; i < 2; i++) {
      soft(p.x + (rnd() - 0.5) * spec.footprint[0] * 1.25, p.z + (rnd() - 0.5) * spec.footprint[1] * 1.25, 0.32 + rnd() * 0.3, 0.22 + rnd() * 0.2, [74, 80, 80], 0.06 + rnd() * 0.05, rnd() * Math.PI);
    }
  }

  // --- 6. Sprickor, skidbågar och skrap --------------------------------------
  const cracks: ReadonlyArray<readonly [Pt, Pt, number, number]> = [
    [[2.9, 34.9], [4.3, 32.1], 0.1, 0.44],
    [[-3.35, 31.6], [-4.3, 29.7], 0.095, 0.42],
    [[-7.6, 33.1], [-7.3, 34.5], 0.085, 0.4],
    [[6.9, 30.8], [7.25, 29.4], 0.09, 0.4],
    [[1.8, 35.3], [0.6, 36.1], 0.085, 0.4],
    [[-1.9, 30.2], [-3.4, 29.2], 0.09, 0.4],
    [[3.7, 28.6], [4.9, 27.3], 0.095, 0.4],
    [[-9.6, 32.6], [-10.2, 33.8], 0.09, 0.4],
    [[13.2, 31.3], [14.4, 30.2], 0.09, 0.36],
    [[-3.8, 37.2], [-5.2, 38.3], 0.085, 0.34],
    [[-6.6, 35.4], [-7.2, 36.2], 0.085, 0.36],
    [[5.3, 31.6], [6.2, 32.4], 0.085, 0.38],
    [[-0.6, 27.6], [0.3, 26.8], 0.085, 0.36],
    [[8.8, 35.9], [9.6, 35.0], 0.09, 0.36],
  ];
  for (const [a, b, w, al] of cracks) crack(a, b, w, al);
  for (const [r0, a0, a1, w, al] of [[2.93, 0.3, 0.8, 0.11, 0.15], [3.12, 0.42, 0.74, 0.065, 0.1], [3.28, 3.58, 4.04, 0.1, 0.13], [2.86, 3.7, 3.97, 0.055, 0.085]] as const) {
    arc(r0, a0, a1, w, '#221d18', al);
  }
  for (let i = 0; i < 24; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 2.85 + rnd() * 2.6;
    const x = C.x + Math.cos(a) * r;
    const z = C.z + Math.sin(a) * r;
    const tangent = a + Math.PI / 2 + (rnd() - 0.5) * 0.7;
    const len = 0.25 + rnd() * 0.6;
    const bend = (rnd() - 0.5) * 0.22;
    polyline([
      [x - Math.cos(tangent) * len * 0.5, z - Math.sin(tangent) * len * 0.5],
      [x - Math.sin(tangent) * bend, z + Math.cos(tangent) * bend],
      [x + Math.cos(tangent) * len * 0.5, z + Math.sin(tangent) * len * 0.5],
    ], 0.05 + rnd() * 0.075, rnd() < 0.55 ? '#12181c' : '#c2c6c0', 0.09 + rnd() * 0.1);
  }
}
