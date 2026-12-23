/** Delade DOM-byggstenar för UI-lagret. Endast createElement/textContent – ingen innerHTML. */

export type Tag = keyof HTMLElementTagNameMap;

export function el<K extends Tag>(
  doc: Document,
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function setTestId<T extends HTMLElement>(node: T, id: string): T {
  node.setAttribute('data-testid', id);
  return node;
}

export function decorative<T extends HTMLElement>(node: T): T {
  node.setAttribute('aria-hidden', 'true');
  return node;
}

export interface ControlItem {
  /** En eller flera tangenter; varje tangent ritas som en egen kapsel. */
  keys: readonly string[];
  label: string;
  /** Valfri liten förtydligande text efter kapslarna, t.ex. "/ scroll". */
  trailing?: string;
}

/** Bygger en kontrollguide med taktila tangentbordskapslar. */
export function buildControlList(
  doc: Document,
  items: readonly ControlItem[],
  className: string,
): HTMLUListElement {
  const list = el(doc, 'ul', className);
  for (const item of items) {
    const row = el(doc, 'li', `${className}__item`);
    const keys = el(doc, 'span', 'keys');
    for (const key of item.keys) keys.append(el(doc, 'kbd', undefined, key));
    if (item.trailing) keys.append(el(doc, 'span', 'keys__alt', item.trailing));
    row.append(keys, el(doc, 'span', `${className}__label`, item.label));
    list.append(row);
  }
  return list;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Liten skall-ikon som markerar huvudskott i killflödet. Ren vektor, inga bildfiler. */
export function headshotIcon(doc: Document): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('class', 'icon icon--headshot');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = doc.createElementNS(SVG_NS, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('fill-rule', 'evenodd');
  path.setAttribute('clip-rule', 'evenodd');
  path.setAttribute(
    'd',
    'M8 1.1c-3.2 0-5.5 2.2-5.5 5.1 0 1.6.7 2.9 1.9 3.7v2.5c0 .5.4.9.9.9h.8v1.2c0 .5.4.9.9.9h1.9c.5 0 .9-.4.9-.9v-1.2h.8c.5 0 .9-.4.9-.9v-2.5c1.2-.8 1.9-2.1 1.9-3.7 0-2.9-2.3-5.1-5.4-5.1ZM6.1 5.2a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9Zm3.8 0a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9ZM8 8.6l-1 1.8h2L8 8.6Z',
  );
  svg.append(path);
  return svg;
}
