import type { ScoreboardRefs } from './dom-scoreboard';
import { buildScoreboard } from './dom-scoreboard';
import { el, setTestId } from './dom-util';
import { buildDeath, buildHealth, buildWeapon } from './dom-hud-panels';
import { buildReloadRing, type ReloadRingRefs } from './dom-reload-ring';
import { buildScope } from './scope-reticle';


export interface HudRefs extends ScoreboardRefs, ReloadRingRefs {
  hud: HTMLElement;
  fps: HTMLElement;
  crosshair: HTMLElement;
  hitmarker: HTMLElement;
  killConfirm: HTMLElement;
  killConfirmLabel: HTMLElement;
  killConfirmSub: HTMLElement;
  stance: HTMLElement;
  killfeed: HTMLOListElement;
  damageVignette: HTMLElement;
  scopeOverlay: HTMLElement;
  deathScreen: HTMLElement;
  deathBy: HTMLElement;
  respawnTimer: HTMLElement;
  healthPanel: HTMLElement;
  healthValue: HTMLElement;
  healthMax: HTMLElement;
  healthFill: HTMLElement;
  healthBar: HTMLElement;
  healthState: HTMLElement;
  weaponPanel: HTMLElement;
  weaponName: HTMLElement;
  weaponRole: HTMLElement;
  weaponMode: HTMLElement;
  ammoMag: HTMLElement;
  ammoReserve: HTMLElement;
  magazineSize: HTMLElement;
  ammoState: HTMLElement;
  reloadWrap: HTMLElement;
  reloadFill: HTMLElement;
  reloadTrack: HTMLElement;
  weaponSlots: HTMLOListElement;
  timer: HTMLElement;
  objective: HTMLElement;
  killBar: HTMLElement;
  killFill: HTMLElement;
  rank: HTMLElement;
}

const CORNERS = ['tl', 'tr', 'bl', 'br'] as const;

function buildCrosshair(doc: Document): HTMLElement {
  const crosshair = setTestId(el(doc, 'div', 'crosshair'), 'crosshair');
  crosshair.setAttribute('aria-hidden', 'true');
  crosshair.style.setProperty('--spread', '8px');
  crosshair.append(el(doc, 'span', 'crosshair__dot'));
  for (const side of ['n', 'e', 's', 'w'] as const) {
    crosshair.append(el(doc, 'span', `crosshair__tick crosshair__tick--${side}`));
  }
  return crosshair;
}

function buildHitmarker(doc: Document): HTMLElement {
  const hitmarker = setTestId(el(doc, 'div', 'hitmarker'), 'hitmarker');
  hitmarker.hidden = true;
  hitmarker.setAttribute('aria-hidden', 'true');
  hitmarker.dataset.headshot = 'false';
  hitmarker.dataset.kill = 'false';
  hitmarker.dataset.variant = 'body';
  // Ringarna ligger bakom X:et och syns bara för huvudskott/kill (se combat.css).
  hitmarker.append(el(doc, 'span', 'hitmarker__ring'));
  hitmarker.append(el(doc, 'span', 'hitmarker__ring--outer'));
  for (const corner of CORNERS) {
    hitmarker.append(el(doc, 'span', `hitmarker__bar hitmarker__bar--${corner}`));
  }
  // Liten fast svensk etikett vid sidan av X:et – aldrig över siktpunkten.
  hitmarker.append(el(doc, 'span', 'hitmarker__tag', 'HUVUD'));
  return hitmarker;
}

function buildKillConfirm(doc: Document): {
  killConfirm: HTMLElement;
  killConfirmLabel: HTMLElement;
  killConfirmSub: HTMLElement;
} {
  const killConfirm = setTestId(el(doc, 'div', 'kill-confirm'), 'kill-confirm');
  killConfirm.hidden = true;
  killConfirm.setAttribute('aria-hidden', 'true');
  killConfirm.dataset.headshot = 'false';
  killConfirm.dataset.variant = 'kill';
  // Dubbla ringpulser kring siktpunkten; hitmarkerns X ligger kvar i mitten.
  killConfirm.append(el(doc, 'span', 'kill-confirm__ring'));
  killConfirm.append(el(doc, 'span', 'kill-confirm__ring--outer'));
  const text = el(doc, 'span', 'kill-confirm__text');
  const label = setTestId(el(doc, 'span', 'kill-confirm__label', 'ELIMINERAD'), 'kill-confirm-label');
  const sub = setTestId(el(doc, 'span', 'kill-confirm__sub', 'HUVUDSKYTT'), 'kill-confirm-sub');
  sub.hidden = true;
  text.append(label, sub);
  killConfirm.append(text);
  return { killConfirm, killConfirmLabel: label, killConfirmSub: sub };
}

function buildTop(doc: Document): {
  top: HTMLElement;
  timer: HTMLElement;
  objective: HTMLElement;
  killBar: HTMLElement;
  killFill: HTMLElement;
  fps: HTMLElement;
  killfeed: HTMLOListElement;
  rank: HTMLElement;
} {
  const top = el(doc, 'div', 'hud__top');

  const place = el(doc, 'div', 'hud__place');
  const beacon = el(doc, 'span', 'hud__beacon');
  beacon.setAttribute('aria-hidden', 'true');
  const placeText = el(doc, 'span', 'hud__place-text');
  const placeSub = el(doc, 'span', 'hud__place-sub', 'DEATHMATCH · PLATS ');
  const rank = setTestId(el(doc, 'span', 'hud__rank', '#1'), 'hud-rank');
  placeSub.append(rank);
  placeText.append(el(doc, 'span', 'hud__place-map', 'HAMNFRONT 01'), placeSub);
  place.append(beacon, placeText);

  const objectiveWrap = el(doc, 'div', 'hud__objective');
  const mode = el(doc, 'span', 'hud__mode');
  const pip = el(doc, 'span', 'hud__mode-pip');
  pip.setAttribute('aria-hidden', 'true');
  mode.append(pip, 'DEATHMATCH');
  const timer = setTestId(el(doc, 'span', 'hud__timer', '10:00'), 'timer');
  const kills = setTestId(el(doc, 'span', 'hud__kills', '0 / 25 KILLS'), 'objective');
  const killBar = setTestId(el(doc, 'span', 'hud__killbar'), 'kill-progress');
  killBar.setAttribute('role', 'progressbar');
  killBar.setAttribute('aria-label', 'Kills mot poänggräns');
  killBar.setAttribute('aria-valuemin', '0');
  killBar.setAttribute('aria-valuemax', '25');
  killBar.setAttribute('aria-valuenow', '0');
  const killFill = el(doc, 'span', 'hud__killfill');
  killBar.append(killFill);
  objectiveWrap.append(mode, timer, kills, killBar);

  const right = el(doc, 'div', 'hud__right');
  const perf = el(doc, 'div', 'hud__perf');
  const perfDot = el(doc, 'span', 'hud__perf-dot');
  perfDot.setAttribute('aria-hidden', 'true');
  const fps = setTestId(el(doc, 'span', 'hud__fps', '60 FPS'), 'fps');
  perf.append(perfDot, fps);
  const killfeed = setTestId(doc.createElement('ol'), 'killfeed');
  killfeed.className = 'killfeed';
  killfeed.setAttribute('aria-label', 'Killflöde');
  killfeed.setAttribute('aria-live', 'off');
  right.append(perf, killfeed);

  top.append(place, objectiveWrap, right);
  return { top, timer, objective: kills, killBar, killFill, fps, killfeed, rank };
}


/** Bygger hela HUD-trädet. Allt är pointer-events:none och dekorativt utom testbara texter. */
export function buildHud(doc: Document): HudRefs {
  const hud = setTestId(el(doc, 'div', 'hud'), 'hud');
  hud.hidden = true;
  hud.dataset.alive = 'true';
  hud.dataset.phase = 'playing';
  hud.style.setProperty('--hurt', '0');
  hud.style.setProperty('--hit', '0');

  const vignette = setTestId(el(doc, 'div', 'damage-vignette'), 'damage-vignette');
  vignette.setAttribute('aria-hidden', 'true');
  vignette.hidden = true;
  vignette.append(el(doc, 'span', 'damage-vignette__pulse'));
  const scope = buildScope(doc);

  const center = el(doc, 'div', 'hud__center');
  const crosshair = buildCrosshair(doc);
  const hitmarker = buildHitmarker(doc);
  const kill = buildKillConfirm(doc);
  const reload = buildReloadRing(doc);
  const stance = setTestId(el(doc, 'div', 'stance'), 'stance');
  stance.hidden = true;
  stance.setAttribute('aria-hidden', 'true');
  // Ringen ligger ovanpå skopet (hud__center har högre z-index än .scope) men
  // under hitmarker/kill-confirm så stridsfeedback alltid vinner.
  center.append(crosshair, hitmarker, kill.killConfirm, reload.reloadRing, reload.reloadComplete, stance);

  const top = buildTop(doc);
  const health = buildHealth(doc);
  const weapon = buildWeapon(doc);
  const bottom = el(doc, 'div', 'hud__bottom');
  bottom.append(health.panel, weapon.panel);

  const death = buildDeath(doc);
  const scoreboard = buildScoreboard(doc);

  hud.append(vignette, scope, center, top.top, bottom, death.screen, scoreboard.scoreboard);
  return {
    hud,
    fps: top.fps,
    crosshair,
    hitmarker,
    killConfirm: kill.killConfirm,
    killConfirmLabel: kill.killConfirmLabel,
    killConfirmSub: kill.killConfirmSub,
    reloadRing: reload.reloadRing,
    reloadRingFill: reload.reloadRingFill,
    reloadRingLabel: reload.reloadRingLabel,
    reloadRingValue: reload.reloadRingValue,
    reloadComplete: reload.reloadComplete,
    stance,
    killfeed: top.killfeed,
    damageVignette: vignette,
    scopeOverlay: scope,
    deathScreen: death.screen,
    deathBy: death.by,
    respawnTimer: death.timer,
    healthPanel: health.panel,
    healthValue: health.value,
    healthMax: health.max,
    healthFill: health.fill,
    healthBar: health.bar,
    healthState: health.state,
    weaponPanel: weapon.panel,
    weaponName: weapon.name,
    weaponRole: weapon.role,
    weaponMode: weapon.mode,
    ammoMag: weapon.ammoMag,
    ammoReserve: weapon.ammoReserve,
    magazineSize: weapon.magazineSize,
    ammoState: weapon.ammoState,
    reloadWrap: weapon.reloadWrap,
    reloadFill: weapon.reloadFill,
    reloadTrack: weapon.reloadTrack,
    weaponSlots: weapon.slots,
    timer: top.timer,
    objective: top.objective,
    killBar: top.killBar,
    killFill: top.killFill,
    rank: top.rank,
    ...scoreboard,
  };
}
