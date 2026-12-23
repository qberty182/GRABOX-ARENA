import { buildHud, type HudRefs } from './dom-hud';
import { buildOverlay, type OverlayRefs } from './dom-overlay';
import { el } from './dom-util';

export type UiRefs = HudRefs & OverlayRefs & { wrapper: HTMLDivElement };

/**
 * Bygger hela UI-trädet: HUD (som bara syns i playing) och överlägget
 * (meny/paus/slut). All copy och alla test-id:n bor i dom-*.ts.
 */
export function buildUi(doc: Document): UiRefs {
  const wrapper = el(doc, 'div', 'gb-ui');
  wrapper.dataset.phase = 'menu';
  const hud = buildHud(doc);
  const overlay = buildOverlay(doc);
  wrapper.append(hud.hud, overlay.overlay);
  return { wrapper, ...overlay, ...hud };
}
