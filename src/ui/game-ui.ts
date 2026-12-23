import type { EventBus, GameEventMap, GamePhase } from '../core/events';
import { SettingsStore } from '../core/settings-store';
import type { ReticleColorId } from '../data/settings';
import type { HudSnapshot } from '../sim/types';
import { CombatFeedback } from './combat-feedback';
import { buildUi, type UiRefs } from './dom';
import { HudView } from './hud-view';
import { OverlayView } from './overlay-view';
import { ScoreboardView } from './scoreboard-view';
import { SettingsView } from './settings-view';
import '../styles.css';
import './overlay.css';
import './menu.css';
import './pause.css';
import './ended.css';
import './hud.css';
import './hud-top.css';
import './hud-health.css';
import './hud-weapon.css';
import './reload-ring.css';
import './combat.css';
import './damage.css';
import './scope.css';
import './reticle.css';
import './killfeed.css';
import './scoreboard.css';
import './standings.css';
import './responsive-overlay.css';
import './responsive-ended.css';
import './responsive-hud.css';
import './responsive-scoreboard.css';
import './responsive.css';
import './settings.css';

const DEFAULT_FPS = 60;
const FALLBACK_LOCK_ERROR = 'The mouse could not be locked. Click in the window and try again.';

/**
 * Presentationscontroller för GRÅBOX UI: startmeny, paus, slutskärm, HUD,
 * hitmarker/kill-confirm/killflöde och TAB-tavla. Allt kopplas via EventBus;
 * knappklick emitterar synkront så pointer lock kan begäras i användargesten.
 */
export class GameUi {
  private readonly root: HTMLElement;
  private readonly doc: Document;
  private readonly events: EventBus<GameEventMap>;
  private readonly refs: UiRefs;
  private readonly overlay: OverlayView;
  private readonly settingsView: SettingsView;
  private readonly hud: HudView;
  private readonly feedback: CombatFeedback;
  private readonly scoreboard: ScoreboardView;
  private readonly off: Array<() => void> = [];
  private phase: GamePhase | null = null;
  private error: string | null = null;
  private lastEnd: GameEventMap['match:ended'] | null = null;
  private disposed = false;

  constructor(root: HTMLElement, events: EventBus<GameEventMap>, settings?: SettingsStore) {
    this.root = root;
    this.doc = root.ownerDocument;
    this.events = events;
    const store = settings ?? new SettingsStore(null);
    this.refs = buildUi(this.doc);
    root.append(this.refs.wrapper);
    root.dataset.phase = 'menu';

    this.settingsView = new SettingsView(this.doc, store);
    this.overlay = new OverlayView(this.doc, this.refs, this.settingsView.element);
    this.hud = new HudView(this.doc, this.refs);
    this.feedback = new CombatFeedback(this.doc, this.refs);
    this.scoreboard = new ScoreboardView(this.doc, this.refs);

    this.refs.hud.dataset.reticle = store.current.reticleColor;
    this.off.push(
      store.subscribe((current) => {
        if (!this.disposed) this.applyReticle(current.reticleColor);
      }),
      events.on('game:phase', ({ phase }) => this.setPhase(phase)),
      events.on('fps:update', ({ fps }) => this.setFps(fps)),
      events.on('game:lock-error', ({ message }) => this.onLockError(message)),
      events.on('hud:update', (snapshot) => this.onHudUpdate(snapshot)),
      events.on('input:scoreboard-changed', ({ visible }) => this.onScoreboardChanged(visible)),
      events.on('combat:hit', (hit) => this.onHit(hit)),
      events.on('combat:kill', (kill) => this.onKill(kill)),
      events.on('weapon:reload-start', ({ weaponId }) => {
        if (!this.disposed) this.hud.onReloadStart(weaponId);
      }),
      events.on('weapon:reload-end', () => {
        if (!this.disposed && this.phase === 'playing') this.hud.onReloadEnd();
      }),
      events.on('weapon:switched', () => {
        if (!this.disposed) this.hud.onReloadAborted();
      }),
      events.on('player:damaged', ({ health, maxHealth }) => this.hud.onDamaged(health, maxHealth)),
      events.on('player:died', ({ respawnIn, byName }) => this.onPlayerDied(respawnIn, byName)),
      events.on('player:respawned', () => this.hud.onRespawned()),
      events.on('match:started', ({ killLimit, durationSeconds }) =>
        this.onMatchStarted(killLimit, durationSeconds),
      ),
      events.on('match:ended', (end) => this.onMatchEnded(end)),
    );

    this.refs.startButton.addEventListener('click', this.onStartClick);
    this.refs.restartButton.addEventListener('click', this.onRestartClick);
    this.refs.menuButton.addEventListener('click', this.onMenuClick);
    this.doc.addEventListener('keydown', this.onKeyDown);

    this.setPhase('menu');
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const unsubscribe of this.off) unsubscribe();
    this.off.length = 0;
    this.doc.removeEventListener('keydown', this.onKeyDown);
    this.refs.startButton.removeEventListener('click', this.onStartClick);
    this.refs.restartButton.removeEventListener('click', this.onRestartClick);
    this.refs.menuButton.removeEventListener('click', this.onMenuClick);
    this.feedback.dispose();
    this.hud.dispose();
    this.overlay.dispose();
    this.settingsView.dispose();
    this.refs.wrapper.remove();
    delete this.root.dataset.phase;
  }

  // --- Fas, fokus och fel ---------------------------------------------------

  /** Riktmedelsfärgen är ren CSS: data-reticle på HUD:en styr crosshair + scope. */
  private applyReticle(color: ReticleColorId): void {
    if (this.refs.hud.dataset.reticle !== color) this.refs.hud.dataset.reticle = color;
  }

  private setPhase(next: GamePhase): void {
    if (this.disposed || next === this.phase) return;
    this.phase = next;
    const playing = next === 'playing';
    this.refs.wrapper.dataset.phase = next;
    this.root.dataset.phase = next;
    this.refs.hud.hidden = !playing;
    this.scoreboard.setPlaying(playing);
    this.hud.setPlaying(playing);

    if (playing) {
      this.clearError();
      this.feedback.clearTransient();
      this.overlay.hide();
      this.blurInside();
      return;
    }
    if (next === 'menu') {
      this.clearError();
      this.feedback.clearAll();
      this.scoreboard.reset();
      this.overlay.showMenu();
      return;
    }
    if (next === 'paused') {
      this.feedback.clearTransient();
      this.overlay.showPaused();
      return;
    }
    this.feedback.clearTransient();
    this.overlay.showEnded(this.lastEnd);
  }

  private blurInside(): void {
    const active = this.doc.activeElement;
    if (active instanceof HTMLElement && this.refs.wrapper.contains(active)) active.blur();
  }

  private onLockError(message: string): void {
    if (this.disposed || this.phase === 'playing') return;
    const clean = typeof message === 'string' ? message.trim() : '';
    this.error = clean.length > 0 ? clean : FALLBACK_LOCK_ERROR;
    this.overlay.setError(this.error);
  }

  private clearError(): void {
    this.error = null;
    this.overlay.setError(null);
  }

  private setFps(fps: number): void {
    if (this.disposed) return;
    const value = Number.isFinite(fps) ? Math.min(999, Math.max(0, Math.round(fps))) : DEFAULT_FPS;
    const text = `${value} FPS`;
    if (this.refs.fps.textContent !== text) this.refs.fps.textContent = text;
  }

  // --- Händelser ------------------------------------------------------------

  private onHudUpdate(snapshot: HudSnapshot): void {
    if (this.disposed) return;
    // hud.alive är sanningen: dör spelaren ska hitmarker/kill-confirm bort direkt.
    if (snapshot.alive === false) this.feedback.clearTransient();
    this.hud.setSnapshot(snapshot);
    this.scoreboard.update(snapshot);
  }

  private onScoreboardChanged(visible: boolean): void {
    if (this.disposed) return;
    this.scoreboard.setRequested(visible === true);
  }

  private onHit(hit: GameEventMap['combat:hit']): void {
    if (this.disposed || this.phase !== 'playing') return;
    if (hit.attackerId !== 'player') return;
    this.feedback.showHit(hit);
  }

  private onKill(kill: GameEventMap['combat:kill']): void {
    if (this.disposed || this.phase !== 'playing') return;
    this.feedback.addKill(kill);
    if (kill.playerKill === true) this.feedback.showKill(kill.headshot === true);
  }

  private onPlayerDied(respawnIn: number, byName: string): void {
    if (this.disposed) return;
    this.hud.onDied(respawnIn, byName);
    this.feedback.clearTransient();
  }

  private onMatchStarted(killLimit: number, durationSeconds: number): void {
    if (this.disposed) return;
    this.feedback.clearAll();
    this.scoreboard.reset();
    this.hud.resetForMatch(killLimit, durationSeconds);
    this.clearError();
  }

  private onMatchEnded(end: GameEventMap['match:ended']): void {
    if (this.disposed) return;
    this.lastEnd = end;
    this.feedback.clearTransient();
    this.scoreboard.setRequested(false);
    if (this.phase !== 'ended') this.setPhase('ended');
    else this.overlay.showEnded(end);
  }

  // --- Knappar och tangentbord ---------------------------------------------

  /** Synkron emit i klickgesten – main kan begära pointer lock direkt. */
  private readonly onStartClick = (): void => {
    if (this.disposed || (this.phase !== 'menu' && this.phase !== 'paused')) return;
    this.clearError();
    this.events.emit('ui:start-requested');
  };

  private readonly onRestartClick = (): void => {
    if (this.disposed || this.phase !== 'ended') return;
    this.clearError();
    this.events.emit('ui:restart-requested');
  };

  private readonly onMenuClick = (): void => {
    if (this.disposed || (this.phase !== 'paused' && this.phase !== 'ended')) return;
    this.clearError();
    this.events.emit('ui:menu-requested');
  };

  /** Tab-fälla medan överlägget är öppet. Under playing sköter input laget Tab. */
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.disposed || this.phase === null || this.phase === 'playing') return;
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
    this.overlay.handleTab(event);
  };
}
