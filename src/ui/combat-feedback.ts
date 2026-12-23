import type { GameEventMap } from '../core/events';
import type { UiRefs } from './dom';
import { el, headshotIcon } from './dom-util';

const HIT_MS = 180;
const KILL_MS = 1050;
const FEED_MS = 5000;
const FEED_MAX = 6;

type KillEvent = GameEventMap['combat:kill'];
type HitEvent = GameEventMap['combat:hit'];

/**
 * Kortlivad stridsfeedback: hitmarker, kill-confirm och killflöde.
 * Alla timers ägs här och städas i dispose()/clearAll().
 */
export class CombatFeedback {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly refs: UiRefs;
  private hitTimer: number | null = null;
  private killTimer: number | null = null;
  private readonly feedTimers = new Map<HTMLLIElement, number>();

  constructor(doc: Document, refs: UiRefs) {
    this.doc = doc;
    this.win = doc.defaultView ?? window;
    this.refs = refs;
  }

  /** Vit X-formad hitmarker; guldfärgad vid huvudskott. Endast för spelarens träffar. */
  showHit(hit: HitEvent): void {
    const { hitmarker } = this.refs;
    hitmarker.hidden = false;
    hitmarker.dataset.headshot = hit.headshot ? 'true' : 'false';
    hitmarker.classList.toggle('is-headshot', hit.headshot);
    hitmarker.classList.remove('is-on');
    void hitmarker.offsetWidth;
    hitmarker.classList.add('is-on');
    if (this.hitTimer !== null) this.win.clearTimeout(this.hitTimer);
    this.hitTimer = this.win.setTimeout(() => {
      this.hitTimer = null;
      hitmarker.classList.remove('is-on');
      hitmarker.hidden = true;
    }, HIT_MS);
  }

  /** Större röd/orange kill-confirm med text – tydligt skild från en vanlig träff. */
  showKill(headshot: boolean): void {
    const { killConfirm, killConfirmSub } = this.refs;
    killConfirm.hidden = false;
    killConfirm.dataset.headshot = headshot ? 'true' : 'false';
    killConfirm.classList.toggle('is-headshot', headshot);
    killConfirmSub.hidden = !headshot;
    killConfirm.classList.remove('is-on');
    void killConfirm.offsetWidth;
    killConfirm.classList.add('is-on');
    if (this.killTimer !== null) this.win.clearTimeout(this.killTimer);
    this.killTimer = this.win.setTimeout(() => {
      this.killTimer = null;
      killConfirm.classList.remove('is-on');
      killConfirm.hidden = true;
    }, KILL_MS);
  }

  /** Lägger till en rad i killflödet (nyast överst, max 6, auto-bort efter 5 s). */
  addKill(kill: KillEvent): void {
    const doc = this.doc;
    const row = el(doc, 'li', 'killfeed__row');
    if (kill.playerKill) {
      row.classList.add('is-player-kill');
      row.dataset.playerKill = 'true';
    }
    if (kill.playerDied) {
      row.classList.add('is-player-death');
      row.dataset.playerDied = 'true';
    }
    row.dataset.headshot = kill.headshot ? 'true' : 'false';

    const killer = el(doc, 'span', 'killfeed__killer', kill.killerName);
    const weapon = el(doc, 'span', 'killfeed__weapon', kill.weaponName);
    const victim = el(doc, 'span', 'killfeed__victim', kill.victimName);
    row.append(killer, weapon);
    if (kill.headshot) {
      const badge = el(doc, 'span', 'killfeed__hs');
      badge.setAttribute('role', 'img');
      badge.setAttribute('aria-label', 'Huvudskott');
      badge.title = 'Huvudskott';
      badge.append(headshotIcon(doc));
      row.append(badge);
    }
    row.append(victim);

    const { killfeed } = this.refs;
    killfeed.prepend(row);
    while (killfeed.children.length > FEED_MAX) {
      const oldest = killfeed.lastElementChild as HTMLLIElement | null;
      if (!oldest) break;
      this.removeFeedRow(oldest);
    }
    const timer = this.win.setTimeout(() => {
      this.feedTimers.delete(row);
      row.remove();
    }, FEED_MS);
    this.feedTimers.set(row, timer);
  }

  /** Dölj hitmarker/kill-confirm direkt (t.ex. vid död eller paus). */
  clearTransient(): void {
    if (this.hitTimer !== null) {
      this.win.clearTimeout(this.hitTimer);
      this.hitTimer = null;
    }
    if (this.killTimer !== null) {
      this.win.clearTimeout(this.killTimer);
      this.killTimer = null;
    }
    const { hitmarker, killConfirm } = this.refs;
    hitmarker.classList.remove('is-on', 'is-headshot');
    hitmarker.hidden = true;
    killConfirm.classList.remove('is-on', 'is-headshot');
    killConfirm.hidden = true;
    this.refs.killConfirmSub.hidden = true;
  }

  /** Töm killflödet och avbryt alla dess timers (ny match / meny). */
  clearFeed(): void {
    for (const timer of this.feedTimers.values()) this.win.clearTimeout(timer);
    this.feedTimers.clear();
    this.refs.killfeed.replaceChildren();
  }

  clearAll(): void {
    this.clearTransient();
    this.clearFeed();
  }

  dispose(): void {
    this.clearAll();
  }

  private removeFeedRow(row: HTMLLIElement): void {
    const timer = this.feedTimers.get(row);
    if (timer !== undefined) {
      this.win.clearTimeout(timer);
      this.feedTimers.delete(row);
    }
    row.remove();
  }
}
