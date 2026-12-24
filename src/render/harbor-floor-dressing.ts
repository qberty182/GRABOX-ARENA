import { CREAM, WARM, type MarkTools } from './harbor-floor-tools';

/**
 * Gatans patina och liv: brunnar, dräneringsgaller, uteserveringsmattor,
 * oljefläckar, skidspår, löv, pappersskräp och gatutext. Ritas efter
 * trafikmarkeringarna och slits tillsammans med dem i harbor-floor.
 */
export function paintHarborDressing(t: MarkTools, rnd: () => number): void {
  const { mc, px, pz, ppm, label } = t;

  // --- 1. Brunnar och dräneringsgaller ---------------------------------------
  const manhole = (x: number, z: number, r = 0.42): void => {
    mc.save();
    mc.translate(px(x), pz(z));
    mc.fillStyle = 'rgba(18,22,24,0.66)';
    mc.beginPath();
    mc.arc(0, 0, r * ppm, 0, Math.PI * 2);
    mc.fill();
    mc.strokeStyle = 'rgba(178,186,186,0.3)';
    mc.lineWidth = 2;
    mc.stroke();
    mc.beginPath();
    mc.arc(0, 0, r * 0.68 * ppm, 0, Math.PI * 2);
    mc.stroke();
    mc.strokeStyle = 'rgba(8,10,12,0.56)';
    mc.lineWidth = 2.4;
    for (let i = -2; i <= 2; i++) {
      mc.beginPath();
      mc.moveTo(-r * 0.62 * ppm, i * r * 0.24 * ppm);
      mc.lineTo(r * 0.62 * ppm, i * r * 0.24 * ppm);
      mc.stroke();
    }
    mc.restore();
  };
  for (const [x, z, r] of [[3.8, 30.9, 0.44], [-8.4, 34.0, 0.38], [14.6, 23.4, 0.4], [-22.4, 42.9, 0.46], [43.6, 12.4, 0.44], [-43.5, 1.8, 0.42], [0.8, -28.4, 0.45], [22.6, -43.0, 0.42], [-13.4, 3.6, 0.4], [6.6, 5.6, 0.38], [-36.6, 43.4, 0.4], [34.4, 43.4, 0.4]] as const) {
    manhole(x, z, r);
  }
  const drain = (x: number, z: number, alongX: boolean): void => {
    mc.save();
    mc.fillStyle = 'rgba(16,20,22,0.66)';
    const w = alongX ? 0.72 : 0.3;
    const d = alongX ? 0.3 : 0.72;
    mc.fillRect(px(x - w / 2), pz(z - d / 2), w * ppm, d * ppm);
    mc.strokeStyle = 'rgba(180,188,188,0.28)';
    mc.lineWidth = 1.6;
    for (let i = -2; i <= 2; i++) {
      mc.beginPath();
      if (alongX) {
        mc.moveTo(px(x + i * 0.12), pz(z - 0.12));
        mc.lineTo(px(x + i * 0.12), pz(z + 0.12));
      } else {
        mc.moveTo(px(x - 0.12), pz(z + i * 0.12));
        mc.lineTo(px(x + 0.12), pz(z + i * 0.12));
      }
      mc.stroke();
    }
    mc.restore();
  };
  for (const x of [-17, -8, 6.6, 15.4]) drain(x, 38.34, true);
  for (const z of [-12, 6.2, 24.6]) { drain(46.62, z, false); drain(-46.62, z, false); }
  drain(0, 46.64, true);
  drain(-28.6, 40.1, true);

  // --- 2. Uteserveringarnas rutmönstrade mattor och skyltar -------------------
  const terrace = (x: number, z: number, w: number, d: number): void => {
    mc.save();
    mc.beginPath();
    mc.rect(px(x - w / 2), pz(z - d / 2), w * ppm, d * ppm);
    mc.clip();
    const tile = 0.52;
    for (let ix = 0; ix < Math.ceil(w / tile); ix++) {
      for (let iz = 0; iz < Math.ceil(d / tile); iz++) {
        if ((ix + iz) % 2 === 0) {
          mc.fillStyle = 'rgba(150,122,96,0.28)';
          mc.fillRect(px(x - w / 2 + ix * tile), pz(z - d / 2 + iz * tile), tile * ppm, tile * ppm);
        }
      }
    }
    mc.strokeStyle = 'rgba(198,198,188,0.36)';
    mc.lineWidth = 3;
    mc.strokeRect(px(x - w / 2), pz(z - d / 2), w * ppm, d * ppm);
    mc.restore();
  };
  terrace(-13.9, 31.3, 4.6, 3.8);
  terrace(17.7, 28.6, 4.0, 3.4);
  terrace(4.6, 20.4, 2.2, 2.2);
  label('CAFÉ', -13.9, 29.1, 0.36, WARM, 0.74, 0, 0.26);
  label('ICE CREAM', 17.7, 26.7, 0.33, WARM, 0.74, 0, 0.16);
  label('HARBORFRONT 01', -30.8, 27.2, 0.5, CREAM, 0.34, 0, 0.18);

  // --- 3. Oljefläckar, skidspår, löv och pappersskräp -------------------------
  const stain = (x: number, z: number, r: number, alpha: number): void => {
    const g = mc.createRadialGradient(px(x), pz(z), 0, px(x), pz(z), r * ppm);
    g.addColorStop(0, `rgba(12,16,18,${alpha.toFixed(3)})`);
    g.addColorStop(0.6, `rgba(16,20,22,${(alpha * 0.55).toFixed(3)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mc.fillStyle = g;
    mc.fillRect(px(x - r), pz(z - r), r * 2 * ppm, r * 2 * ppm);
  };
  for (const [x, z, r, a] of [
    [-15.6, 44.2, 1.1, 0.34], [8.6, 44.2, 1.2, 0.34], [21.4, 44.2, 1.4, 0.42], [45.2, -6.4, 1.2, 0.32],
    [40.35, 0.9, 1.1, 0.3], [38.9, 31.0, 1.5, 0.42], [-45.2, 5.4, 1.0, 0.28], [-26.4, -42.0, 1.3, 0.34],
    [14.2, 44.0, 1.4, 0.32], [-18.0, 1.2, 1.2, 0.3], [39.0, 32.4, 1.7, 0.3],
  ] as const) stain(x, z, r, a);
  // Skidspår mot södra övergången.
  mc.save();
  mc.lineCap = 'round';
  for (const [sx, sz, ex, ez] of [[-5.6, 46.2, -3.2, 40.4], [-4.6, 46.4, -2.5, 40.6], [7.2, 39.4, 5.8, 42.8], [8.2, 39.6, 6.8, 43.0], [43.0, 34.0, 41.6, 39.0]] as const) {
    mc.strokeStyle = 'rgba(12,16,18,0.24)';
    mc.lineWidth = 0.2 * ppm;
    mc.beginPath();
    mc.moveTo(px(sx), pz(sz));
    mc.quadraticCurveTo(px((sx + ex) / 2 + 0.5), pz((sz + ez) / 2), px(ex), pz(ez));
    mc.stroke();
  }
  mc.restore();
  // Löv kring planteringar och träd.
  const trees: ReadonlyArray<readonly [number, number]> = [
    [-11.5, 42.2], [11.6, 42.2], [18.8, 36.5], [-35.8, 37.95], [-19.5, -41.2], [19.5, -41.2],
    [-6.8, 15.6], [6.8, 15.6], [-15.0, 6.0], [15.0, 6.0], [-13.8, -16.6], [13.8, -16.6],
    [-21.8, 12.2], [21.6, 12.0], [-31.5, -41.6], [47.0, 18.5], [-47.0, 12.0], [-34.2, -40.2], [47.0, -14.6],
  ];
  // Blöta, nedkylda höstlöv: dova ockra, oliv och rost.
  const leafCols = ['rgba(126,104,56,A)', 'rgba(92,104,58,A)', 'rgba(140,112,62,A)', 'rgba(78,82,52,A)', 'rgba(136,86,52,A)'];
  for (const [tx, tz] of trees) {
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 0.4 + rnd() * 3.4;
      const x = tx + Math.cos(a) * r * 1.25;
      const z = tz + Math.sin(a) * r;
      const col = leafCols[Math.floor(rnd() * leafCols.length)]!.replace('A', (0.35 + rnd() * 0.4).toFixed(2));
      mc.save();
      mc.translate(px(x), pz(z));
      mc.rotate(rnd() * Math.PI);
      mc.fillStyle = col;
      mc.beginPath();
      mc.ellipse(0, 0, (0.055 + rnd() * 0.06) * ppm, (0.026 + rnd() * 0.03) * ppm, 0, 0, Math.PI * 2);
      mc.fill();
      mc.restore();
    }
  }
  // Pappersskräp och fimpar kring bänkar, caféer och barrikader.
  const litter: ReadonlyArray<readonly [number, number]> = [
    [-12.6, 35.0], [-11.0, 36.4], [12.0, 36.0], [10.6, 35.4], [13.8, 34.4], [-14.2, 29.6], [-13.0, 31.6],
    [12.6, 33.4], [6.2, 42.4], [-6.4, 42.3], [-8.8, 41.5], [8.6, 41.6], [10.2, 27.6], [-12.0, 27.2],
    [1.2, 33.0], [-2.4, 25.6], [17.4, 23.6], [-18.6, 23.4], [44.2, 16.0], [-44.0, 14.6], [30.4, 12.6], [-4.2, 5.4],
  ];
  for (const [lx, lz] of litter) {
    for (let i = 0; i < 3; i++) {
      const x = lx + (rnd() - 0.5) * 1.3;
      const z = lz + (rnd() - 0.5) * 1.3;
      mc.save();
      mc.translate(px(x), pz(z));
      mc.rotate(rnd() * Math.PI);
      mc.fillStyle = rnd() < 0.62 ? `rgba(208,208,198,${(0.46 + rnd() * 0.34).toFixed(2)})` : `rgba(164,132,88,${(0.42 + rnd() * 0.28).toFixed(2)})`;
      mc.fillRect(-0.11 * ppm, -0.075 * ppm, (0.18 + rnd() * 0.2) * ppm, (0.12 + rnd() * 0.14) * ppm);
      mc.restore();
    }
  }
  // Gatutext längs ringvägarna.
  label('SOUTH RING ROAD', 34.0, 41.2, 0.34, CREAM, 0.4, 0, 0.26);
  label('QUAY', -42.4, -40.5, 0.5, CREAM, 0.42, Math.PI / 2, 0.3);
}
