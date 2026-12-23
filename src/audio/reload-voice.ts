import type { WeaponId } from '../data/weapons';
import type { VoiceBus } from './bus';
import type { SampleBank } from './sample-bank';
import { playReloadStart } from './sfx-weapons';

/**
 * GRÅBOX — one reload sequence at a time.
 *
 * When a real CC0 reload recording is available it is played through the
 * group; otherwise `playReloadStart` schedules the synthetic magazine/bolt
 * layers ahead on the audio clock. To cancel cleanly when the reload ends, is
 * aborted by a weapon switch, or the phase changes, everything is routed
 * through a group gain owned here. Cancelling fades that group to silence and
 * disconnects it shortly after.
 */
export class ReloadVoice {
  private group: GainNode | null = null;
  private ctx: AudioContext | null = null;
  private readonly cleanups: number[] = [];
  private disposed = false;

  start(bus: VoiceBus, weaponId: WeaponId, duration: number, samples?: SampleBank): void {
    if (this.disposed) return;
    this.cancel(0.02);
    try {
      const group = bus.ctx.createGain();
      group.gain.value = 1;
      group.connect(bus.master);
      this.group = group;
      this.ctx = bus.ctx;
      const grouped: VoiceBus = { ...bus, master: group };
      const fitTo = Math.max(0.6, duration * (weaponId === 'marksman' ? 0.84 : 0.9));
      const played = samples?.play(grouped, `reload:${weaponId}`, {
        gain: weaponId === 'marksman' ? 0.96 : 0.88,
        fitTo,
        wet: 0.16,
      });
      if (!played) playReloadStart(grouped, weaponId, duration);
    } catch {
      /* a dropped reload must never interrupt play */
    }
  }

  /** Fade out the current sequence; a no-op when nothing is playing. */
  cancel(fade = 0.03): void {
    const group = this.group;
    const ctx = this.ctx;
    this.group = null;
    this.ctx = null;
    if (!group) return;
    try {
      if (ctx) {
        const now = ctx.currentTime;
        group.gain.cancelScheduledValues(now);
        group.gain.setTargetAtTime(0.0001, now, Math.max(0.005, fade / 3));
      } else {
        group.gain.value = 0;
      }
    } catch {
      /* ignore */
    }
    const timer = window.setTimeout(() => {
      const index = this.cleanups.indexOf(timer);
      if (index >= 0) this.cleanups.splice(index, 1);
      try {
        group.disconnect();
      } catch {
        /* ignore */
      }
    }, Math.max(80, fade * 1000 + 80));
    this.cleanups.push(timer);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const timer of this.cleanups) window.clearTimeout(timer);
    this.cleanups.length = 0;
    const group = this.group;
    this.group = null;
    this.ctx = null;
    if (group) {
      try {
        group.disconnect();
      } catch {
        /* ignore */
      }
    }
  }
}
