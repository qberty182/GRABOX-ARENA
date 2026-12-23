import type { PlayerInputFrame } from '../sim/types';
import { DEFAULT_SETTINGS } from '../data/settings';
import type { WeaponId } from '../data/weapons';
import type { EventBus, GameEventMap } from './events';
import { lookScaleFor } from './look-sensitivity';
import type { SettingsStore } from './settings-store';

const MOVE_CODES = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
]);
const SPRINT_CODES = new Set(['ShiftLeft', 'ShiftRight']);
const CROUCH_CODES = new Set(['KeyC', 'ControlLeft', 'ControlRight']);
const WEAPON_SLOTS = new Map<string, number>([
  ['Digit1', 0], ['Digit2', 1], ['Digit3', 2],
]);
const HANDLED_CODES = new Set([
  ...MOVE_CODES, ...SPRINT_CODES, ...CROUCH_CODES, ...WEAPON_SLOTS.keys(),
  'Space', 'Escape', 'Tab', 'KeyR',
]);

/** Clamp one raw mouse event so a browser spike cannot teleport the view. */
const MAX_MOUSE_STEP = 220;

export const LOCK_ERROR_MESSAGE =
  'The mouse could not be locked. Click again and allow mouse lock for this page.';

/**
 * Owns pointer lock and all raw browser input.
 * The simulation never sees DOM events — only `sample()` snapshots.
 * Tab-hållet skickas separat som `input:scoreboard-changed`; skott, ADS,
 * crouch, omladdning, vapenval och hjul är edge-/hålltillstånd i ramen.
 */
export class InputController {
  private readonly canvas: HTMLCanvasElement;
  private readonly events: EventBus<GameEventMap>;
  private readonly settings: Pick<SettingsStore, 'current'> | null;
  private readonly off: Array<() => void> = [];
  private readonly pressed = new Set<string>();
  private readonly mouse = new Set<number>();

  private locked = false;
  private activeWeapon: WeaponId = 'carbine';
  private jumpQueued = false;
  private reloadQueued = false;
  private slotQueued: number | null = null;
  private cycleQueued: -1 | 0 | 1 = 0;
  private lookX = 0;
  private lookY = 0;
  private scoreboardVisible = false;
  private lastErrorAt = -Infinity;
  private disposed = false;

  constructor(
    canvas: HTMLCanvasElement,
    events: EventBus<GameEventMap>,
    settings?: Pick<SettingsStore, 'current'> | null,
  ) {
    this.canvas = canvas;
    this.events = events;
    this.settings = settings ?? null;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mousedown', this.onMouseDown);
    document.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('wheel', this.onWheel, { passive: false });
    document.addEventListener('contextmenu', this.onContextMenu);

    // Aktivt vapen styr om scope-multiplikatorn gäller (endast RX-7 i ADS).
    // Karbinen är alltid standard efter matchstart/ny match.
    this.off.push(
      events.on('weapon:switched', ({ weaponId }) => {
        this.activeWeapon = weaponId;
      }),
      events.on('match:started', () => {
        this.activeWeapon = 'carbine';
      }),
    );
  }

  /** Must be called from a user gesture (click/keyboard activation). */
  requestLock(): void {
    if (this.locked || this.disposed) return;
    try {
      const result: unknown = this.canvas.requestPointerLock();
      if (result && typeof (result as PromiseLike<void>).then === 'function') {
        (result as PromiseLike<void>).then(undefined, () => this.reportLockError());
      }
    } catch {
      this.reportLockError();
    }
  }

  /** Lämna pointer lock uttryckligen (t.ex. när matchen tar slut). */
  exitLock(): void {
    this.clear();
    if (document.pointerLockElement === this.canvas) {
      try {
        document.exitPointerLock();
      } catch {
        /* ignore */
      }
    }
  }

  /** Snapshot for exactly one simulation tick. Edge input and mouse deltas are consumed. */
  sample(): PlayerInputFrame {
    const forward =
      Number(this.isDown('KeyW') || this.isDown('ArrowUp')) -
      Number(this.isDown('KeyS') || this.isDown('ArrowDown'));
    const strafe =
      Number(this.isDown('KeyD') || this.isDown('ArrowRight')) -
      Number(this.isDown('KeyA') || this.isDown('ArrowLeft'));
    const adsHeld = this.locked && this.mouse.has(2);
    // Rå musaccumulering är orörd. Inställningarnas faktor följer med i ramen och
    // appliceras exakt en gång i PlayerController.applyLook (legacy-fallback där).
    const lookScale = lookScaleFor(
      this.settings?.current ?? DEFAULT_SETTINGS,
      adsHeld,
      adsHeld && this.activeWeapon === 'marksman',
    );

    const frame: PlayerInputFrame = {
      forward,
      strafe,
      jump: this.jumpQueued,
      sprint: [...SPRINT_CODES].some((code) => this.pressed.has(code)),
      lookX: this.lookX,
      lookY: this.lookY,
      lookScale,
      shoot: this.locked && this.mouse.has(0),
      ads: adsHeld,
      crouch: [...CROUCH_CODES].some((code) => this.pressed.has(code)),
      reload: this.reloadQueued,
      slot: this.slotQueued,
      cycle: this.cycleQueued,
    };

    this.jumpQueued = false;
    this.reloadQueued = false;
    this.slotQueued = null;
    this.cycleQueued = 0;
    this.lookX = 0;
    this.lookY = 0;
    return frame;
  }

  /** Drop held keys, mouse buttons and buffered edges, e.g. on pause/unlock. */
  clear(): void {
    this.pressed.clear();
    this.mouse.clear();
    this.jumpQueued = false;
    this.reloadQueued = false;
    this.slotQueued = null;
    this.cycleQueued = 0;
    this.lookX = 0;
    this.lookY = 0;
    this.setScoreboard(false);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const unsubscribe of this.off) unsubscribe();
    this.off.length = 0;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mousedown', this.onMouseDown);
    document.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('contextmenu', this.onContextMenu);
    this.clear();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  private isDown(code: string): boolean {
    return this.locked && this.pressed.has(code);
  }

  private setScoreboard(visible: boolean): void {
    if (this.scoreboardVisible === visible) return;
    this.scoreboardVisible = visible;
    this.events.emit('input:scoreboard-changed', { visible });
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (!this.locked) return;
    if (event.code === 'Escape') {
      // Browsers normally release pointer lock on Escape themselves; doing it
      // explicitly as well keeps pause predictable when a key event arrives first.
      this.releaseLock();
      return;
    }
    if (!HANDLED_CODES.has(event.code)) return;

    // While the pointer is captured, Tab shows the scoreboard and must never move
    // focus out of the game (Chrome releases pointer lock on focus navigation).
    if (event.code === 'Tab') {
      event.preventDefault();
      this.setScoreboard(true);
      return;
    }
    // Space must jump (not scroll or re-click a focused button); arrows must not scroll.
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;

    this.pressed.add(event.code);
    if (event.code === 'Space') this.jumpQueued = true;
    if (event.code === 'KeyR') this.reloadQueued = true;
    const slot = WEAPON_SLOTS.get(event.code);
    if (slot !== undefined) this.slotQueued = slot;
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (event.code === 'Tab') {
      this.setScoreboard(false);
      return;
    }
    this.pressed.delete(event.code);
  };

  private onMouseDown = (event: MouseEvent): void => {
    if (!this.locked) return;
    if (event.button === 0 || event.button === 2) {
      this.mouse.add(event.button);
      if (event.button === 2) event.preventDefault();
    }
  };

  private onMouseUp = (event: MouseEvent): void => {
    this.mouse.delete(event.button);
  };

  private onWheel = (event: WheelEvent): void => {
    if (!this.locked) return;
    event.preventDefault();
    if (event.deltaY === 0) return;
    const step = event.deltaY > 0 ? 1 : -1;
    this.cycleQueued = Math.max(-1, Math.min(1, this.cycleQueued + step)) as -1 | 0 | 1;
  };

  private onContextMenu = (event: MouseEvent): void => {
    if (this.locked || event.target === this.canvas) event.preventDefault();
  };

  private onBlur = (): void => {
    this.clear();
  };

  private releaseLock(): void {
    this.clear();
    if (document.pointerLockElement === this.canvas) {
      try {
        document.exitPointerLock();
      } catch {
        /* ignore */
      }
    }
  }

  private onMouseMove = (event: MouseEvent): void => {
    if (!this.locked) return;
    this.lookX += this.clampMouse(event.movementX);
    this.lookY += this.clampMouse(event.movementY);
  };

  private onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.canvas;
    if (locked === this.locked) return;
    this.locked = locked;
    this.clear();
    this.events.emit('input:lock-changed', { locked });
  };

  private onPointerLockError = (): void => {
    this.reportLockError();
  };

  private reportLockError(): void {
    if (this.locked || this.disposed) return;
    const now = performance.now();
    if (now - this.lastErrorAt < 400) return;
    this.lastErrorAt = now;
    this.events.emit('input:lock-error', { message: LOCK_ERROR_MESSAGE });
  }

  private clampMouse(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return Math.max(-MAX_MOUSE_STEP, Math.min(MAX_MOUSE_STEP, value));
  }
}
