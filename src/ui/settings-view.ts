import type { SettingsStore } from '../core/settings-store';
import {
  formatSettingValue,
  isReticleColorId,
  type GameSettings,
  type NumericSettingKey,
} from '../data/settings';
import {
  buildSettingsPanel,
  SETTINGS_FALLBACK_NOTE,
  SETTINGS_PERSISTED_NOTE,
  type SettingsPanelRefs,
} from './settings-panel';

/** Översätter ett reglagevärde till rätt fält i spelläget (ren, enhetstestbar). */
export function patchFor(key: NumericSettingKey, value: number): Partial<GameSettings> {
  switch (key) {
    case 'hipSensitivity':
      return { hipSensitivity: value };
    case 'adsSensitivity':
      return { adsSensitivity: value };
    case 'scopeMultiplier':
      return { scopeMultiplier: value };
    case 'announcerVolume':
      return { announcerVolume: value };
  }
}

/**
 * Håller den delade inställningspanelen synkad med SettingsStore.
 *
 * - `input` på slider/radio → omedelbar apply och persistens via store.update
 *   (store persisterar bäst den kan och notifierar prenumeranter).
 * - `change` → samma sak igen, så ett slutgiltigt värde alltid sparas även om
 *   webbläsaren bara skickar change vid släpp.
 * - Store-prenumerationen speglar reset, inlästa värden och lagringsstatus.
 * Panelen byggs en gång; OverlayView flyttar dess nod mellan meny och paus.
 */
export class SettingsView {
  readonly element: HTMLElement;
  private readonly store: SettingsStore;
  private readonly refs: SettingsPanelRefs;
  private readonly unsubscribe: () => void;
  private disposed = false;

  constructor(doc: Document, store: SettingsStore) {
    this.store = store;
    this.refs = buildSettingsPanel(doc);
    this.element = this.refs.panel;
    this.element.addEventListener('input', this.onControlEvent);
    this.element.addEventListener('change', this.onControlEvent);
    this.refs.reset.addEventListener('click', this.onResetClick);
    this.unsubscribe = store.subscribe((settings) => this.sync(settings));
    this.sync(store.current);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribe();
    this.element.removeEventListener('input', this.onControlEvent);
    this.element.removeEventListener('change', this.onControlEvent);
    this.refs.reset.removeEventListener('click', this.onResetClick);
  }

  private readonly onControlEvent = (event: Event): void => {
    if (this.disposed) return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    if (target.type === 'range') {
      const slider = this.refs.sliders.find((item) => item.input === target);
      if (!slider) return;
      const value = Number(target.value);
      if (!Number.isFinite(value)) return;
      this.store.update(patchFor(slider.key, value));
      return;
    }

    if (target.type === 'radio' && target.name === 'reticle-color') {
      if (isReticleColorId(target.value)) this.store.update({ reticleColor: target.value });
    }
  };

  private readonly onResetClick = (): void => {
    if (!this.disposed) this.store.reset();
  };

  /** Speglar butikens state i alla kontroller, procenttexter och lagringsnotisen. */
  private sync(settings: Readonly<GameSettings>): void {
    for (const slider of this.refs.sliders) {
      const value = settings[slider.key];
      const text = formatSettingValue(value);
      const raw = value.toFixed(2);
      if (slider.input.value !== raw) slider.input.value = raw;
      if (slider.input.getAttribute('aria-valuetext') !== text) {
        slider.input.setAttribute('aria-valuetext', text);
      }
      if (slider.value.textContent !== text) slider.value.textContent = text;
    }

    for (const option of this.refs.reticleOptions) {
      const selected = settings.reticleColor === option.id;
      if (option.input.checked !== selected) option.input.checked = selected;
      option.option.dataset.selected = selected ? 'true' : 'false';
    }

    const persistent = this.store.persistent && this.store.storageAvailable;
    const note = persistent ? SETTINGS_PERSISTED_NOTE : SETTINGS_FALLBACK_NOTE;
    if (this.refs.note.textContent !== note) this.refs.note.textContent = note;
    this.refs.note.dataset.persistent = persistent ? 'true' : 'false';
  }
}
