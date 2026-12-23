import {
  RETICLE_PALETTE,
  SETTINGS_BOUNDS,
  formatSettingValue,
  type NumericSettingKey,
  type ReticleColorId,
} from '../data/settings';
import { el, setTestId } from './dom-util';

/** Texterna till den lilla lagringsnotisen (delas av byggaren och vyn). */
export const SETTINGS_PERSISTED_NOTE = 'Inställningarna sparas lokalt i den här webbläsaren.';
export const SETTINGS_FALLBACK_NOTE =
  'Lokalt sparande är otillgängligt – inställningarna gäller bara den här gången.';
export const SETTINGS_PANEL_META = 'Mus, ljud & riktmedel';

export interface SettingSliderRefs {
  key: NumericSettingKey;
  input: HTMLInputElement;
  value: HTMLOutputElement;
}

export interface ReticleOptionRefs {
  id: ReticleColorId;
  option: HTMLLabelElement;
  input: HTMLInputElement;
}

export interface SettingsPanelRefs {
  panel: HTMLElement;
  sliders: SettingSliderRefs[];
  reticleOptions: ReticleOptionRefs[];
  note: HTMLElement;
  reset: HTMLButtonElement;
}

export interface SettingSliderSpec {
  key: NumericSettingKey;
  testId: string;
  valueTestId: string;
  label: string;
  hint?: string;
}

/** Reglagen i DOM- och tab-ordning (före färgvalen och återställ-knappen). */
export const SETTING_SLIDERS: readonly SettingSliderSpec[] = [
  {
    key: 'hipSensitivity',
    testId: 'setting-hip',
    valueTestId: 'setting-hip-value',
    label: 'Hipfire-känslighet',
  },
  {
    key: 'adsSensitivity',
    testId: 'setting-ads',
    valueTestId: 'setting-ads-value',
    label: 'ADS-känslighet',
  },
  {
    key: 'scopeMultiplier',
    testId: 'setting-scope',
    valueTestId: 'setting-scope-value',
    label: 'Kikarsikte',
    hint: 'Scope-multiplikator för RX-7 i ADS.',
  },
  {
    key: 'announcerVolume',
    testId: 'setting-announcer',
    valueTestId: 'setting-announcer-value',
    label: 'Röst-/Announcer-volym',
    hint: 'Taktiska röst-callouts. 0 % = Av.',
  },
];

function buildSlider(
  doc: Document,
  spec: SettingSliderSpec,
): { row: HTMLElement; refs: SettingSliderRefs } {
  const bounds = SETTINGS_BOUNDS[spec.key];
  const text = formatSettingValue(bounds.defaultValue);
  const row = el(doc, 'div', 'setting');
  row.dataset.setting = spec.key;

  const head = el(doc, 'div', 'setting__head');
  const input = setTestId(el(doc, 'input', 'setting__range'), spec.testId);
  input.id = spec.testId;
  input.type = 'range';
  input.name = spec.key;
  input.min = String(bounds.min);
  input.max = String(bounds.max);
  input.step = String(bounds.step);
  input.value = bounds.defaultValue.toFixed(2);
  input.dataset.setting = spec.key;
  input.setAttribute('aria-valuetext', text);

  const label = el(doc, 'label', 'setting__label', spec.label);
  label.htmlFor = input.id;

  const value = el(doc, 'output', 'setting__value', text);
  value.setAttribute('for', input.id);
  value.setAttribute('data-testid', spec.valueTestId);

  head.append(label, value);
  row.append(head, input);

  if (spec.hint) {
    const hint = el(doc, 'p', 'setting__hint', spec.hint);
    hint.id = `${spec.testId}-hint`;
    input.setAttribute('aria-describedby', hint.id);
    row.append(hint);
  }
  return { row, refs: { key: spec.key, input, value } };
}

function buildReticleOption(
  doc: Document,
  palette: (typeof RETICLE_PALETTE)[number],
): ReticleOptionRefs {
  const option = el(doc, 'label', 'reticle-option');
  option.dataset.reticle = palette.id;
  option.style.setProperty('--swatch-tick', palette.tick);
  option.style.setProperty('--swatch-dot', palette.dot);
  option.style.setProperty('--swatch-glow', palette.glow);

  const input = setTestId(el(doc, 'input', 'reticle-option__input'), `reticle-${palette.id}`);
  input.type = 'radio';
  input.name = 'reticle-color';
  input.value = palette.id;
  input.setAttribute('aria-label', `Riktmedelsfärg: ${palette.label}`);

  const swatch = el(doc, 'span', 'reticle-option__swatch');
  swatch.setAttribute('aria-hidden', 'true');
  const name = el(doc, 'span', 'reticle-option__name', palette.label);
  option.append(input, swatch, name);
  return { id: palette.id, option, input };
}

/**
 * Bygger den delade inställningspanelen (DOM endast – ingen lagring, inga events).
 * Panelen byggs en gång av SettingsView och flyttas mellan menyns och pausens slottar.
 */
export function buildSettingsPanel(doc: Document): SettingsPanelRefs {
  const panel = setTestId(el(doc, 'section', 'settings'), 'settings-panel');

  const head = el(doc, 'header', 'settings__head');
  const title = el(doc, 'h2', 'settings__title', 'Inställningar');
  title.id = 'gb-settings-title';
  head.append(title, el(doc, 'span', 'settings__meta', SETTINGS_PANEL_META));
  panel.setAttribute('aria-labelledby', title.id);

  const slidersWrap = el(doc, 'div', 'settings__sliders');
  const sliders: SettingSliderRefs[] = [];
  for (const spec of SETTING_SLIDERS) {
    const { row, refs } = buildSlider(doc, spec);
    slidersWrap.append(row);
    sliders.push(refs);
  }

  const colors = setTestId(el(doc, 'fieldset', 'settings__colors'), 'settings-colors');
  colors.setAttribute('role', 'radiogroup');
  const legend = el(doc, 'legend', 'settings__legend', 'Riktmedelsfärg');
  legend.id = 'gb-reticle-legend';
  colors.setAttribute('aria-labelledby', legend.id);
  colors.append(legend);
  const options = el(doc, 'div', 'reticle-options');
  const reticleOptions: ReticleOptionRefs[] = [];
  for (const palette of RETICLE_PALETTE) {
    const refs = buildReticleOption(doc, palette);
    options.append(refs.option);
    reticleOptions.push(refs);
  }
  colors.append(options);

  const foot = el(doc, 'footer', 'settings__foot');
  const note = setTestId(el(doc, 'p', 'settings__note', SETTINGS_PERSISTED_NOTE), 'settings-note');
  const reset = setTestId(el(doc, 'button', 'settings__reset', 'Återställ standard'), 'setting-reset');
  reset.type = 'button';
  foot.append(note, reset);

  panel.append(head, slidersWrap, colors, foot);
  return { panel, sliders, reticleOptions, note, reset };
}
