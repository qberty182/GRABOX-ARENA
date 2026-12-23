import type { GamePhase } from '../core/events';
import { AmbientBed } from './ambient';
import type { VoiceBus } from './bus';
import { createMix, fadeParam, MASTER_GAIN, VOICE_DUCK_GAIN, type Mix } from './mix';

/**
 * GRÅBOX — audio rig: owns the AudioContext, the mix, the ambient bed and the
 * phase-driven fade/suspend clock. It knows nothing about game events; the
 * AudioManager decides what to play and calls in here for a voice or a phase.
 *
 * Rules kept here:
 *  - the context is created only from `unlock()` (a CTA gesture);
 *  - ordinary voices exist only while phase === 'playing' and state === 'running';
 *  - leaving `playing` fades the master, fades the ambience out and suspends the
 *    graph after a short grace window (`ended` waits longer so a stinger can run);
 *  - stingers use an unfaded bus and may hold the graph awake briefly;
 *  - the announcer gets its own unfaded channel, and can duck ordinary voices
 *    (weapons, footsteps, ambience) without touching its own output;
 *  - every Web Audio call is guarded, and a closed context is rebuilt on unlock.
 */

const AMBIENT_LEVEL = 0.06;
const SUSPEND_DELAY_MS = 140;
/** Time `ended` keeps the graph awake so a match-end stinger can still start. */
const ENDED_GRACE_MS = 1400;

type AudioContextCtor = new (options?: AudioContextOptions) => AudioContext;

export class AudioRig {
  private readonly ambient = new AmbientBed(AMBIENT_LEVEL);
  private ctx: AudioContext | null = null;
  private mix: Mix | null = null;
  private phase: GamePhase = 'menu';
  private timer: number | null = null;
  private holdUntilMs = 0;
  private unavailable = false;
  private disposed = false;

  /** Current phase as last announced by `game:phase`. */
  get currentPhase(): GamePhase {
    return this.phase;
  }

  /** Live output context, or null until the first CTA gesture has unlocked audio. */
  get context(): AudioContext | null {
    return this.ctx;
  }

  /** Called from the CTA click — the only place a context may be created. */
  unlock(): void {
    if (this.disposed || !this.ensure()) return;
    this.resume();
    if (this.phase === 'playing') this.fade(MASTER_GAIN, 0.04);
  }

  setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase === 'playing') {
      this.clearTimer();
      this.holdUntilMs = 0;
      this.fade(MASTER_GAIN, 0.04);
      this.resume();
      return;
    }
    // `ended` fades a little more gently so the final kill/death cue can breathe
    // under the stinger; pause/menu cut immediately.
    this.fade(0, phase === 'ended' ? 0.09 : 0.03);
    this.ambient.setActive(false);
    this.armSuspend(phase === 'ended' ? ENDED_GRACE_MS : SUSPEND_DELAY_MS);
  }

  /** Ordinary voices: only while the pass is playing and the graph is awake. */
  voice(): VoiceBus | null {
    const { ctx, mix } = this;
    if (!ctx || !mix) return null;
    try {
      if (this.disposed || this.phase !== 'playing' || ctx.state !== 'running') return null;
    } catch {
      return null;
    }
    return { ctx, master: mix.master, reverb: mix.reverb, noise: mix.noise };
  }

  /**
   * Stinger voices bypass the master fade. `requireRunning` is true for
   * match end (the ended grace window keeps the context awake for it) and
   * false for match start, where scheduling on a just-resumed context is fine.
   */
  stingerVoice(requireRunning: boolean): VoiceBus | null {
    const { ctx, mix } = this;
    if (!ctx || !mix) return null;
    try {
      if (this.disposed || ctx.state === 'closed') return null;
      if (requireRunning && ctx.state !== 'running') return null;
    } catch {
      return null;
    }
    return { ctx, master: mix.stinger, reverb: mix.stingerReverb, noise: mix.noise };
  }

  /**
   * Dedicated announcer channel. It deliberately ignores the phase fade so a
   * victory/defeat line started at match end can finish after `ended`; the
   * Announcer owns queueing/cancelling (including pause/menu). A waking context
   * is allowed because the match-start line may be scheduled in the same turn
   * as the CTA's `resume()`.
   */
  announcerVoice(): VoiceBus | null {
    const { ctx, mix } = this;
    if (!ctx || !mix) return null;
    try {
      if (this.disposed || ctx.state === 'closed') return null;
    } catch {
      return null;
    }
    return { ctx, master: mix.voice, reverb: mix.reverb, noise: mix.noise };
  }

  /**
   * Subtle duck of all ordinary voices while an announcer line speaks. The
   * announcer, stingers and limiter are outside this stage, so dialogue keeps
   * its level and the limiter/master settings stay untouched.
   */
  setVoiceDuck(ducked: boolean): void {
    const { ctx, mix } = this;
    if (!ctx || !mix || this.disposed) return;
    try {
      fadeParam(ctx, mix.duck.gain, ducked ? VOICE_DUCK_GAIN : 1, ducked ? 0.045 : 0.14);
    } catch {
      /* ducking is cosmetic; never let it interrupt play */
    }
  }

  /** Resume a context that already exists (only called from gesture-driven flows). */
  resume(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      if (ctx.state === 'running') {
        this.syncAmbience();
        return;
      }
      if (ctx.state === 'closed') return;
      void ctx.resume().then(() => {
        if (!this.disposed) this.syncAmbience();
      }).catch(() => undefined);
    } catch {
      /* stays silent until the next user gesture */
    }
  }

  /** Keep the graph awake for at least `ms`, even if the phase is not playing. */
  hold(ms: number): void {
    this.holdUntilMs = Math.max(this.holdUntilMs, Date.now() + ms);
    if (this.phase !== 'playing') this.armSuspend(0);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearTimer();
    this.ambient.dispose();
    const ctx = this.ctx;
    this.ctx = null;
    this.mix = null;
    if (ctx) {
      try {
        void ctx.close().catch(() => undefined);
      } catch {
        /* already closed or never started */
      }
    }
  }

  private ensure(): boolean {
    if (this.ctx) {
      let closed = false;
      try {
        closed = this.ctx.state === 'closed';
      } catch {
        closed = true;
      }
      if (!closed) return true;
      // The browser closed the context behind our back: drop the dead graph and rebuild.
      this.clearTimer();
      this.ambient.reset();
      this.ctx = null;
      this.mix = null;
    }
    if (this.unavailable || typeof window === 'undefined') return false;
    const legacy = window as Window & { webkitAudioContext?: AudioContextCtor };
    const Ctor = window.AudioContext ?? legacy.webkitAudioContext;
    if (typeof Ctor !== 'function') {
      this.unavailable = true;
      return false;
    }
    let ctx: AudioContext | null = null;
    try {
      ctx = new Ctor({ latencyHint: 'interactive' });
      this.mix = createMix(ctx);
      this.ctx = ctx;
      return true;
    } catch {
      // Blocked, exhausted or unsupported: stay silent, never break the game.
      if (ctx) {
        try {
          void ctx.close().catch(() => undefined);
        } catch {
          /* ignore */
        }
      }
      return false;
    }
  }

  private fade(value: number, tau: number): void {
    if (this.ctx && this.mix) fadeParam(this.ctx, this.mix.master.gain, value, tau);
  }

  /** Wind/sea only when playing and the graph is awake; fades with the phase. */
  private syncAmbience(): void {
    const { ctx, mix } = this;
    if (this.disposed || !ctx || !mix) return;
    let on = false;
    try {
      on = this.phase === 'playing' && ctx.state === 'running';
    } catch {
      on = false;
    }
    if (on && !this.ambient.attached) this.ambient.attach(ctx, mix.master);
    this.ambient.setActive(on);
  }

  /** Arm (or re-arm) the phase pause. Only ever fires while not playing. */
  private armSuspend(minDelayMs: number): void {
    this.clearTimer();
    if (!this.ctx) return;
    const delay = Math.max(minDelayMs, this.holdUntilMs - Date.now() + 80);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      const current = this.ctx;
      if (this.phase === 'playing' || !current) return;
      const remaining = this.holdUntilMs - Date.now();
      if (remaining > 30) {
        this.armSuspend(remaining + 80);
        return;
      }
      try {
        if (current.state === 'running') void current.suspend().catch(() => undefined);
      } catch {
        /* ignore */
      }
    }, Math.max(0, delay));
  }

  private clearTimer(): void {
    if (this.timer === null) return;
    window.clearTimeout(this.timer);
    this.timer = null;
  }
}
