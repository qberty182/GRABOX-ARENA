import { buildControlList, el, setTestId, type ControlItem } from './dom-util';
import { buildEnded } from './dom-end';

export interface OverlayRefs {
  overlay: HTMLElement;
  menuView: HTMLElement;
  pauseView: HTMLElement;
  endedView: HTMLElement;
  menuActions: HTMLElement;
  pauseActions: HTMLElement;
  endedActions: HTMLElement;
  /** Slottar för den delade inställningspanelen (samma nod flyttas mellan dem). */
  menuSettings: HTMLElement;
  pauseSettings: HTMLElement;
  startButton: HTMLButtonElement;
  startLabel: HTMLElement;
  restartButton: HTMLButtonElement;
  menuButton: HTMLButtonElement;
  controls: HTMLElement;
  errorSlot: HTMLElement;
  error: HTMLElement;
  errorText: HTMLElement;
  endTitle: HTMLElement;
  endKicker: HTMLElement;
  endWinner: HTMLElement;
  endReason: HTMLElement;
  endKills: HTMLElement;
  endDeaths: HTMLElement;
  endRank: HTMLElement;
  endStandingsBody: HTMLTableSectionElement;
}

const MENU_CONTROLS: readonly ControlItem[] = [
  { keys: ['WASD'], label: 'Movement' },
  { keys: ['Mouse'], label: 'Aim' },
  { keys: ['Left mouse'], label: 'Fire' },
  { keys: ['Right mouse'], label: 'ADS' },
  { keys: ['R'], label: 'Reload' },
  { keys: ['1–3'], label: 'Weapons', trailing: '/ scroll' },
  { keys: ['Shift'], label: 'Sprint' },
  { keys: ['C/Ctrl'], label: 'Crouch' },
  { keys: ['Space'], label: 'Jump' },
  { keys: ['Tab'], label: 'Scoreboard' },
  { keys: ['Esc'], label: 'Pause' },
];

const PAUSE_TIPS: readonly ControlItem[] = [
  { keys: ['Tab'], label: 'Scoreboard' },
  { keys: ['R'], label: 'Reload' },
  { keys: ['1–3'], label: 'Switch weapons' },
];

function buildTopbar(doc: Document): HTMLElement {
  const top = el(doc, 'header', 'overlay__top');
  const brand = el(doc, 'div', 'brand');
  const mark = el(doc, 'span', 'brand__mark');
  mark.setAttribute('aria-hidden', 'true');
  brand.append(
    mark,
    el(doc, 'span', 'brand__name', 'GRÅBOX'),
    el(doc, 'span', 'brand__rule'),
    el(doc, 'span', 'brand__map', 'Harborfront 01'),
  );
  const right = el(doc, 'div', 'overlay__top-right');
  const chip = el(doc, 'span', 'overlay__chip');
  chip.append(el(doc, 'span', 'overlay__chip-dot'), 'DEATHMATCH');
  (chip.firstElementChild as HTMLElement).setAttribute('aria-hidden', 'true');
  right.append(chip, el(doc, 'span', 'overlay__top-note', '6 bots · FFA'));
  top.append(brand, right);
  return top;
}

function buildFooter(doc: Document): HTMLElement {
  const foot = el(doc, 'footer', 'overlay__foot');
  foot.append(
    el(doc, 'span', 'overlay__foot-left', 'GRÅBOX · Deathmatch'),
    el(doc, 'span', 'overlay__foot-mid', 'Harborfront 01'),
    el(doc, 'span', 'overlay__foot-right', 'First to 25 kills'),
  );
  return foot;
}

function buildMenu(doc: Document): {
  view: HTMLElement;
  actions: HTMLElement;
  controls: HTMLElement;
  settings: HTMLElement;
} {
  const view = setTestId(el(doc, 'div', 'view view--menu'), 'menu');

  const head = el(doc, 'div', 'menu__head');
  const kicker = el(doc, 'p', 'menu__kicker');
  const badge = el(doc, 'span', 'badge');
  const badgeDot = el(doc, 'span', 'badge__dot');
  badgeDot.setAttribute('aria-hidden', 'true');
  badge.append(badgeDot, 'DEATHMATCH');
  kicker.append(badge, el(doc, 'span', 'menu__map', 'Harborfront 01'));

  const title = el(doc, 'h1', 'title');
  title.id = 'gb-title';
  title.append('GRÅ', el(doc, 'span', 'title__accent', 'BOX'));

  const tagline = el(doc, 'p', 'menu__tagline');
  tagline.id = 'gb-tagline';
  tagline.append(
    el(doc, 'strong', 'menu__tagline-main', 'No squadmates. No excuses.'),
    el(doc, 'span', 'menu__tagline-sub', 'First to 25 kills. Last one standing.'),
  );
  head.append(kicker, title, tagline, el(doc, 'p', 'menu__rules', 'First to 25 kills · 10:00 · 6 bots'));

  const actions = el(doc, 'div', 'view__actions menu__actions');
  const note = el(doc, 'p', 'view__note', 'The mouse locks when the match starts. ');
  note.id = 'gb-menu-note';
  note.append(el(doc, 'kbd', undefined, 'Esc'), ' pauses.');
  const controls = setTestId(el(doc, 'section', 'controls'), 'controls');
  controls.setAttribute('aria-label', 'Controls');
  const controlsHead = el(doc, 'header', 'controls__head');
  controlsHead.append(
    el(doc, 'h2', 'controls__title', 'Controls'),
    el(doc, 'span', 'controls__meta', 'Keyboard + mouse'),
  );
  controls.append(controlsHead, buildControlList(doc, MENU_CONTROLS, 'controls__list'));

  const settings = el(doc, 'div', 'overlay__settings-slot');
  settings.dataset.settingsSlot = 'menu';
  view.append(head, actions, note, settings, controls);
  return { view, actions, controls, settings };
}

function buildPause(doc: Document): { view: HTMLElement; actions: HTMLElement; settings: HTMLElement } {
  const view = setTestId(el(doc, 'div', 'view view--paused'), 'pause-panel');
  view.hidden = true;
  const card = el(doc, 'div', 'pause');
  const kicker = el(doc, 'p', 'pause__kicker');
  const dot = el(doc, 'span', 'pause__dot');
  dot.setAttribute('aria-hidden', 'true');
  kicker.append(dot, 'MATCH PAUSED');
  const title = el(doc, 'h1', 'pause__title', 'PAUSED');
  title.id = 'gb-pause-title';
  const lede = el(doc, 'p', 'pause__lede', 'The arena waits. Take a breath — step back in when you\'re ready.');
  lede.id = 'gb-pause-lede';
  const actions = el(doc, 'div', 'view__actions pause__actions');
  const note = el(doc, 'p', 'view__note', 'The mouse locks again when you resume. ');
  note.id = 'gb-pause-note';
  note.append(el(doc, 'kbd', undefined, 'Esc'), ' releases the mouse.');
  const tips = buildControlList(doc, PAUSE_TIPS, 'tips');
  tips.setAttribute('aria-label', 'Quick tips');
  const settings = el(doc, 'div', 'overlay__settings-slot');
  settings.dataset.settingsSlot = 'pause';
  card.append(kicker, title, lede, actions, note, settings, tips);
  view.append(card);
  return { view, actions, settings };
}


function buildError(doc: Document): { slot: HTMLElement; error: HTMLElement; text: HTMLElement } {
  const slot = el(doc, 'div', 'overlay__errors');
  const error = setTestId(el(doc, 'div', 'error'), 'error');
  error.setAttribute('role', 'alert');
  error.setAttribute('aria-live', 'assertive');
  error.setAttribute('aria-atomic', 'true');
  error.hidden = true;
  const text = el(doc, 'p', 'error__text');
  error.append(text);
  slot.append(error);
  return { slot, error, text };
}

/** Bygger överlägget: meny, paus, slutskärm och den delade felbannern. */
export function buildOverlay(doc: Document): OverlayRefs {
  const overlay = setTestId(el(doc, 'section', 'overlay'), 'overlay');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'gb-title');
  overlay.setAttribute('aria-describedby', 'gb-tagline');
  overlay.dataset.view = 'menu';

  const top = buildTopbar(doc);
  const error = buildError(doc);
  const scroll = el(doc, 'div', 'overlay__scroll');
  const body = el(doc, 'div', 'overlay__body');
  const menu = buildMenu(doc);
  const pause = buildPause(doc);
  const ended = buildEnded(doc);

  const startLabel = el(doc, 'span', 'btn__label', 'Play');
  const startButton = setTestId(el(doc, 'button', 'btn btn--primary btn--start'), 'start-button');
  startButton.type = 'button';
  startButton.dataset.action = 'start';
  startButton.append(startLabel);

  const restartButton = setTestId(el(doc, 'button', 'btn btn--primary'), 'restart-button');
  restartButton.type = 'button';
  restartButton.dataset.action = 'restart';
  restartButton.append(el(doc, 'span', 'btn__label', 'Play again'));

  const menuButton = setTestId(el(doc, 'button', 'btn btn--ghost'), 'menu-button');
  menuButton.type = 'button';
  menuButton.dataset.action = 'menu';
  menuButton.append(el(doc, 'span', 'btn__label', 'Back to menu'));

  menu.actions.append(startButton);
  body.append(menu.view, pause.view, ended.view);
  scroll.append(body);
  overlay.append(top, error.slot, scroll, buildFooter(doc));

  return {
    overlay,
    menuView: menu.view,
    pauseView: pause.view,
    endedView: ended.view,
    menuActions: menu.actions,
    pauseActions: pause.actions,
    endedActions: ended.actions,
    menuSettings: menu.settings,
    pauseSettings: pause.settings,
    startButton,
    startLabel,
    restartButton,
    menuButton,
    controls: menu.controls,
    errorSlot: error.slot,
    error: error.error,
    errorText: error.text,
    endTitle: ended.title,
    endKicker: ended.kicker,
    endWinner: ended.winner,
    endReason: ended.reason,
    endKills: ended.kills,
    endDeaths: ended.deaths,
    endRank: ended.rank,
    endStandingsBody: ended.body,
  };
}
