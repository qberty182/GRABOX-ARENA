import { makeImpulse, makeNoise } from './synth';

/**
 * GRÅBOX — master mix.
 *
 * Builds the fixed part of the graph once per AudioContext:
 *   voices → master → duck → limiter → destination
 *   voices → reverb → lowpass → wet → master
 *   stingers → stinger → limiter                 (not faded with the phase)
 *   stingers → stingerReverb → lowpass → wet → stinger
 *   announcer → voice → limiter                   (own channel, not faded/ducked)
 * The compressor is a safety net, not a sound designer: threshold –15 dBFS,
 * 8:1, 3 ms attack, 6 dB knee. It also adds the node's automatic makeup gain to
 * quiet material (measured ≈ +6.6 dB in Chrome), so every source level below is
 * calibrated by offline render. Even a full-magazine dump stays under 0 dBFS:
 * measured peaks ≈ –2.3 dBFS and zero clipped samples.
 *
 * The extra `duck` gain is a transparent 1.0 in normal play. While an announcer
 * line speaks it is lowered to VOICE_DUCK_GAIN, so weapons, footsteps and the
 * ambient bed step back slightly without touching the announcer's own channel.
 */

export interface Mix {
  /** Phase-faded bus for all ordinary voices (and the ambient bed). */
  master: GainNode;
  /** Room send used by ordinary voices. */
  reverb: ConvolverNode;
  /** Shared 2 s white-noise source buffer. */
  noise: AudioBuffer;
  /** Unfaded bus reserved for match stingers. */
  stinger: GainNode;
  /** Room send owned by the stinger bus. */
  stingerReverb: ConvolverNode;
  /** Dedicated, unfaded announcer channel. It bypasses both the phase fade and the duck stage. */
  voice: GainNode;
  /** Gain stage between the ordinary master and the limiter (1 = open, VOICE_DUCK_GAIN = ducked). */
  duck: GainNode;
}

export const MASTER_GAIN = 0.78;
/** Subtle −2.85 dB duck of ordinary voices while an announcer line is speaking. */
export const VOICE_DUCK_GAIN = 0.72;

/** Throws if the context cannot build the graph; the caller closes the context. */
export function createMix(ctx: AudioContext): Mix {
  const master = ctx.createGain();
  master.gain.value = 0;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -15;
  limiter.knee.value = 6;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.16;

  const stinger = ctx.createGain();
  stinger.gain.value = 1;
  const duck = ctx.createGain();
  duck.gain.value = 1;
  master.connect(duck);
  duck.connect(limiter);
  stinger.connect(limiter);
  limiter.connect(ctx.destination);

  // Announcer voice has its own channel straight into the limiter: it is not
  // faded with the phase (victory/defeat plays after `ended`) and is never
  // ducked by its own line. The Announcer module owns its output level.
  const voice = ctx.createGain();
  voice.gain.value = 1;
  voice.connect(limiter);

  const impulse = makeImpulse(ctx);
  const reverb = ctx.createConvolver();
  reverb.buffer = impulse;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2600;
  const wet = ctx.createGain();
  wet.gain.value = 0.22;
  reverb.connect(tone);
  tone.connect(wet);
  wet.connect(master);

  // Stingers get their own room that survives the master fade.
  const stingerReverb = ctx.createConvolver();
  stingerReverb.buffer = impulse;
  const stingerTone = ctx.createBiquadFilter();
  stingerTone.type = 'lowpass';
  stingerTone.frequency.value = 3000;
  const stingerWet = ctx.createGain();
  stingerWet.gain.value = 0.28;
  stingerReverb.connect(stingerTone);
  stingerTone.connect(stingerWet);
  stingerWet.connect(stinger);

  return { master, reverb, noise: makeNoise(ctx), stinger, stingerReverb, voice, duck };
}

/** Smoothly move an AudioParam to `value`; falls back to a direct set if blocked. */
export function fadeParam(ctx: AudioContext, param: AudioParam, value: number, tau: number): void {
  try {
    const now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, tau);
  } catch {
    try {
      param.value = value;
    } catch {
      /* ignore */
    }
  }
}
