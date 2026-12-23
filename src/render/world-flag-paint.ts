import * as THREE from 'three';
import { ctx2d, makeCanvas, mulberry } from './paint-kit';

/**
 * Procedurellt målade tygflaggor: svensk flagga, hamnens egen kompassflagga
 * och GRÅBOX svansflagga. Inga externa bildfiler – allt ritas på canvas och
 * blir CanvasTextures med rätt färgrymd.
 */

const DISPLAY = '"Bahnschrift","Arial Narrow","Franklin Gothic Medium","Segoe UI",sans-serif';

function weave(ctx: CanvasRenderingContext2D, W: number, H: number, rnd: () => number): void {
  for (let i = 0; i < 26; i++) {
    const y = rnd() * H;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(0, y, W, 1 + rnd() * 2.4);
  }
  for (let i = 0; i < 14; i++) {
    const x = rnd() * W;
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, 0, 1 + rnd() * 2, H);
  }
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(255,244,214,0.16)');
  g.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(12,16,22,0.24)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** Svensk flagga med slitage och veck (sRGB-canvas). */
function paintSweden(): HTMLCanvasElement {
  const W = 512;
  const H = 320;
  const c = makeCanvas(W, H);
  const ctx = ctx2d(c);
  const rnd = mulberry(41);
  ctx.fillStyle = '#1d5da8';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f3c62e';
  ctx.fillRect(W * 0.28, 0, W * 0.13, H);
  ctx.fillRect(0, H * 0.42, W, H * 0.16);
  weave(ctx, W, H, rnd);
  ctx.fillStyle = 'rgba(246,240,222,0.8)';
  ctx.fillRect(0, 0, W * 0.035, H);
  return c;
}

/** Hamnens egen flagga: mörkblå med vågor och orange kompass. */
function paintHarbor(): HTMLCanvasElement {
  const W = 512;
  const H = 320;
  const c = makeCanvas(W, H);
  const ctx = ctx2d(c);
  const rnd = mulberry(77);
  ctx.fillStyle = '#1c466f';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#efe8d6';
  for (let i = 0; i < 3; i++) {
    const y = H * (0.66 + i * 0.075);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.055 + i * 1.3) * 9);
    ctx.lineTo(W, y + 13);
    for (let x = W; x >= 0; x -= 16) ctx.lineTo(x, y + 13 + Math.sin(x * 0.055 + i * 1.3) * 9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.save();
  ctx.translate(W * 0.3, H * 0.4);
  ctx.fillStyle = '#ef8d3b';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.lineTo(13, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#efe8d6';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#efe8d6';
  const flagLabel = 'HARBOR 01';
  const labelX = W * 0.5;
  const maxLabelW = W - labelX - W * 0.045;
  let labelSize = 64;
  ctx.font = `900 ${labelSize}px ${DISPLAY}`;
  const labelW = ctx.measureText(flagLabel).width;
  if (labelW > maxLabelW) labelSize = Math.floor(labelSize * (maxLabelW / labelW));
  ctx.font = `900 ${labelSize}px ${DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(flagLabel, labelX, H * 0.36);
  weave(ctx, W, H, rnd);
  ctx.fillStyle = 'rgba(246,240,222,0.8)';
  ctx.fillRect(0, 0, W * 0.035, H);
  return c;
}

/** GRÅBOX-svansflagga (genomskinlig svalstjärt, alpha-test). */
function paintGox(): HTMLCanvasElement {
  const W = 512;
  const H = 256;
  const c = makeCanvas(W, H);
  const ctx = ctx2d(c);
  const rnd = mulberry(13);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W * 0.8, H * 0.5);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#1c2126';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f08a3c';
  ctx.fillRect(0, 0, W, H * 0.075);
  ctx.fillRect(0, H * 0.925, W, H * 0.075);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W * 0.075, H);
  ctx.clip();
  for (let i = -6; i < 14; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f08a3c' : '#1c2126';
    ctx.beginPath();
    ctx.moveTo(0, i * 34);
    ctx.lineTo(W * 0.075, i * 34 - 22);
    ctx.lineTo(W * 0.075, i * 34 + 12);
    ctx.lineTo(0, i * 34 + 34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#f5efdf';
  ctx.font = `900 92px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GRÅBOX', W * 0.47, H * 0.47);
  ctx.fillStyle = '#f08a3c';
  ctx.font = `700 26px ${DISPLAY}`;
  ctx.fillText('HARBORFRONT · 01', W * 0.44, H * 0.76);
  weave(ctx, W, H, rnd);
  ctx.restore();
  return c;
}

/** Skapa en flaggtextur för 'se' | 'gox' | 'harbor'. */
export function flagTexture(kind: string): THREE.CanvasTexture {
  const canvas = kind === 'se' ? paintSweden() : kind === 'gox' ? paintGox() : paintHarbor();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
