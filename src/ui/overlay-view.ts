import type { UiRefs } from './dom';
import { renderEnd, type MatchEnd } from './end-view';

export type OverlayScreen = 'menu' | 'paused' | 'ended';

/** Alla kontroller som ska ingå i Tab-fällan (inte bara knappar). */
const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  'input:not(:disabled):not([type="hidden"])',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  'a[href]',
].join(', ');

/**
 * Äger överläggets vy, knapparnas placering och fokuseringen.
 * Knapparna flyttas mellan vyerna så att exakt en start-/menyknapp finns i DOM:en.
 * Den delade inställningspanelen flyttas på samma sätt mellan menyns och pausens slott.
 */
export class OverlayView {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly refs: UiRefs;
  private readonly settingsPanel: HTMLElement | null;
  private screen: OverlayScreen | null = null;
  private error: string | null = null;
  private focusTimer: number | null = null;
  private disposed = false;

  constructor(doc: Document, refs: UiRefs, settingsPanel?: HTMLElement | null) {
    this.doc = doc;
    this.win = doc.defaultView ?? window;
    this.refs = refs;
    this.settingsPanel = settingsPanel ?? null;
  }

  get current(): OverlayScreen | null {
    return this.screen;
  }

  showMenu(): void {
    if (this.disposed) return;
    const r = this.refs;
    this.screen = 'menu';
    r.overlay.hidden = false;
    r.overlay.dataset.view = 'menu';
    r.menuView.hidden = false;
    r.pauseView.hidden = true;
    r.endedView.hidden = true;
    r.menuActions.replaceChildren(r.startButton);
    if (this.settingsPanel) r.menuSettings.replaceChildren(this.settingsPanel);
    r.startLabel.textContent = 'Spela';
    r.startButton.dataset.action = 'start';
    r.startButton.setAttribute('aria-describedby', 'gb-menu-note');
    r.menuButton.remove();
    r.restartButton.remove();
    r.overlay.setAttribute('aria-labelledby', 'gb-title');
    r.overlay.setAttribute('aria-describedby', 'gb-tagline');
    this.applyError();
    this.focusPrimary();
  }

  showPaused(): void {
    if (this.disposed) return;
    const r = this.refs;
    this.screen = 'paused';
    r.overlay.hidden = false;
    r.overlay.dataset.view = 'paused';
    r.menuView.hidden = true;
    r.pauseView.hidden = false;
    r.endedView.hidden = true;
    r.pauseActions.replaceChildren(r.startButton, r.menuButton);
    if (this.settingsPanel) r.pauseSettings.replaceChildren(this.settingsPanel);
    r.startLabel.textContent = 'Fortsätt';
    r.startButton.dataset.action = 'resume';
    r.startButton.setAttribute('aria-describedby', 'gb-pause-note');
    r.restartButton.remove();
    r.overlay.setAttribute('aria-labelledby', 'gb-pause-title');
    r.overlay.setAttribute('aria-describedby', 'gb-pause-lede');
    this.applyError();
    this.focusPrimary();
  }

  showEnded(end: MatchEnd | null): void {
    if (this.disposed) return;
    const r = this.refs;
    this.screen = 'ended';
    if (end) renderEnd(this.doc, r, end);
    r.overlay.hidden = false;
    r.overlay.dataset.view = 'ended';
    r.menuView.hidden = true;
    r.pauseView.hidden = true;
    r.endedView.hidden = false;
    r.endedActions.replaceChildren(r.restartButton, r.menuButton);
    this.settingsPanel?.remove();
    r.startButton.remove();
    r.overlay.setAttribute('aria-labelledby', 'gb-end-title');
    r.overlay.setAttribute('aria-describedby', 'gb-end-reason');
    this.applyError();
    this.focusPrimary();
  }

  hide(): void {
    this.screen = null;
    this.clearFocusTimer();
    this.refs.overlay.hidden = true;
  }

  /** Live-regionen: sätt eller rensa felbannern. Syns bara när överlägget är öppet. */
  setError(message: string | null): void {
    this.error = message !== null && message.trim().length > 0 ? message.trim() : null;
    this.applyError();
  }

  containsActive(): boolean {
    return this.screen !== null && this.refs.overlay.contains(this.doc.activeElement);
  }

  focusPrimary(): void {
    if (this.disposed || this.screen === null) return;
    const target =
      this.screen === 'ended'
        ? this.refs.restartButton
        : this.screen === 'paused' || this.screen === 'menu'
          ? this.refs.startButton
          : null;
    if (!target || !target.isConnected) return;
    this.clearFocusTimer();
    try {
      target.focus({ preventScroll: true });
    } catch {
      target.focus();
    }
    // Om fokus inte bet if (t.ex. direkt efter att overlayn visats) försök en gång till.
    if (this.doc.activeElement !== target) {
      this.focusTimer = this.win.setTimeout(() => {
        this.focusTimer = null;
        if (this.disposed || this.screen === null) return;
        if (!this.containsActive()) this.focusPrimary();
      }, 0);
    }
  }

  /** Tab-fälla: cykla bland synliga, aktiva kontroller (knappar, reglage, radio, länkar). */
  handleTab(event: KeyboardEvent): void {
    if (this.disposed || this.screen === null) return;
    const items = this.focusables();
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    const active = this.doc.activeElement;
    let index = active instanceof HTMLElement ? items.indexOf(active) : -1;
    if (event.shiftKey) index = index <= 0 ? items.length - 1 : index - 1;
    else index = index < 0 || index >= items.length - 1 ? 0 : index + 1;
    items[index]?.focus({ preventScroll: true });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearFocusTimer();
  }

  private applyError(): void {
    const r = this.refs;
    const show = this.error !== null;
    r.errorText.textContent = show ? (this.error ?? '') : '';
    r.error.hidden = !show;
  }

  private focusables(): HTMLElement[] {
    const all = Array.from(
      this.refs.overlay.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ).filter(
      (control) =>
        control.isConnected &&
        control.closest('[hidden]') === null &&
        control.getAttribute('aria-disabled') !== 'true',
    );
    const rendered = all.filter((control) => control.getClientRects().length > 0);
    // Fallback för miljöer utan layout (t.ex. jsdom): lita på hidden-attribut i stället.
    return rendered.length > 0 ? rendered : all;
  }

  private clearFocusTimer(): void {
    if (this.focusTimer !== null) {
      this.win.clearTimeout(this.focusTimer);
      this.focusTimer = null;
    }
  }
}
