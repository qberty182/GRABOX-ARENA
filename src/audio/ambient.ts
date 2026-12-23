/**
 * GRÅBOX — low outdoor bed: wind across the arena and a distant sea swell.
 *
 * Two looping, decorrelated stereo noise layers shaped by wide band-passes and
 * three sub-audio LFOs (0.06–0.11 Hz, far below hearing). Nothing is musical,
 * nothing is scheduled on timers: the bed is created lazily when the game is
 * actually playing and its output fades in/out with the phase. The manager
 * suspends the whole context when the phase ends, and `dispose` stops and
 * disconnects every source.
 */

// The mix's compressor adds automatic makeup gain to quiet material, so these
// layer gains are calibrated by offline render to land the bed at about
// –37 dBFS RMS (peaks ≈ 0.07) at a `level` of 0.06: audible in lulls, never in
// the way of gunfire or footsteps.
const WIND_GAIN = 0.38;
const SEA_GAIN = 0.13;
const FADE_IN_TAU = 0.3;
const FADE_OUT_TAU = 0.12;

export class AmbientBed {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private sources: AudioScheduledSourceNode[] = [];
  private active = false;
  private disposed = false;
  private readonly level: number;

  constructor(level = 0.06) {
    this.level = level;
  }

  get attached(): boolean {
    return this.out !== null;
  }

  /** Build and start the looping bed on `ctx`, feeding `destination`. Idempotent per context. */
  attach(ctx: AudioContext, destination: AudioNode): boolean {
    if (this.disposed) return false;
    if (this.ctx) return this.ctx === ctx;
    try {
      const out = ctx.createGain();
      out.gain.value = 0.0001;
      out.connect(destination);

      // Wind: brown-ish rumble through a wide low band-pass, breathing slowly.
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 300;
      windFilter.Q.value = 0.55;
      const windGain = ctx.createGain();
      windGain.gain.value = WIND_GAIN;
      const wind = this.bedSource(ctx, this.noiseBuffer(ctx, 3.2, false), 0.93);
      wind.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(out);
      this.lfo(ctx, 0.11, WIND_GAIN * 0.32, windGain.gain);
      this.lfo(ctx, 0.073, 80, windFilter.frequency);

      // Sea: brighter pink-ish hiss swelling like slow surf, a little behind the wind.
      const seaFilter = ctx.createBiquadFilter();
      seaFilter.type = 'bandpass';
      seaFilter.frequency.value = 1100;
      seaFilter.Q.value = 0.5;
      const seaGain = ctx.createGain();
      seaGain.gain.value = SEA_GAIN;
      const sea = this.bedSource(ctx, this.noiseBuffer(ctx, 4.1, true), 0.84);
      sea.connect(seaFilter);
      seaFilter.connect(seaGain);
      seaGain.connect(out);
      this.lfo(ctx, 0.058, SEA_GAIN * 0.45, seaGain.gain);

      for (const source of this.sources) {
        try {
          source.start();
        } catch {
          /* already started or context closed */
        }
      }
      this.ctx = ctx;
      this.out = out;
      this.active = false;
      return true;
    } catch {
      this.reset();
      return false;
    }
  }

  /** Fade the bed in or out. Only the manager decides when that is allowed. */
  setActive(on: boolean): void {
    if (!this.ctx || !this.out || this.disposed || this.active === on) return;
    this.active = on;
    try {
      const now = this.ctx.currentTime;
      const gain = this.out.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(on ? this.level : 0.0001, now, on ? FADE_IN_TAU : FADE_OUT_TAU);
    } catch {
      /* silent bed is fine */
    }
  }

  /** Tear the graph down but allow a later `attach` on a fresh context. */
  reset(): void {
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {
        /* not started or already stopped */
      }
      try {
        source.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.sources.length = 0;
    const out = this.out;
    this.out = null;
    this.ctx = null;
    this.active = false;
    if (out) {
      try {
        out.disconnect();
      } catch {
        /* ignore */
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    this.reset();
  }

  private bedSource(ctx: AudioContext, buffer: AudioBuffer, rate: number): AudioBufferSourceNode {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    this.sources.push(source);
    return source;
  }

  /** Sub-audio sine that gently rocks an AudioParam around its base value. */
  private lfo(ctx: AudioContext, rate: number, depth: number, param: AudioParam): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = depth;
    osc.connect(gain);
    gain.connect(param);
    this.sources.push(osc);
  }

  /** Stereo, decorrelated, normalised loop material: brown-ish wind or pink-ish surf. */
  private noiseBuffer(ctx: AudioContext, seconds: number, surf: boolean): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = buffer.getChannelData(channel);
      let colour = 0;
      let energy = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        if (surf) {
          colour = colour * 0.84 + white * 0.16;
          data[i] = white * 0.4 + colour * 0.9;
        } else {
          colour = (colour + white * 0.02) / 1.02;
          data[i] = colour * 3.4;
        }
        energy += data[i] * data[i];
      }
      // Normalise to a known RMS so the bed level stays predictable.
      const rms = Math.sqrt(energy / length) || 1;
      const scale = 0.55 / rms;
      for (let i = 0; i < length; i += 1) data[i] *= scale;
    }
    return buffer;
  }
}
