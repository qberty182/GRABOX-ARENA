import { FPS_INTERVAL_MS } from '../data/config';
import type { EventBus, GameEventMap } from './events';

export interface FixedStepEngineOptions {
  /** Fixed simulation step in seconds. */
  step: number;
  /** Advance the simulation by exactly one step. */
  update: (dt: number) => void;
  /** Draw one frame. `alpha` is the leftover accumulator fraction (0..1). */
  render: (alpha: number, frameDelta: number) => void;
  events?: EventBus<GameEventMap>;
  /** Clamp long frames (tab switches, debugger pauses). */
  maxFrameDelta?: number;
  /** Hard cap on simulation steps per animation frame. */
  maxSubSteps?: number;
  fpsIntervalMs?: number;
}

/**
 * Fixed-timestep game loop.
 *
 * Real frame time goes into an accumulator; the simulation only ever sees
 * `step` seconds. Rendering runs once per animation frame, including while
 * paused, so the scene stays visible behind menus.
 */
export class FixedStepEngine {
  readonly step: number;

  /** Absorbs millisecond-to-second rounding at exact step boundaries. */
  private static readonly EPSILON = 1e-9;

  private readonly update: (dt: number) => void;
  private readonly render: (alpha: number, frameDelta: number) => void;
  private readonly events?: EventBus<GameEventMap>;
  private readonly maxFrameDelta: number;
  private readonly maxSubSteps: number;
  private readonly fpsIntervalMs: number;

  private running = false;
  private paused = false;
  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;

  private frameCount = 0;
  private fpsWindowStart = 0;

  constructor(options: FixedStepEngineOptions) {
    if (!Number.isFinite(options.step) || options.step <= 0) {
      throw new RangeError('Engine step must be a positive number.');
    }
    this.step = options.step;
    this.update = options.update;
    this.render = options.render;
    this.events = options.events;
    this.maxFrameDelta = options.maxFrameDelta ?? 0.1;
    this.maxSubSteps = options.maxSubSteps ?? 12;
    this.fpsIntervalMs = options.fpsIntervalMs ?? FPS_INTERVAL_MS;
  }

  /** Leftover accumulator fraction, useful for interpolating render state. */
  get alpha(): number {
    return this.paused ? 0 : this.accumulator / this.step;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get isRunning(): boolean {
    return this.running;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.resetClock(performance.now());
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    this.resetClock(performance.now());
  }

  private resetClock(now: number): void {
    this.lastTime = now;
    this.accumulator = 0;
    this.fpsWindowStart = now;
    this.frameCount = 0;
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.tick);

    let frameDelta = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (!Number.isFinite(frameDelta) || frameDelta < 0) frameDelta = 0;
    frameDelta = Math.min(frameDelta, this.maxFrameDelta);

    if (this.paused) {
      this.accumulator = 0;
    } else {
      this.accumulator += frameDelta;
      let steps = 0;
      while (
        this.accumulator + FixedStepEngine.EPSILON >= this.step &&
        steps < this.maxSubSteps
      ) {
        this.update(this.step);
        this.accumulator -= this.step;
        steps += 1;
      }
      if (this.accumulator < 0) this.accumulator = 0;
      // A long stall should slow the simulation briefly, never snowball it.
      if (
        steps === this.maxSubSteps &&
        this.accumulator + FixedStepEngine.EPSILON >= this.step
      ) {
        this.accumulator = 0;
      }
    }

    this.render(this.alpha, frameDelta);
    this.reportFps(now);
  };

  private reportFps(now: number): void {
    this.frameCount += 1;
    const elapsed = now - this.fpsWindowStart;
    if (elapsed < this.fpsIntervalMs) return;

    const fps = Math.round((this.frameCount * 1000) / elapsed);
    this.frameCount = 0;
    this.fpsWindowStart = now;
    if (!this.paused) this.events?.emit('fps:update', { fps });
  }
}
