/* GRÅBOX — HUD-paneler: hälsa, vapen/ammo och dödsöverlägg. */

import { el, setTestId } from './dom-util';

export function buildHealth(doc: Document): {
  panel: HTMLElement;
  value: HTMLElement;
  max: HTMLElement;
  fill: HTMLElement;
  bar: HTMLElement;
  state: HTMLElement;
} {
  const panel = setTestId(el(doc, 'section', 'hud__panel health'), 'health');
  panel.setAttribute('aria-label', 'Health');
  const head = el(doc, 'div', 'health__head');
  const cross = el(doc, 'span', 'health__cross');
  cross.setAttribute('aria-hidden', 'true');
  const state = setTestId(el(doc, 'span', 'health__state', 'STABLE'), 'health-state');
  head.append(cross, el(doc, 'span', 'health__label', 'HEALTH'), state);
  const row = el(doc, 'div', 'health__row');
  const value = setTestId(el(doc, 'span', 'health__value', '100'), 'health-value');
  const max = setTestId(el(doc, 'span', 'health__max', '100'), 'health-max');
  const slash = el(doc, 'span', 'health__slash', '/');
  slash.setAttribute('aria-hidden', 'true');
  row.append(value, slash, max);
  const bar = setTestId(el(doc, 'div', 'health__bar'), 'health-bar');
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-label', 'Health');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  bar.setAttribute('aria-valuenow', '100');
  const fill = el(doc, 'span', 'health__fill');
  bar.append(fill);
  panel.append(head, row, bar);
  return { panel, value, max, fill, bar, state };
}

export function buildWeapon(doc: Document): {
  panel: HTMLElement;
  name: HTMLElement;
  role: HTMLElement;
  mode: HTMLElement;
  ammoMag: HTMLElement;
  ammoReserve: HTMLElement;
  magazineSize: HTMLElement;
  ammoState: HTMLElement;
  reloadWrap: HTMLElement;
  reloadFill: HTMLElement;
  reloadTrack: HTMLElement;
  slots: HTMLOListElement;
} {
  const panel = setTestId(el(doc, 'section', 'hud__panel weapon'), 'weapon');
  panel.setAttribute('aria-label', 'Weapon');
  const head = el(doc, 'div', 'weapon__head');
  const ident = el(doc, 'div', 'weapon__ident');
  const name = setTestId(el(doc, 'span', 'weapon__name', 'VK-72 Carbine'), 'weapon-name');
  const role = el(doc, 'span', 'weapon__role');
  const roleText = setTestId(el(doc, 'span', 'weapon__role-text', 'Assault Rifle'), 'weapon-role');
  const sep = el(doc, 'span', 'weapon__sep', '·');
  sep.setAttribute('aria-hidden', 'true');
  const mode = setTestId(el(doc, 'span', 'weapon__mode', 'FULL AUTO'), 'weapon-mode');
  role.append(roleText, sep, mode);
  ident.append(name, role);
  const ammo = el(doc, 'div', 'weapon__ammo');
  const ammoMag = setTestId(el(doc, 'span', 'weapon__mag', '30'), 'ammo-mag');
  const slash = el(doc, 'span', 'weapon__slash', '/');
  slash.setAttribute('aria-hidden', 'true');
  const ammoReserve = setTestId(el(doc, 'span', 'weapon__reserve', '120'), 'ammo-reserve');
  ammo.append(ammoMag, slash, ammoReserve);
  head.append(ident, ammo);

  const status = el(doc, 'div', 'weapon__status');
  const magLabel = el(doc, 'span', 'weapon__maglabel', 'MAG ');
  const magazineSize = setTestId(el(doc, 'b', 'weapon__magsize', '30'), 'magazine-size');
  magLabel.append(magazineSize);
  const ammoState = setTestId(el(doc, 'span', 'weapon__state'), 'ammo-state');
  ammoState.hidden = true;
  status.append(magLabel, ammoState);

  const reloadWrap = setTestId(el(doc, 'div', 'weapon__reload'), 'reload');
  reloadWrap.hidden = true;
  const reloadTrack = el(doc, 'span', 'weapon__reload-track');
  reloadTrack.setAttribute('role', 'progressbar');
  reloadTrack.setAttribute('aria-label', 'Reload');
  reloadTrack.setAttribute('aria-valuemin', '0');
  reloadTrack.setAttribute('aria-valuemax', '100');
  reloadTrack.setAttribute('aria-valuenow', '0');
  const reloadFill = el(doc, 'span', 'weapon__reload-fill');
  reloadTrack.append(reloadFill);
  reloadWrap.append(reloadTrack);

  const slots = setTestId(doc.createElement('ol'), 'weapon-slots');
  slots.className = 'weapon__slots';
  slots.setAttribute('aria-label', 'Weapon slots');
  panel.append(head, status, reloadWrap, slots);
  return {
    panel,
    name,
    role: roleText,
    mode,
    ammoMag,
    ammoReserve,
    magazineSize,
    ammoState,
    reloadWrap,
    reloadFill,
    reloadTrack,
    slots,
  };
}

export function buildDeath(doc: Document): {
  screen: HTMLElement;
  by: HTMLElement;
  timer: HTMLElement;
} {
  const screen = setTestId(el(doc, 'div', 'death-screen'), 'death-screen');
  screen.hidden = true;
  const inner = el(doc, 'div', 'death-screen__inner');
  const kicker = el(doc, 'p', 'death__kicker');
  const lineL = el(doc, 'span', 'death__line');
  const lineR = el(doc, 'span', 'death__line');
  lineL.setAttribute('aria-hidden', 'true');
  lineR.setAttribute('aria-hidden', 'true');
  kicker.append(lineL, 'YOU\'RE DOWN', lineR);
  const by = el(doc, 'p', 'death__by', 'KILLED BY ');
  const byName = setTestId(el(doc, 'strong', 'death__by-name', 'UNKNOWN'), 'death-by');
  by.append(byName);
  const count = el(doc, 'p', 'death__count');
  const timer = setTestId(el(doc, 'span', 'death__num', '3'), 'respawn-timer');
  const unit = el(doc, 'span', 'death__unit', 's');
  count.append(timer, unit);
  const label = el(doc, 'p', 'death__label', 'RESPAWNING…');
  inner.append(kicker, by, count, label);
  screen.append(inner);
  return { screen, by: byName, timer };
}
