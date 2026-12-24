import {
  blotches,
  ctx2d,
  makeCanvas,
  makeGrainTile,
  mulberry,
  noiseBase,
  rivet,
  scratches,
  seam,
  speckle,
} from './paint-kit';

/**
 * Tileable surface textures (albedo). The map builder scales each box's UVs to
 * world metres, so one shared material covers every wall / crate / beam.
 *
 * Övercast-pass: alla reservytor är nedkylda, regnfläckiga och slitna så att de
 * läser som mulen nordisk hamn redan innan Poly Havens CC0-kartor laddats in
 * (och om en fil skulle saknas). Rost, fuktstråk och kalla grå toner delas med
 * shader-lagret i wet-materials.ts.
 */

/** Concrete with formwork seams, tie holes, damp runs, rust drips and fine grain. Tile ≈ 3.2 m. */
export function paintConcrete(): HTMLCanvasElement {
  const S = 512;
  const c = noiseBase(S, 11, [148, 154, 156], 0.46, 3);
  const ctx = ctx2d(c);
  const rnd = mulberry(101);
  blotches(ctx, rnd, 18, S, S, 'rgba(34,43,48,A)', 0.24, 160);
  blotches(ctx, rnd, 12, S, S, 'rgba(76,90,96,A)', 0.18, 140);
  blotches(ctx, rnd, 10, S, S, 'rgba(208,214,214,A)', 0.12, 130);
  blotches(ctx, rnd, 6, S, S, 'rgba(112,74,46,A)', 0.11, 80);
  // Regnvatten som rinner nedför väggen: mörka, kalla stråk med en rostig ton ibland.
  for (let i = 0; i < 14; i++) {
    const x = rnd() * S;
    const len = 90 + rnd() * 230;
    const y = rnd() * 170;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    const rusty = i % 5 === 0;
    g.addColorStop(0, rusty ? 'rgba(120,72,42,0.2)' : 'rgba(28,38,44,0.22)');
    g.addColorStop(1, rusty ? 'rgba(120,72,42,0)' : 'rgba(28,38,44,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 4 + rnd() * 15, len);
  }
  for (const p of [0, 256]) {
    seam(ctx, 0, p, S, p);
    seam(ctx, p, 0, p, S);
  }
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const x = 64 + gx * 128 + (gy % 2) * 8;
      const y = 128 + gy * 96;
      ctx.fillStyle = 'rgba(18,24,28,0.5)';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(196,202,204,0.24)';
      ctx.beginPath();
      ctx.arc(x - 1, y - 1, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Rost-/fuktstråk under varje formhål.
      const g = ctx.createLinearGradient(0, y, 0, y + 46 + rnd() * 60);
      g.addColorStop(0, 'rgba(102,64,38,0.2)');
      g.addColorStop(1, 'rgba(102,64,38,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 2, y, 4 + rnd() * 5, 70 + rnd() * 40);
    }
  }
  scratches(ctx, rnd, 32, S, S, 'rgba(214,220,220,0.12)', 'rgba(14,18,20,0.2)');
  speckle(ctx, rnd, 460, S, S, 'rgba(224,230,230,0.2)', 'rgba(18,22,24,0.28)');
  return c;
}

/** Painted steel cladding with ribs, panel seams, rivets, rust runs and grime. Tile ≈ 2.4 m. */
export function paintDarkPanels(): HTMLCanvasElement {
  const S = 512;
  const c = noiseBase(S, 23, [122, 130, 136], 0.34, 2);
  const ctx = ctx2d(c);
  const rnd = mulberry(202);
  blotches(ctx, rnd, 14, S, S, 'rgba(12,18,24,A)', 0.28, 140);
  blotches(ctx, rnd, 9, S, S, 'rgba(174,184,188,A)', 0.1, 120);
  blotches(ctx, rnd, 8, S, S, 'rgba(136,82,46,A)', 0.18, 90);
  for (const p of [0, 256]) {
    seam(ctx, 0, p, S, p);
    seam(ctx, p, 0, p, S);
  }
  for (const x of [64, 128, 192, 320, 384, 448]) {
    ctx.fillStyle = 'rgba(8,12,15,0.2)';
    ctx.fillRect(x, 0, 3, S);
    ctx.fillStyle = 'rgba(214,222,226,0.1)';
    ctx.fillRect(x + 3, 0, 2, S);
  }
  for (let i = 0; i < 8; i++) {
    const p = 32 + i * 64;
    rivet(ctx, p, 20, 3.2);
    rivet(ctx, p, 236, 3.2);
    rivet(ctx, p, 276, 3.2);
    rivet(ctx, p, 492, 3.2);
    rivet(ctx, 20, p, 3.2);
    rivet(ctx, 236, p, 3.2);
    rivet(ctx, 276, p, 3.2);
    rivet(ctx, 492, p, 3.2);
  }
  // Rost- och regnränder under skruvraderna.
  for (let i = 0; i < 12; i++) {
    const x = 24 + rnd() * 464;
    const y = rnd() < 0.5 ? 22 : 278;
    const len = 40 + rnd() * 90;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, i % 3 === 0 ? 'rgba(142,84,44,0.34)' : 'rgba(16,24,30,0.34)');
    g.addColorStop(1, 'rgba(16,24,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 2.5 + rnd() * 5, len);
  }
  scratches(ctx, rnd, 40, S, S, 'rgba(214,220,222,0.12)', 'rgba(6,8,10,0.26)');
  speckle(ctx, rnd, 300, S, S, 'rgba(226,234,236,0.16)', 'rgba(10,12,14,0.26)');
  return c;
}

/** Brushed galvanised steel with seams, rivets, water spots and rust blooms. Tile ≈ 2.0 m. */
export function paintMetal(): HTMLCanvasElement {
  const S = 512;
  const c = noiseBase(S, 37, [150, 158, 164], 0.24, 2);
  const ctx = ctx2d(c);
  const rnd = mulberry(303);
  for (let i = 0; i < 220; i++) {
    const y = rnd() * S;
    const a = (0.03 + rnd() * 0.08).toFixed(3);
    ctx.fillStyle = rnd() < 0.5 ? `rgba(244,250,252,${a})` : `rgba(14,20,26,${a})`;
    ctx.fillRect(0, y, S, 1 + rnd() * 1.5);
  }
  blotches(ctx, rnd, 10, S, S, 'rgba(28,38,46,A)', 0.2, 130);
  blotches(ctx, rnd, 8, S, S, 'rgba(130,80,46,A)', 0.16, 90);
  for (const p of [0, 256]) {
    seam(ctx, 0, p, S, p);
    seam(ctx, p, 0, p, S);
  }
  for (let i = 0; i < 8; i++) {
    const p = 32 + i * 64;
    rivet(ctx, p, 22, 3);
    rivet(ctx, p, 234, 3);
    rivet(ctx, p, 278, 3);
    rivet(ctx, p, 490, 3);
    rivet(ctx, 22, p, 3);
    rivet(ctx, 234, p, 3);
    rivet(ctx, 278, p, 3);
    rivet(ctx, 490, p, 3);
  }
  for (let i = 0; i < 9; i++) {
    const x = 30 + rnd() * 450;
    const y = rnd() * 200;
    const g = ctx.createLinearGradient(0, y, 0, y + 120);
    g.addColorStop(0, 'rgba(22,32,38,0.28)');
    g.addColorStop(1, 'rgba(22,32,38,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 3 + rnd() * 8, 100 + rnd() * 70);
  }
  scratches(ctx, rnd, 36, S, S, 'rgba(246,250,252,0.2)', 'rgba(14,18,22,0.22)');
  speckle(ctx, rnd, 220, S, S, 'rgba(238,244,246,0.2)', 'rgba(14,18,22,0.24)');
  return c;
}

/** Dark bar grating with cold steel bars and rust in the joints. Tile ≈ 1.2 m. */
export function paintGrate(): HTMLCanvasElement {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = ctx2d(c);
  ctx.fillStyle = '#1b2125';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 32) {
    const g = ctx.createLinearGradient(0, y + 8, 0, y + 23);
    g.addColorStop(0, '#a4afb5');
    g.addColorStop(0.45, '#68757d');
    g.addColorStop(1, '#2c3439');
    ctx.fillStyle = g;
    ctx.fillRect(0, y + 8, S, 15);
  }
  for (let x = 0; x < S; x += 64) {
    const g = ctx.createLinearGradient(x + 20, 0, x + 36, 0);
    g.addColorStop(0, '#85929a');
    g.addColorStop(0.5, '#4f5b62');
    g.addColorStop(1, '#22292d');
    ctx.fillStyle = g;
    ctx.fillRect(x + 20, 0, 16, S);
  }
  const rnd = mulberry(404);
  blotches(ctx, rnd, 10, S, S, 'rgba(8,10,12,A)', 0.34, 100);
  blotches(ctx, rnd, 8, S, S, 'rgba(128,72,38,A)', 0.26, 80);
  scratches(ctx, rnd, 28, S, S, 'rgba(226,234,238,0.14)', 'rgba(0,0,0,0.32)');
  speckle(ctx, rnd, 160, S, S, 'rgba(210,220,226,0.14)', 'rgba(8,10,12,0.3)');
  return c;
}

/** Faded, chipped amber/charcoal hazard stripes with rust scuffs. Tile ≈ 1.0 m. */
export function paintHazard(): HTMLCanvasElement {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = ctx2d(c);
  // Blekta, avmättade varningsfärger (inte lysande orange).
  ctx.fillStyle = '#b57f48';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#23272a';
  for (let i = -2; i < 9; i++) {
    const x = i * 128;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 66, 0);
    ctx.lineTo(x + 66 + S, S);
    ctx.lineTo(x + S, S);
    ctx.closePath();
    ctx.fill();
  }
  const rnd = mulberry(505);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(makeGrainTile(256, 12), 'repeat') ?? '#ccc';
  ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = 'source-over';
  blotches(ctx, rnd, 16, S, S, 'rgba(22,26,28,A)', 0.36, 100);
  blotches(ctx, rnd, 8, S, S, 'rgba(104,60,34,A)', 0.2, 80);
  blotches(ctx, rnd, 8, S, S, 'rgba(198,204,202,A)', 0.14, 70);
  // Avflagnad färg: underlaget (kall stålgrå plåt) tittar fram i oregelbundna flisor.
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const rx = 4 + rnd() * 20;
    const ry = 2 + rnd() * 9;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * Math.PI);
    ctx.fillStyle = `rgba(54,62,68,${(0.34 + rnd() * 0.34).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  scratches(ctx, rnd, 46, S, S, 'rgba(230,228,216,0.18)', 'rgba(10,12,12,0.36)');
  speckle(ctx, rnd, 400, S, S, 'rgba(226,222,208,0.24)', 'rgba(16,16,16,0.36)');
  return c;
}
