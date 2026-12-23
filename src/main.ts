import './styles.css';
import type { AnnouncerDebug } from './audio/announcer';
import { AudioManager } from './audio/audio';
import { assetStatus, type AssetState } from './core/asset-status';
import { FixedStepEngine } from './core/engine';
import { events, type GamePhase } from './core/events';
import { InputController } from './core/input';
import { SettingsStore } from './core/settings-store';
import {
  FIXED_DT,
  MAX_FRAME_DELTA,
  MAX_SUBSTEPS,
} from './data/config';
import { resolveMatchRules } from './data/match';
import { HARBOR_01 } from './data/maps';
import type { GameSettings } from './data/settings';
import { GameRenderer } from './render/renderer';
import type { ViewModelDebug } from './render/viewmodel';
import { MatchController } from './sim/match';
import type { DebugSnapshot, HudSnapshot } from './sim/types';
import { GameUi } from './ui/game-ui';

interface GraboxDebugApi {
  getState: () => DebugSnapshot & { phase: GamePhase };
  getHud: () => HudSnapshot;
  /** Read-only status for downloaded models, textures and sound samples. */
  getAssets: () => Record<string, AssetState>;
  /** Read-only first-person animation state (idle/walk/sprint/ads/fire/reload/equip/swap). */
  getViewModel: () => ViewModelDebug;
  /** Read-only combat effect pool usage (casings, decals, tracers). */
  getEffects: () => ReturnType<GameRenderer['getCombatFxDebug']>;
  /** Read-only copy of the player's current settings (hip/ADS/scope sensitivity + reticle). */
  getSettings: () => GameSettings;
  /** Read-only announcer state: volume, active/pending callouts, loaded clips and fallback. */
  getAnnouncer: () => AnnouncerDebug;
}

declare global {
  interface Window {
    __GRABOX__?: GraboxDebugApi;
  }
}

function showFatalPanel(uiRoot: HTMLElement, message: string): void {
  const panel = document.createElement('div');
  panel.setAttribute('role', 'alert');
  panel.style.cssText =
    'position:fixed;inset:0;display:grid;place-items:center;padding:2rem;' +
    'background:#0d0d0c;color:#f2eee4;font:500 16px/1.6 system-ui,sans-serif;text-align:center;';
  panel.textContent = message;
  uiRoot.replaceChildren(panel);
}

function showFatalError(uiRoot: HTMLElement, error: unknown): void {
  console.error('[GRÅBOX] Could not start the 3D renderer.', error);
  showFatalPanel(
    uiRoot,
    'The 3D view could not be started. Check that your browser supports WebGL and reload the page.',
  );
}

function boot(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#viewport');
  const uiRoot = document.querySelector<HTMLElement>('#ui-root');
  if (!canvas || !uiRoot) {
    throw new Error('GRÅBOX: #viewport or #ui-root is missing from index.html.');
  }

  let renderer: GameRenderer;
  try {
    renderer = new GameRenderer(canvas, HARBOR_01, events);
  } catch (error) {
    showFatalError(uiRoot, error);
    return;
  }

  const settings = new SettingsStore();
  const ui = new GameUi(uiRoot, events, settings);
  const audio = new AudioManager(events, settings);
  const input = new InputController(canvas, events, settings);
  const rules = resolveMatchRules(window.location.search);
  const match = new MatchController(HARBOR_01, rules);

  let phase: GamePhase = 'menu';

  const engine = new FixedStepEngine({
    step: FIXED_DT,
    maxFrameDelta: MAX_FRAME_DELTA,
    maxSubSteps: MAX_SUBSTEPS,
    events,
    update: (dt) => {
      match.update(dt, input.sample());
    },
    render: () => {
      renderer.render(match.getRenderFrame());
    },
  });

  const setPhase = (next: GamePhase): void => {
    if (next === phase) return;
    phase = next;
    engine.setPaused(next !== 'playing');
    if (next !== 'playing') input.clear();
    events.emit('game:phase', { phase: next });
  };

  const beginFromGate = (): void => {
    match.start();
    input.requestLock();
  };

  const offStart = events.on('ui:start-requested', () => {
    if (phase === 'playing') return;
    if (phase === 'menu' || phase === 'ended') {
      beginFromGate();
    } else {
      // Pausad: fortsätt samma match, behåll poäng, timer och vapen.
      input.requestLock();
    }
  });

  const offRestart = events.on('ui:restart-requested', () => {
    if (phase === 'ended' || phase === 'menu') beginFromGate();
  });

  const offMenu = events.on('ui:menu-requested', () => {
    if (phase === 'playing' || phase === 'paused' || phase === 'ended') {
      setPhase('menu');
      input.exitLock();
      match.start();
    }
  });

  const offLock = events.on('input:lock-changed', ({ locked }) => {
    if (locked) {
      if (phase !== 'playing') setPhase('playing');
    } else if (phase === 'playing') {
      setPhase('paused');
    }
  });

  const offLockError = events.on('input:lock-error', ({ message }) => {
    events.emit('game:lock-error', { message });
  });

  const offEnded = events.on('match:ended', () => {
    setPhase('ended');
    input.exitLock();
  });

  const onVisibilityChange = (): void => {
    if (document.hidden && document.pointerLockElement === canvas) {
      document.exitPointerLock();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const debug: GraboxDebugApi = {
    getState: () => ({ phase, ...match.getDebugState() }),
    getHud: () => match.getHudState(),
    getAssets: () => assetStatus.snapshot(),
    getViewModel: () => renderer.getViewModelDebug(),
    getEffects: () => renderer.getCombatFxDebug(),
    getSettings: () => settings.snapshot(),
    getAnnouncer: () => audio.getAnnouncerDebug(),
  };
  window.__GRABOX__ = debug;

  const cleanup = (): void => {
    offStart();
    offRestart();
    offMenu();
    offEnded();
    offLock();
    offLockError();
    window.removeEventListener('grabox:render-error', onRenderError);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (window.__GRABOX__ === debug) delete window.__GRABOX__;
    engine.stop();
    input.dispose();
    ui.dispose();
    audio.dispose();
    renderer.dispose();
  };

  // The renderer stops its draw loop and announces unexpected render failures.
  // Turn that into a readable message instead of leaving a frozen frame behind.
  const onRenderError = (event: Event): void => {
    const detail = (event as CustomEvent<{ message?: unknown }>).detail;
    const reason =
      detail && typeof detail.message === 'string' && detail.message.trim().length > 0
        ? ` Technical details: ${detail.message.trim().slice(0, 180)}`
        : '';
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    cleanup();
    showFatalPanel(
      uiRoot,
      `The 3D view encountered an error and drawing was stopped. Reload the page to restart.${reason}`,
    );
  };
  window.addEventListener('grabox:render-error', onRenderError);
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) cleanup();
  });

  engine.setPaused(true);
  engine.start();
  events.emit('game:phase', { phase });
}

boot();
