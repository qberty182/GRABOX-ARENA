import { mulberry } from './paint-kit';
import { CREAM, MARK_FADE, type MarkTools } from './harbor-floor-tools';

/**
 * v2: ett brett, hårt slitet varningsband (gul/svart diagonalt) längs den öppna
 * norra kajkanten, strax söder om pollarna (z ≈ −47.4). Bandet ligger på
 * z −46.62…−46.02, x −32…32, och bryts upp av medvetna gap, avflagnade fält
 * och repor innan den globala slitagerundan i harbor-floor biter ännu hårdare.
 */
export const QUAY_HAZARD_BAND = {
  x0: -32,
  x1: 32,
  z0: -46.62,
  z1: -46.02,
  yellow: '#c7a34b',
  black: '#1b1c1b',
  yellowAlpha: 0.82,
  blackAlpha: 0.88,
  period: 0.98,
  stripeWidth: 0.44,
  /** Toppen ligger `slant` meter öster om botten: tydligt diagonala ränder. */
  slant: 0.52,
  /** Sju målade sektioner med slitna gap emellan (meter). */
  sections: [
    [-31.9, -23.8],
    [-22.8, -14.6],
    [-13.6, -5.2],
    [-4.2, 4.6],
    [5.6, 13.8],
    [14.8, 23.2],
    [24.2, 31.9],
  ],
} as const;

/** Tunn, blekt gul hel linje precis innanför bandet (z ≈ −46.75). */
export const QUAY_EDGE_LINE = {
  z: -46.75,
  x0: -46.2,
  x1: 46.2,
  width: 0.1,
  alpha: 0.5,
} as const;

/** En svart diagonal i bandet: toppen ligger `slant` meter öster om botten. */
export interface QuayHazardStripe {
  readonly section: number;
  readonly topLeftX: number;
  readonly topRightX: number;
  readonly bottomLeftX: number;
  readonly bottomRightX: number;
}

/** Ren geometri för bandets svarta diagonaler (testas i wet-surface-v2). */
export function quayHazardStripes(): QuayHazardStripe[] {
  const b = QUAY_HAZARD_BAND;
  const out: QuayHazardStripe[] = [];
  b.sections.forEach(([x0, x1], section) => {
    for (let sx = x0 - b.slant - b.stripeWidth; sx < x1 + 0.01; sx += b.period) {
      out.push({
        section,
        topLeftX: sx + b.slant,
        topRightX: sx + b.stripeWidth + b.slant,
        bottomLeftX: sx,
        bottomRightX: sx + b.stripeWidth,
      });
    }
  });
  return out;
}

/** Målar det slitna gula/svarta varningsbandet + den solida kantlinjen. */
export function paintQuayHazardBand(t: MarkTools, rnd: () => number = mulberry(521)): void {
  const { mc, px, pz, ppm, line } = t;
  const b = QUAY_HAZARD_BAND;
  const z0 = pz(b.z0);
  const z1 = pz(b.z1);
  const bandH = z1 - z0;
  const bandM = b.z1 - b.z0;
  // Solid, faded edge line. No dash: the wear pass breaks it up naturally.
  line(QUAY_EDGE_LINE.x0, QUAY_EDGE_LINE.z, QUAY_EDGE_LINE.x1, QUAY_EDGE_LINE.z, QUAY_EDGE_LINE.width, b.yellow, QUAY_EDGE_LINE.alpha);
  const stripes = quayHazardStripes();
  b.sections.forEach(([x0, x1], section) => {
    mc.save();
    mc.beginPath();
    mc.rect(px(x0), z0, (x1 - x0) * ppm, bandH);
    mc.clip();
    // Aged traffic yellow base.
    mc.globalAlpha = b.yellowAlpha * MARK_FADE;
    mc.fillStyle = b.yellow;
    mc.fillRect(px(x0), z0, (x1 - x0) * ppm, bandH);
    // Black diagonal stripes (same pure geometry as quayHazardStripes()).
    mc.globalAlpha = b.blackAlpha * MARK_FADE;
    mc.fillStyle = b.black;
    for (const s of stripes) {
      if (s.section !== section) continue;
      mc.beginPath();
      mc.moveTo(px(s.topLeftX), z0);
      mc.lineTo(px(s.topRightX), z0);
      mc.lineTo(px(s.bottomRightX), z1);
      mc.lineTo(px(s.bottomLeftX), z1);
      mc.closePath();
      mc.fill();
    }
    // Scuffed-through patches: remove paint so the wet timber/ground shows.
    mc.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 4; i++) {
      const cx = x0 + 0.4 + rnd() * Math.max(0.2, x1 - x0 - 0.8);
      const cz = b.z0 + 0.08 + rnd() * (bandM - 0.16);
      const rxM = 0.18 + rnd() * 0.36;
      const rzM = 0.07 + rnd() * 0.13;
      mc.save();
      mc.translate(px(cx), pz(cz));
      mc.rotate((rnd() - 0.5) * 0.5);
      mc.scale(rxM * ppm, rzM * ppm);
      const g = mc.createRadialGradient(0, 0, 0.1, 0, 0, 1);
      g.addColorStop(0, `rgba(0,0,0,${(0.5 + rnd() * 0.35).toFixed(2)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      mc.fillStyle = g;
      mc.beginPath();
      mc.arc(0, 0, 1, 0, Math.PI * 2);
      mc.fill();
      mc.restore();
    }
    // A scuffed gutter along the lower edge where boots and tyres cut in.
    mc.strokeStyle = 'rgba(0,0,0,0.55)';
    mc.lineWidth = 2.2;
    mc.beginPath();
    mc.moveTo(px(x0), pz(b.z1 - 0.035));
    mc.lineTo(px(x1), pz(b.z1 - 0.035));
    mc.stroke();
    for (let i = 0; i < 5; i++) {
      const sx = x0 + 0.3 + rnd() * Math.max(0.2, x1 - x0 - 0.6);
      const sz = b.z0 + 0.03 + rnd() * (bandM - 0.06);
      mc.strokeStyle = `rgba(0,0,0,${(0.3 + rnd() * 0.45).toFixed(2)})`;
      mc.lineWidth = 1 + rnd() * 3;
      mc.beginPath();
      mc.moveTo(px(sx), pz(sz));
      mc.lineTo(px(sx + (rnd() - 0.5) * 1.5), pz(sz + (rnd() - 0.5) * 0.38));
      mc.stroke();
    }
    mc.restore();
  });
}

/**
 * Målade trafik- och platsmarkeringar: zebraövergångar över samtliga ringvägar,
 * mittlinjer, körriktningspilar, parkeringsbåsar, lastzon-schablon och
 * kompassrosen framför starten. Ritas på märkningscanvasen innan slitaget.
 */
export function paintHarborMarkings(t: MarkTools): void {
  const { mc, px, pz, ppm, rect, line, label } = t;

  // --- 1. Zebraövergångar över ringvägarna -----------------------------------
  // Södra vägen (körfält längs X): ränder längs Z, upprepade längs X.
  for (const cx of [-26.0, 0, 26.0]) {
    for (let i = -3; i <= 3; i++) rect(cx + i * 1.02 - 0.27, 38.55, cx + i * 1.02 + 0.27, 46.55, CREAM, 0.84);
    rect(cx - 4.5, 46.72, cx - 1.1, 46.98, CREAM, 0.7);
    rect(cx + 1.1, 38.22, cx + 4.5, 38.46, CREAM, 0.7);
  }
  // Östra vägen (körfält längs Z): ränder längs X.
  for (const cz of [16.5, -29.0]) {
    for (let i = -3; i <= 3; i++) rect(39.95, cz + i * 1.0 - 0.25, 46.95, cz + i * 1.0 + 0.25, CREAM, 0.84);
    rect(39.72, cz - 4.7, 39.96, cz - 1.2, CREAM, 0.7);
    rect(46.94, cz + 1.2, 47.18, cz + 4.7, CREAM, 0.7);
  }
  // Västra vägen.
  for (const cz of [-9.9, 21.5]) {
    for (let i = -3; i <= 3; i++) rect(-46.95, cz + i * 1.0 - 0.25, -39.95, cz + i * 1.0 + 0.25, CREAM, 0.84);
    rect(-39.96, cz - 4.7, -39.72, cz - 1.2, CREAM, 0.7);
    rect(-47.18, cz + 1.2, -46.94, cz + 4.7, CREAM, 0.7);
  }
  // Norra kajvägen (asfalt z −44..−39,6).
  for (const cx of [-12.0, 12.0]) {
    for (let i = -3; i <= 3; i++) rect(cx + i * 1.02 - 0.27, -43.55, cx + i * 1.02 + 0.27, -40.05, CREAM, 0.82);
  }

  // --- 2. Mittlinjer och körfaltsmarkeringar ---------------------------------
  const dash = [1.7, 1.5];
  for (const [x0, x1] of [[-38, -31], [-22, -5.5], [5.5, 22], [30, 38]]) line(x0, 43.2, x1, 43.2, 0.15, CREAM, 0.5, dash);
  for (const [z0, z1] of [[-37, -32], [-25, -2], [4, 13], [20, 36]]) {
    line(43.6, z0, 43.6, z1, 0.15, CREAM, 0.46, dash);
    line(-43.6, z0, -43.6, z1, 0.15, CREAM, 0.46, dash);
  }
  for (const [x0, x1] of [[-37, -15], [-8, 8], [15, 37]]) line(x0, -41.7, x1, -41.7, 0.15, CREAM, 0.46, dash);
  // Körriktningspilar (raka) på södra vägen.
  for (const [ax, az, dir] of [[-30, 44.6, 1], [29, 41.6, -1], [16.5, 44.6, 1]] as const) {
    mc.save();
    mc.fillStyle = CREAM;
    mc.globalAlpha = 0.62;
    mc.translate(px(ax), pz(az));
    mc.rotate(dir > 0 ? -Math.PI / 2 : Math.PI / 2);
    mc.fillRect(-0.12 * ppm, 0.25 * ppm, 0.24 * ppm, 1.35 * ppm);
    mc.beginPath();
    mc.moveTo(0, -0.42 * ppm);
    mc.lineTo(-0.42 * ppm, 0.34 * ppm);
    mc.lineTo(0.42 * ppm, 0.34 * ppm);
    mc.closePath();
    mc.fill();
    mc.restore();
  }

  // --- 3. Parkeringsbåsar längs yttermurarna ---------------------------------
  const bay = (x0: number, z0: number, x1: number, z1: number): void => {
    const a = 0.62;
    line(x0, z0, x1, z0, 0.1, CREAM, a);
    line(x0, z1, x1, z1, 0.1, CREAM, a);
    line(x0, z0, x0, z1, 0.1, CREAM, a);
    line(x1, z0, x1, z1, 0.1, CREAM, a);
  };
  bay(45.2, -9.2, 47.1, -3.6);
  bay(45.2, 27.8, 47.1, 33.4);
  bay(-47.1, 2.6, -45.2, 8.2);
  bay(-18.2, 43.7, -13.0, 45.9);
  bay(6.2, 43.7, 11.4, 45.9);
  bay(18.9, 43.7, 24.1, 45.9);
  bay(-27.4, 43.7, -22.2, 45.9);
  label('P', 46.16, -2.8, 0.52, CREAM, 0.74);
  label('P', 46.16, 34.2, 0.52, CREAM, 0.74);
  label('P', -46.16, 9.0, 0.52, CREAM, 0.74);
  label('P', 9.0, 46.6, 0.46, CREAM, 0.7);
  label('P', -25.0, 46.6, 0.46, CREAM, 0.7);
  label('PARKING', 46.26, 11.0, 0.4, CREAM, 0.44, Math.PI / 2, 0.28);
  label('PARKING', 46.26, 24.6, 0.4, CREAM, 0.44, Math.PI / 2, 0.28);
  label('PARKING', -46.26, 15.6, 0.4, CREAM, 0.4, -Math.PI / 2, 0.28);

  // --- 4. Lastzon framför varvet och vid kajen -------------------------------
  mc.save();
  mc.beginPath();
  mc.rect(px(27.4), pz(-21.5), (36.8 - 27.4) * ppm, 1.2 * ppm);
  mc.clip();
  mc.fillStyle = '#c9ad6d';
  mc.globalAlpha = 0.46;
  mc.fillRect(px(27.4), pz(-21.5), 9.4 * ppm, 1.2 * ppm);
  mc.fillStyle = '#25231f';
  for (let sx = px(27.4) - 2.2 * ppm; sx < px(36.8) + 2 * ppm; sx += 1.3 * ppm) {
    mc.beginPath();
    mc.moveTo(sx, pz(-20.3));
    mc.lineTo(sx + 0.62 * ppm, pz(-20.3));
    mc.lineTo(sx + 0.62 * ppm + 1.2 * ppm, pz(-21.5));
    mc.lineTo(sx + 1.2 * ppm, pz(-21.5));
    mc.closePath();
    mc.fill();
  }
  mc.restore();
  label('LOADING ZONE', 32.0, -22.0, 0.48, CREAM, 0.62, 0, 0.18);
  label('LOADING ZONE 02', 0.0, -39.1, 0.48, CREAM, 0.5, 0, 0.18);

  // --- 5. Kompassros i marken framför starten --------------------------------
  {
    const cz = 32.4;
    const R = 2.55;
    mc.save();
    mc.translate(px(0), pz(cz));
    const g = mc.createRadialGradient(0, 0, 0, 0, 0, R * ppm);
    g.addColorStop(0, 'rgba(212,210,198,0.2)');
    g.addColorStop(0.8, 'rgba(192,194,188,0.11)');
    g.addColorStop(1, 'rgba(192,194,188,0)');
    mc.fillStyle = g;
    mc.beginPath();
    mc.arc(0, 0, R * ppm, 0, Math.PI * 2);
    mc.fill();
    mc.strokeStyle = 'rgba(22,30,36,0.62)';
    mc.lineWidth = 0.18 * ppm;
    mc.beginPath();
    mc.arc(0, 0, R * ppm, 0, Math.PI * 2);
    mc.stroke();
    for (const rr of [0.55, 1.2, 2.05]) {
      mc.strokeStyle = 'rgba(26,34,40,0.46)';
      mc.lineWidth = rr === 2.05 ? 2.6 : 1.8;
      mc.beginPath();
      mc.arc(0, 0, rr * ppm, 0, Math.PI * 2);
      mc.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const long = i % 2 === 0;
      const rad = long ? 1.95 : 1.3;
      const w = long ? 0.34 : 0.26;
      mc.save();
      mc.rotate((i / 8) * Math.PI * 2 - Math.PI / 2);
      mc.fillStyle = long ? (i === 0 ? 'rgba(214,144,80,0.76)' : 'rgba(38,44,48,0.62)') : 'rgba(214,212,198,0.62)';
      mc.beginPath();
      mc.moveTo(0, -rad * ppm);
      mc.lineTo(w * ppm, 0);
      mc.lineTo(-w * ppm, 0);
      mc.closePath();
      mc.fill();
      mc.restore();
    }
    mc.fillStyle = 'rgba(214,144,80,0.8)';
    mc.beginPath();
    mc.arc(0, 0, 0.36 * ppm, 0, Math.PI * 2);
    mc.fill();
    mc.fillStyle = 'rgba(224,222,210,0.92)';
    mc.beginPath();
    mc.arc(0, 0, 0.2 * ppm, 0, Math.PI * 2);
    mc.fill();
    mc.restore();
    label('N', 0, cz - 2.95, 0.42, CREAM, 0.8, 0, 0.3);
  }

  // --- 6. Slitet varningsband längs den öppna norra kajkanten (v2) -----------
  paintQuayHazardBand(t, mulberry(521));
}
