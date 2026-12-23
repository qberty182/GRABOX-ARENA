import { RELOAD_RING_CIRCUMFERENCE, type ReloadRingRefs } from './dom-reload-ring';

function setText(node: HTMLElement, value: string): void {
  if (node.textContent !== value) node.textContent = value;
}

/**
 * Presentationslogik för laddningsringen vid siktet. Håller ringens DOM i takt
 * med reloadProgress (20 Hz-snapshot), aria-värden och en kort "KLAR"-puls när
 * weapon:reload-end kommer. Ringen döljs vid klar/avbruten laddning och
 * vapenbyte. HudView delegerar hit så att vyn förblir liten och fokuserad.
 */
export class ReloadIndicator {
  private readonly win: Window;
  private readonly refs: ReloadRingRefs;
  private flashTimer: number | null = null;
  private ringVisible = false;

  constructor(doc: Document, refs: ReloadRingRefs) {
    this.win = doc.defaultView ?? window;
    this.refs = refs;
  }

  /** Snapshot: visa/dölj ringen och uppdatera båge, procent och aria. */
  update(visible: boolean, progress: number, weaponId?: string): void {
    if (!visible) {
      this.hide();
      return;
    }
    const r = this.refs;
    const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));
    r.reloadRing.hidden = false;
    r.reloadRing.dataset.progress = progress.toFixed(3);
    if (weaponId) r.reloadRing.dataset.weapon = weaponId;
    r.reloadRing.setAttribute('aria-valuenow', String(pct));
    r.reloadRing.setAttribute('aria-valuetext', `Omladdning ${pct} procent`);
    r.reloadRingFill.style.strokeDashoffset = (
      RELOAD_RING_CIRCUMFERENCE * (1 - progress)
    ).toFixed(2);
    r.reloadRing.style.setProperty('--reload-progress', progress.toFixed(3));
    setText(r.reloadRingLabel, pct >= 100 ? 'KLAR' : 'LADDAR OM');
    setText(r.reloadRingValue, `${pct} %`);
    this.ringVisible = true;
  }

  /** weapon:reload-start: visa ringen direkt vid 0 % (väntar inte på nästa snapshot). */
  start(weaponId?: string): void {
    this.clearComplete();
    this.update(true, 0, weaponId);
  }

  /** weapon:reload-end: ringen bort och KLAR-pulsen en kort stund. */
  end(): void {
    this.hide();
    const badge = this.refs.reloadComplete;
    badge.hidden = false;
    badge.classList.remove('is-on');
    void badge.offsetWidth;
    badge.classList.add('is-on');
    if (this.flashTimer !== null) this.win.clearTimeout(this.flashTimer);
    this.flashTimer = this.win.setTimeout(() => {
      this.flashTimer = null;
      badge.classList.remove('is-on');
      badge.hidden = true;
    }, 760);
  }

  /** Dölj ringen direkt (avbruten laddning, vapenbyte, död). */
  hide(): void {
    const r = this.refs;
    if (!r.reloadRing.hidden || this.ringVisible) {
      r.reloadRing.hidden = true;
      r.reloadRing.setAttribute('aria-valuenow', '0');
      r.reloadRing.setAttribute('aria-valuetext', 'Omladdning 0 procent');
      r.reloadRing.dataset.progress = '0';
      r.reloadRingFill.style.strokeDashoffset = RELOAD_RING_CIRCUMFERENCE.toFixed(2);
    }
    this.ringVisible = false;
  }

  /** Dölj KLAR-kvittensen (ny laddning, paus, död, ny match). */
  clearComplete(): void {
    if (this.flashTimer !== null) {
      this.win.clearTimeout(this.flashTimer);
      this.flashTimer = null;
    }
    const badge = this.refs.reloadComplete;
    badge.classList.remove('is-on');
    badge.hidden = true;
  }

  /** Ringen + kvittensen bort direkt. */
  clear(): void {
    this.hide();
    this.clearComplete();
  }

  dispose(): void {
    this.clearComplete();
  }
}
