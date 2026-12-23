import type { HudSnapshot } from '../sim/types';
import type { UiRefs } from './dom';
import { formatClock } from './format';
import { fillStandings, standingsSignature } from './standings';

/**
 * TAB-tavlan: syns bara när spelaren håller Tab OCH fasen är playing.
 * Uppdateras från hud:update och rör aldrig fokus eller pointer lock.
 */
export class ScoreboardView {
  private readonly doc: Document;
  private readonly refs: UiRefs;
  private playing = false;
  private requested = false;
  private signature = '';

  constructor(doc: Document, refs: UiRefs) {
    this.doc = doc;
    this.refs = refs;
  }

  /** Alltid dold utanför playing; begäran nollställs när spelet lämnar playing. */
  setPlaying(playing: boolean): void {
    this.playing = playing;
    if (!playing) this.requested = false;
    this.apply();
  }

  setRequested(visible: boolean): void {
    this.requested = this.playing && visible === true;
    this.apply();
  }

  update(snapshot: HudSnapshot): void {
    const r = this.refs;
    const limit = Math.max(1, Math.round(snapshot.killLimit));
    const kills = Math.max(0, Math.round(snapshot.playerKills));
    r.scoreboardTimer.textContent = formatClock(snapshot.timeRemaining);
    r.scoreboardLimit.textContent = `${limit} kills`;
    r.scoreboardKills.textContent = `${kills} / ${limit}`;
    const signature = standingsSignature(snapshot.standings, { variant: 'live' });
    if (signature !== this.signature) {
      this.signature = signature;
      fillStandings(this.doc, r.scoreboardRows, snapshot.standings, { variant: 'live' });
    }
  }

  reset(): void {
    this.signature = '';
    this.requested = false;
    this.refs.scoreboardRows.replaceChildren();
    this.apply();
  }

  private apply(): void {
    const visible = this.playing && this.requested;
    this.refs.scoreboard.hidden = !visible;
    // Dölj crosshair/kill-confirm bakom tavlan så inget blöder igenom.
    this.refs.hud.classList.toggle('is-board', visible);
  }
}
