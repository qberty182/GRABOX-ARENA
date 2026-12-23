import { el, setTestId } from './dom-util';

const SIDES = ['l', 'r', 'u', 'd'] as const;
const MIL_LEVELS = [2, 3] as const;

/**
 * RX-7:ans HUD-kikarsikte: glaslins, metallisk ring, duplex-hårkors med
 * tick + två nivåer mil-dots och en tydlig mittpunkt. Ren DOM (inga bilder,
 * inga filter) så overlayn är billig att composita varje bildruta.
 * Synligheten ägs av hud-view (.hidden); crosshairen döljs där.
 */
export function buildScope(doc: Document): HTMLElement {
  const scope = setTestId(el(doc, 'div', 'scope'), 'scope-overlay');
  scope.hidden = true;
  scope.setAttribute('aria-hidden', 'true');

  const lens = el(doc, 'span', 'scope__lens');
  const ring = el(doc, 'span', 'scope__ring');
  const reticle = el(doc, 'span', 'scope__reticle');
  reticle.setAttribute('aria-hidden', 'true');
  reticle.append(
    el(doc, 'span', 'scope__line scope__line--h'),
    el(doc, 'span', 'scope__line scope__line--v'),
  );
  for (const side of SIDES) {
    reticle.append(el(doc, 'span', `scope__post scope__post--${side}`));
  }
  for (const side of SIDES) {
    reticle.append(el(doc, 'span', `scope__tick scope__tick--${side}`));
  }
  for (const level of MIL_LEVELS) {
    for (const side of SIDES) {
      reticle.append(el(doc, 'span', `scope__mil scope__mil--${side} scope__mil--${level}`));
    }
  }
  reticle.append(el(doc, 'span', 'scope__dot'));

  scope.append(lens, reticle, ring);
  return scope;
}
