import type { GameEventMap } from '../core/events';
import type { UiRefs } from './dom';
import { el, headshotIcon } from './dom-util';
import {
  FEED_FADE_MS,
  FEED_LIFETIME_MS,
  KILL_CONFIRM_MS,
  feedFadeDelayMs,
  feedOverflow,
  hitFeedbackState,
  killConfirmVariant,
} from './hit-feedback-model';

type KillEvent = GameEventMap['combat:kill'];
type HitEvent = GameEventMap['combat:hit'];

/**
 * Kortlivad stridsfeedback: hitmarker, kill-confirm och killflöde.
 * Alla timers ägs här och städas i dispose()/clearAll(). CSS-animationerna är
 * enbart dekoration – synligheten styrs av timers (ingen animationend-lyssnare).
 */
export class CombatFeedback {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly refs: UiRefs;
  private hitTimer: number | null = null;
  private killTimer: number | null = null;
  private readonly feedTimers = new Map<Element, number>();

  constructor(doc: Document, refs: UiRefs) {
    this.doc = doc;
    this.win = doc.defaultView ?? window;
    this.refs = refs;
  }

  /**
   * Hitmarker: vitt X för kropp, guld X + ring + HUVUD för huvudskott,
   * orange puls för kill och guld + starkast ring för huvudskott-kill.
   * Spelarens dödande träff kommer före combat:kill och syns därför även
   * innan/parallellt med kill-confirm. Endast för spelarens träffar.
   */
  showHit(hit: HitEvent): void {
    const { hitmarker } = this.refs;
    const state = hitFeedbackState(hit);
    hitmarker.hidden = false;
    hitmarker.dataset.headshot = state.headshot ? 'true' : 'false';
    hitmarker.dataset.kill = state.kill ? 'true' : 'false';
    hitmarker.dataset.variant = state.variant;
    hitmarker.style.setProperty('--hm-ms', `${state.durationMs}ms`);
    hitmarker.classList.toggle('is-headshot', state.headshot);
    hitmarker.classList.toggle('is-kill', state.kill);
    // Reflow-tricket startar om animationen även när snabba träffar avlöser varandra.
    hitmarker.classList.remove('is-on');
    void hitmarker.offsetWidth;
    hitmarker.classList.add('is-on');
    if (this.hitTimer !== null) this.win.clearTimeout(this.hitTimer);
    this.hitTimer = this.win.setTimeout(() => {
      this.hitTimer = null;
      hitmarker.classList.remove('is-on');
      hitmarker.hidden = true;
    }, state.durationMs);
  }

  /**
   * Kill-confirm: dubbla pulserande ringar kring siktpunkten och ELIMINERAD
   * (plus HUVUDSKYTT vid huvudskott) strax under. Guldvariant vid huvudskott.
   */
  showKill(headshot: boolean): void {
    const { killConfirm, killConfirmSub } = this.refs;
    const hs = headshot === true;
    killConfirm.hidden = false;
    killConfirm.dataset.headshot = hs ? 'true' : 'false';
    killConfirm.dataset.variant = killConfirmVariant(hs);
    killConfirm.style.setProperty('--kc-ms', `${KILL_CONFIRM_MS}ms`);
    killConfirm.classList.toggle('is-headshot', hs);
    killConfirmSub.hidden = !hs;
    killConfirm.classList.remove('is-on');
    void killConfirm.offsetWidth;
    killConfirm.classList.add('is-on');
    if (this.killTimer !== null) this.win.clearTimeout(this.killTimer);
    this.killTimer = this.win.setTimeout(() => {
      this.killTimer = null;
      killConfirm.classList.remove('is-on');
      killConfirm.hidden = true;
    }, KILL_CONFIRM_MS);
  }

  /** Lägger till en rad i killflödet (nyast överst, max 4, auto-bort efter 4 s). */
  addKill(kill: KillEvent): void {
    const doc = this.doc;
    const row = el(doc, 'li', 'killfeed__row');
    const playerKill = kill.playerKill === true;
    const playerDied = kill.playerDied === true;
    const headshot = kill.headshot === true;
    if (playerKill) {
      row.classList.add('is-player-kill');
      row.dataset.playerKill = 'true';
    }
    if (playerDied) {
      row.classList.add('is-player-death');
      row.dataset.playerDied = 'true';
    }
    row.dataset.headshot = headshot ? 'true' : 'false';
    // Fade-outens start och längd kommer från modellen så de hinner klart före timern.
    row.style.setProperty('--feed-fade', `${FEED_FADE_MS}ms`);
    row.style.setProperty('--feed-delay', `${feedFadeDelayMs()}ms`);

    const killer = el(doc, 'span', 'killfeed__killer', kill.killerName);
    const weapon = el(doc, 'span', 'killfeed__weapon', kill.weaponName);
    const victim = el(doc, 'span', 'killfeed__victim', kill.victimName);
    row.append(killer, weapon);
    if (headshot) {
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
    const overflow = feedOverflow(killfeed.children.length);
    for (let i = 0; i < overflow; i += 1) {
      const oldest = killfeed.lastElementChild;
      if (oldest === null) break;
      this.removeFeedRow(oldest);
    }
    const timer = this.win.setTimeout(() => {
      this.feedTimers.delete(row);
      row.remove();
    }, FEED_LIFETIME_MS);
    this.feedTimers.set(row, timer);
  }

  /** Dölj hitmarker/kill-confirm direkt (t.ex. vid död eller paus) och nollställ attributen. */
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
    hitmarker.classList.remove('is-on', 'is-headshot', 'is-kill');
    hitmarker.hidden = true;
    hitmarker.dataset.headshot = 'false';
    hitmarker.dataset.kill = 'false';
    hitmarker.dataset.variant = 'body';
    killConfirm.classList.remove('is-on', 'is-headshot');
    killConfirm.hidden = true;
    killConfirm.dataset.headshot = 'false';
    killConfirm.dataset.variant = 'kill';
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

  /** Tar bort en rad och avbryter dess timer så kartan aldrig håller döda noder. */
  private removeFeedRow(row: Element): void {
    const timer = this.feedTimers.get(row);
    if (timer !== undefined) {
      this.win.clearTimeout(timer);
      this.feedTimers.delete(row);
    }
    row.remove();
  }
}
