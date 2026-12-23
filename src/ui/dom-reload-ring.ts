import { el, setTestId } from './dom-util';

/**
 * Laddningsindikatorn vid siktet: en ring runt crosshair som fylls med
 * reloadProgress, med etikett och procent. Byggs med DOM/SVG-API och är
 * dekorativ för skärmläsare via role="progressbar" + aria-valuenow.
 * "KLAR"-kvittensen är ett separat element så att ringen kan försvinna direkt.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Radie i viewBox-enheter (120 × 120). Matchas av CSS:ens storlek. */
const RING_RADIUS = 46;

/** Omkretsen för den fyllningsbara bågen; hud-view räknar om den till dash-offset. */
export const RELOAD_RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export interface ReloadRingRefs {
  reloadRing: HTMLElement;
  reloadRingFill: SVGCircleElement;
  reloadRingLabel: HTMLElement;
  reloadRingValue: HTMLElement;
  reloadComplete: HTMLElement;
}

function circle(doc: Document, className: string, radius: number): SVGCircleElement {
  const node = doc.createElementNS(SVG_NS, 'circle');
  node.setAttribute('class', className);
  node.setAttribute('cx', '60');
  node.setAttribute('cy', '60');
  node.setAttribute('r', String(radius));
  node.setAttribute('fill', 'none');
  return node;
}

export function buildReloadRing(doc: Document): ReloadRingRefs {
  const ring = setTestId(el(doc, 'div', 'reload-ring'), 'reload-ring');
  ring.hidden = true;
  ring.setAttribute('role', 'progressbar');
  ring.setAttribute('aria-label', 'Omladdning');
  ring.setAttribute('aria-valuemin', '0');
  ring.setAttribute('aria-valuemax', '100');
  ring.setAttribute('aria-valuenow', '0');
  ring.setAttribute('aria-valuetext', 'Omladdning 0 procent');
  ring.dataset.progress = '0';

  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'reload-ring__dial');
  svg.setAttribute('viewBox', '0 0 120 120');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const halo = doc.createElementNS(SVG_NS, 'circle');
  halo.setAttribute('class', 'reload-ring__halo');
  halo.setAttribute('cx', '60');
  halo.setAttribute('cy', '60');
  halo.setAttribute('r', '56');
  const outer = circle(doc, 'reload-ring__outer', 52);
  const track = circle(doc, 'reload-ring__track', RING_RADIUS);
  const inner = circle(doc, 'reload-ring__inner', 36);

  const fill = circle(doc, 'reload-ring__fill', RING_RADIUS);
  fill.setAttribute('data-testid', 'reload-ring-fill');
  fill.style.strokeDasharray = `${RELOAD_RING_CIRCUMFERENCE.toFixed(2)} ${RELOAD_RING_CIRCUMFERENCE.toFixed(2)}`;
  fill.style.strokeDashoffset = RELOAD_RING_CIRCUMFERENCE.toFixed(2);
  svg.append(halo, outer, track, inner, fill);

  const info = el(doc, 'div', 'reload-ring__info');
  const label = setTestId(el(doc, 'span', 'reload-ring__label', 'LADDAR OM'), 'reload-ring-label');
  const value = setTestId(el(doc, 'span', 'reload-ring__value', '0 %'), 'reload-ring-value');
  value.setAttribute('aria-hidden', 'true');
  info.append(label, value);

  ring.append(svg, info);

  const complete = setTestId(el(doc, 'div', 'reload-complete', 'KLAR'), 'reload-complete');
  complete.hidden = true;
  complete.setAttribute('aria-hidden', 'true');

  return {
    reloadRing: ring,
    reloadRingFill: fill,
    reloadRingLabel: label,
    reloadRingValue: value,
    reloadComplete: complete,
  };
}
