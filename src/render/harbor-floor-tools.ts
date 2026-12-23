import type { Ctx } from './paint-kit';

/**
 * Delade ritprimitiv för gatudetaljerna i harbor-floor-extras: koordinater i
 * meter → canvas-pixlar, rektanglar, linjer och spärrad text.
 */
export interface MarkTools {
  readonly mc: Ctx;
  readonly px: (x: number) => number;
  readonly pz: (z: number) => number;
  readonly ppm: number;
  rect(x0: number, z0: number, x1: number, z1: number, color: string, alpha: number): void;
  line(x0: number, z0: number, x1: number, z1: number, w: number, color: string, alpha: number, dash?: number[]): void;
  label(str: string, x: number, z: number, capM: number, color: string, alpha: number, rot?: number, tracking?: number): void;
}

export const CREAM = '#f2ead7';
export const WARM = '#f08a3c';

export function createMarkTools(
  mc: Ctx,
  px: (x: number) => number,
  pz: (z: number) => number,
  ppm: number,
): MarkTools {
  const rect = (x0: number, z0: number, x1: number, z1: number, color: string, alpha: number): void => {
    mc.save();
    mc.globalAlpha = alpha;
    mc.fillStyle = color;
    mc.fillRect(px(x0), pz(z0), px(x1) - px(x0), pz(z1) - pz(z0));
    mc.restore();
  };
  const line = (x0: number, z0: number, x1: number, z1: number, w: number, color: string, alpha: number, dash?: number[]): void => {
    mc.save();
    mc.strokeStyle = color;
    mc.globalAlpha = alpha;
    mc.lineWidth = w * ppm;
    mc.lineCap = 'butt';
    if (dash) mc.setLineDash(dash.map((d) => d * ppm));
    mc.beginPath();
    mc.moveTo(px(x0), pz(z0));
    mc.lineTo(px(x1), pz(z1));
    mc.stroke();
    mc.restore();
  };
  const label = (str: string, x: number, z: number, capM: number, color: string, alpha: number, rot = 0, tracking = 0.22): void => {
    const size = capM * ppm * 1.4;
    mc.save();
    mc.translate(px(x), pz(z));
    mc.rotate(rot);
    mc.font = `900 ${size}px "Bahnschrift","Arial Narrow","Franklin Gothic Medium","Segoe UI",sans-serif`;
    mc.fillStyle = color;
    mc.globalAlpha = alpha;
    mc.textBaseline = 'middle';
    mc.textAlign = 'left';
    const chars = [...str];
    const gap = size * tracking;
    const widths = chars.map((ch) => mc.measureText(ch).width);
    let cx = -(widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2;
    chars.forEach((ch, i) => {
      mc.fillText(ch, cx, 0);
      cx += widths[i]! + gap;
    });
    mc.restore();
  };
  return { mc, px, pz, ppm, rect, line, label };
}
