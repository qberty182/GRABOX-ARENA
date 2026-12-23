/** Text layout helpers shared by the painted sign plates and crate faces. */

export const CREAM = '#f5eee0';
export const AMBER = '#f6b463';
const ORANGE = '#ff9a52';
export const SUB = '#e2b88d';
export const DISPLAY = '"Bahnschrift","Arial Narrow","Franklin Gothic Medium","Segoe UI",sans-serif';
export const MONO = '"Consolas","Cascadia Mono","Courier New",monospace';

interface LineOpts {
  size: number;
  weight: number;
  family: string;
  trackingEm: number;
  color: string;
  align: 'left' | 'center';
  maxWidth: number;
  baseline?: CanvasTextBaseline;
}

function measure(ctx: CanvasRenderingContext2D, chars: string[], size: number, o: LineOpts): number {
  ctx.font = `${o.weight} ${size}px ${o.family}`;
  const gap = size * o.trackingEm;
  return chars.reduce((sum, ch) => sum + ctx.measureText(ch).width + gap, -gap);
}

/** Single-colour tracked text, auto-shrunk to fit `maxWidth` (keeps the plate tidy). */
export function drawLine(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, o: LineOpts): void {
  const chars = [...text];
  let size = o.size;
  let width = measure(ctx, chars, size, o);
  if (width > o.maxWidth) {
    size *= o.maxWidth / width;
    width = measure(ctx, chars, size, o);
  }
  ctx.font = `${o.weight} ${size}px ${o.family}`;
  ctx.fillStyle = o.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = o.baseline ?? 'alphabetic';
  const gap = size * o.trackingEm;
  let cx = o.align === 'center' ? x - width / 2 : x;
  for (const ch of chars) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + gap;
  }
}

/** Multi-colour banner title: tokens alternate cream / orange, e.g. "ARENA 01". */
export function drawTitle(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, size: number, maxWidth: number): void {
  const tokens = text.split(' ').filter(Boolean);
  const colors = [CREAM, ORANGE, CREAM, ORANGE];
  const tracking = 0.055;
  const sizeFit = (s: number): { widths: number[]; space: number; total: number } => {
    ctx.font = `900 ${s}px ${DISPLAY}`;
    const widths = tokens.map((t) =>
      measure(ctx, [...t], s, { size: s, weight: 900, family: DISPLAY, trackingEm: tracking, color: CREAM, align: 'left', maxWidth }),
    );
    const space = s * 0.34;
    const total = widths.reduce((a, b) => a + b, 0) + space * (tokens.length - 1);
    return { widths, space, total };
  };
  let s = size;
  let m = sizeFit(s);
  if (m.total > maxWidth) {
    s *= maxWidth / m.total;
    m = sizeFit(s);
  }
  let x = cx - m.total / 2;
  tokens.forEach((token, i) => {
    const color = colors[i % colors.length];
    drawLine(ctx, token, x, y, {
      size: s,
      weight: 900,
      family: DISPLAY,
      trackingEm: tracking,
      color,
      align: 'left',
      maxWidth: m.widths[i] + 1,
    });
    ctx.save();
    ctx.font = `900 ${s}px ${DISPLAY}`;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    let px = x;
    const gap = s * tracking;
    for (const ch of token) {
      // Soft drop shadow baked under the glyph for a printed, raised look.
      ctx.fillStyle = 'rgba(5,6,7,0.5)';
      ctx.fillText(ch, px + s * 0.018, y + s * 0.024);
      ctx.fillStyle = color;
      ctx.fillText(ch, px, y);
      px += ctx.measureText(ch).width + gap;
    }
    ctx.restore();
    x += m.widths[i] + m.space;
  });
}
