import { blotches, bolt, ctx2d, makeCanvas, makeGrainTile, mulberry, scratches, speckle } from './paint-kit';

/**
 * Canvas-texturer för overcast-props utöver varningsskyltarna: elskåpets
 * lucka, tjärat tågvirke, blött trä och slitna livbojar. Inga externa assets.
 */

const DISPLAY = '"Bahnschrift","Arial Narrow","Franklin Gothic Medium","Segoe UI",sans-serif';
const MONO = '"Consolas","Courier New",monospace';

/** Elskåpets lucka: galvaniserad grågrön plåt, galler, varningsdekal och rost. */
export function paintCabinetFace(): HTMLCanvasElement {
  const W = 256;
  const H = 384;
  const canvas = makeCanvas(W, H);
  const ctx = ctx2d(canvas);
  const rnd = mulberry(912);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#56656a');
  g.addColorStop(0.5, '#46545a');
  g.addColorStop(1, '#333f44');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Luckans falsar och skarvar.
  ctx.strokeStyle = 'rgba(14,18,20,0.72)';
  ctx.lineWidth = 6;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.strokeStyle = 'rgba(196,210,214,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(13, 13, W - 26, H - 26);
  // Ventilationsgaller överst.
  ctx.fillStyle = 'rgba(12,16,18,0.72)';
  ctx.fillRect(36, 34, W - 72, 68);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(132,148,152,0.5)' : 'rgba(8,11,12,0.8)';
    ctx.fillRect(44, 41 + i * 8.5, W - 88, 4);
  }
  // Varningsdekal: gul triangel med blixt + texten HIGH VOLTAGE.
  ctx.fillStyle = '#d9b046';
  ctx.beginPath();
  ctx.moveTo(72, 128);
  ctx.lineTo(120, 198);
  ctx.lineTo(24, 198);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1a1d1f';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#1a1d1f';
  ctx.beginPath();
  ctx.moveTo(74, 148);
  ctx.lineTo(58, 174);
  ctx.lineTo(70, 174);
  ctx.lineTo(62, 192);
  ctx.lineTo(86, 164);
  ctx.lineTo(73, 164);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e7dfcb';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 22px ${DISPLAY}`;
  ctx.fillText('HIGH VOLTAGE', 132, 152);
  ctx.font = `700 16px ${MONO}`;
  ctx.fillStyle = '#d8b46a';
  ctx.fillText('400 V · 50 Hz', 132, 180);
  ctx.fillStyle = 'rgba(228,224,210,0.72)';
  ctx.font = `700 17px ${MONO}`;
  ctx.fillText('HV-02', 34, 240);
  ctx.fillText('ISOLATE', 34, 262);
  ctx.fillText('BEFORE', 34, 284);
  ctx.fillText('SERVICE', 34, 306);
  // Rostränder från nederkant och bultar.
  blotches(ctx, rnd, 12, W, H, 'rgba(112,58,28,A)', 0.42, 46);
  ctx.fillStyle = 'rgba(52,28,14,0.28)';
  ctx.fillRect(0, H - 34, W, 34);
  scratches(ctx, rnd, 36, W, H, 'rgba(236,232,216,0.16)', 'rgba(8,9,10,0.32)');
  for (const [bx, by] of [[26, 26], [W - 26, 26], [26, H - 28], [W - 26, H - 28]] as const) bolt(ctx, bx, by, 6);
  speckle(ctx, rnd, 160, W, H, 'rgba(238,230,210,0.18)', 'rgba(12,10,8,0.28)');
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = ctx.createPattern(makeGrainTile(128, 77), 'repeat') ?? '#ccc';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

/** Tjärat, vått tågvirke: tvinnade diagonala strängar (tilebar 64×64). */
export function paintRope(): HTMLCanvasElement {
  const S = 64;
  const canvas = makeCanvas(S, S);
  const ctx = ctx2d(canvas);
  const rnd = mulberry(331);
  ctx.fillStyle = '#4f4130';
  ctx.fillRect(0, 0, S, S);
  for (let k = -S; k < S * 2; k += 16) {
    ctx.strokeStyle = '#7d6846';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + S, S);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(26,20,14,0.72)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(k + 7, 0);
    ctx.lineTo(k + 7 + S, S);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(168,144,102,0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(k + 2, 0);
    ctx.lineTo(k + 2 + S, S);
    ctx.stroke();
  }
  // Tvärgående fiber så att strängarna läser som tvinnat rep.
  for (let y = 4; y < S; y += 8) {
    ctx.strokeStyle = 'rgba(22,17,12,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(S, y);
    ctx.stroke();
  }
  speckle(ctx, rnd, 70, S, S, 'rgba(206,182,132,0.2)', 'rgba(16,12,8,0.34)');
  return canvas;
}

/** Blött, mörkt trä till pallar och lastlådor. */
export function paintWetWood(): HTMLCanvasElement {
  const S = 128;
  const canvas = makeCanvas(S, S);
  const ctx = ctx2d(canvas);
  const rnd = mulberry(552);
  ctx.fillStyle = '#5a4a3b';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 46; i++) {
    const x = rnd() * S;
    ctx.strokeStyle = rnd() < 0.55 ? 'rgba(38,30,23,0.42)' : 'rgba(140,116,86,0.34)';
    ctx.lineWidth = 0.8 + rnd() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rnd() - 0.5) * 12, S * 0.33, x + (rnd() - 0.5) * 14, S * 0.66, x + (rnd() - 0.5) * 8, S);
    ctx.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const x = 20 + rnd() * 88;
    const y = 20 + rnd() * 88;
    ctx.strokeStyle = 'rgba(30,24,18,0.55)';
    ctx.lineWidth = 2.4;
    for (let r = 3; r <= 8; r += 2.5) {
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 1.7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  blotches(ctx, rnd, 8, S, S, 'rgba(22,18,14,A)', 0.42, 34);
  speckle(ctx, rnd, 90, S, S, 'rgba(206,190,160,0.16)', 'rgba(14,12,10,0.34)');
  return canvas;
}

/** Sliten livboj: orange/vita band med grå smuts (u löper runt ringen). */
export function paintLifebuoy(): HTMLCanvasElement {
  const W = 160;
  const H = 32;
  const canvas = makeCanvas(W, H);
  const ctx = ctx2d(canvas);
  const rnd = mulberry(633);
  ctx.fillStyle = '#bd5c2e';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#d8cfb8' : '#b6562b';
    ctx.fillRect(i * 40, 0, 40, H);
  }
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#d9d0ba';
    ctx.fillRect(i * 40 + 13, 0, 14, H);
  }
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(14,12,10,0.34)');
  g.addColorStop(0.45, 'rgba(14,12,10,0)');
  g.addColorStop(1, 'rgba(14,12,10,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  blotches(ctx, rnd, 9, W, H, 'rgba(38,28,18,A)', 0.34, 20);
  speckle(ctx, rnd, 60, W, H, 'rgba(240,232,210,0.18)', 'rgba(16,12,10,0.3)');
  return canvas;
}
