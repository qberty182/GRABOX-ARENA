import { clamp, jitter, noiseHit, toneHit, type VoiceBus } from './bus';
import { centsToRate } from './variation';

/**
 * GRÅBOX — combat and match feedback.
 *
 * The player must be able to tell these apart with eyes on the crosshair:
 *   hitmarker    crisp high tick + short tonal "tock" (~45 ms); a headshot
 *                lifts it and adds a bright ping layer (`playHeadshotPing`)
 *   kill         dull metallic thunk + bright two-tone chime (~0.27 s)
 *   damaged      hard low thud + gritty noise, scaled by damage
 *   died         sub drop + a fading ear-ring (~1.1 s)
 *   respawn      soft rising whoosh + two notes
 *   match start  low pulse + rising two-note klang
 *   match end    won: D-major fanfare; lost: falling low close
 * They are pitched well apart and all levels are low enough for the limiter.
 */

/** Clean bell-like voice: triangle fundamental with a quiet octave sparkle. */
function bell(bus: VoiceBus, freq: number, at: number, gain: number, decay: number, wet = 0.8): void {
  toneHit(bus, { freq, gain, attack: 0.006, decay, at, type: 'triangle', wet });
  toneHit(bus, { freq: freq * 2, gain: gain * 0.28, attack: 0.004, decay: decay * 0.62, at, type: 'sine', wet: wet + 0.1 });
}

/** Controlled variation from the combat gate, applied to the synth feedback voices. */
export interface HitVoiceOptions {
  /** Pitch shift in cents (0 = unshifted). */
  detuneCents?: number;
  /** Gain multiplier on the calibrated synth level (1 = unchanged). */
  gain?: number;
}

/**
 * Crisp hit confirmation. Headshots lift both the tick and the tonal "tock".
 * `options` carries the same gate detune/gain the sample path used; without
 * it the voice behaves exactly as before.
 */
export function playHitmarker(bus: VoiceBus, headshot: boolean, options: HitVoiceOptions = {}): void {
  const rate = centsToRate(Number.isFinite(options.detuneCents) ? (options.detuneCents ?? 0) : 0);
  // Fallback gets the same ×2.78 boost as the CC0 hit sample (CombatAudio),
  // so the clamp must allow the boosted gated gain through.
  const trim = clamp(Number.isFinite(options.gain) ? (options.gain ?? 1) : 1, 0, 3);
  const lift = headshot ? 1.16 : 1;
  const tock = (headshot ? 1900 : 1560) * rate;
  noiseHit(bus, {
    type: 'highpass',
    freq: 3600 * lift * rate,
    toFreq: 2600 * lift * rate,
    q: 0.7,
    gain: 0.31 * lift * trim,
    attack: 0.0008,
    decay: 0.014,
    rate: 1.2,
    wet: 0.12,
  });
  toneHit(bus, { freq: tock, toFreq: tock * 0.9, gain: 0.35 * lift * trim, attack: 0.001, decay: 0.036, type: 'triangle', wet: 0.15 });
  toneHit(bus, { freq: tock * 1.48, toFreq: tock * 1.34, gain: 0.155 * lift * trim, attack: 0.001, decay: 0.026, at: 0.002, wet: 0.15 });
  if (headshot) {
    toneHit(bus, { freq: tock * 2, toFreq: tock * 1.85, gain: 0.065 * trim, attack: 0.001, decay: 0.03, at: 0.004, wet: 0.2 });
  }
}

/**
 * Extra bright ping layered on every headshot on top of the CC0 `hit` sample,
 * so a headshot reads clearly brighter and more metallic than a body hit. It
 * stays short (~50 ms) and uses the same gate detune/gain as the hit that
 * triggered it. Since the near-field pass its base layer sum is 0.6018 (×5.1), so
 * the ping remains audible over the dry player-shot attack while the boosted
 * hit sample stays the primary hit cue.
 */
export function playHeadshotPing(bus: VoiceBus, options: HitVoiceOptions = {}): void {
  const rate = centsToRate(Number.isFinite(options.detuneCents) ? (options.detuneCents ?? 0) : 0);
  const trim = clamp(Number.isFinite(options.gain) ? (options.gain ?? 1) : 1, 0, 1.25);
  // ×5,1 (+14,1 dB) sedan närfältsljudpasset: pinget ska höras över den torra
  // attacken. Fortfarande en kort, ljus ton långt över hit-sampelns tock.
  toneHit(bus, { freq: 3350 * rate, toFreq: 3150 * rate, gain: 0.2805 * trim, attack: 0.001, decay: 0.042, at: 0.001, type: 'triangle', wet: 0.28 });
  toneHit(bus, { freq: 5030 * rate, toFreq: 4860 * rate, gain: 0.1428 * trim, attack: 0.001, decay: 0.03, at: 0.003, type: 'sine', wet: 0.32 });
  noiseHit(bus, { type: 'highpass', freq: 6200 * rate, toFreq: 5200 * rate, q: 0.8, gain: 0.1785 * trim, attack: 0.0008, decay: 0.014, at: 0.001, wet: 0.2 });
}

/**
 * Kill confirm: a low metallic thunk followed by a rising two-tone chime.
 * It shares almost no spectrum with the hitmarker, so both can play together
 * on a lethal hit without muddying each other.
 */
export function playKillConfirm(bus: VoiceBus, headshot: boolean): void {
  const lift = headshot ? 1.1 : 1;
  const first = headshot ? 1318.51 : 1174.66; // E6 / D6
  const second = headshot ? 1975.53 : 1760; // B6 / A6
  // Dull thunk + a small metallic edge.
  toneHit(bus, { freq: 158, toFreq: 58, gain: 0.42 * lift, attack: 0.003, decay: 0.13, wet: 0.3 });
  toneHit(bus, { freq: 78, toFreq: 42, gain: 0.2 * lift, attack: 0.004, decay: 0.12, type: 'triangle', wet: 0.25 });
  noiseHit(bus, { type: 'lowpass', freq: 620, toFreq: 180, q: 0.7, gain: 0.2, attack: 0.004, decay: 0.08, rate: 0.8, wet: 0.35 });
  noiseHit(bus, { type: 'bandpass', freq: 2100, q: 3, gain: 0.085, attack: 0.002, decay: 0.055, at: 0.006, wet: 0.6 });
  // Rising confirm chime.
  bell(bus, first, 0.045, 0.17 * lift, 0.11, 0.8);
  bell(bus, second, 0.105, 0.19 * lift, 0.15, 0.9);
  if (headshot) bell(bus, second * 1.5, 0.165, 0.075, 0.13, 1);
}

/** Being hit: short hard thud + grit, louder for heavier damage but never piercing. */
export function playPlayerDamaged(bus: VoiceBus, damage: number): void {
  const raw = Number.isFinite(damage) ? Math.max(0, damage) : 15;
  const amount = clamp(raw / 40, 0.3, 1);
  const vary = jitter(0.06);
  toneHit(bus, { freq: 128 * vary, toFreq: 44, gain: 0.3 + amount * 0.27, attack: 0.003, decay: 0.11 + amount * 0.05, wet: 0.2 });
  toneHit(bus, { freq: 74 * vary, toFreq: 36, gain: 0.16 + amount * 0.15, attack: 0.004, decay: 0.12, type: 'triangle', wet: 0.15 });
  noiseHit(bus, {
    type: 'lowpass',
    freq: 1100,
    toFreq: 220,
    q: 0.8,
    gain: 0.2 + amount * 0.2,
    attack: 0.002,
    decay: 0.075 + amount * 0.03,
    rate: 0.85,
    wet: 0.25,
  });
  noiseHit(bus, {
    type: 'bandpass',
    freq: 1800 * vary,
    toFreq: 900,
    q: 1.2,
    gain: 0.08 + amount * 0.07,
    attack: 0.002,
    decay: 0.035,
    wet: 0.15,
  });
}

/** Death: a sub drop that empties the chest and a ringing ear-lock that fades out. */
export function playPlayerDied(bus: VoiceBus): void {
  toneHit(bus, { freq: 118, toFreq: 26, gain: 0.82, attack: 0.006, decay: 0.62, wet: 0.35 });
  toneHit(bus, { freq: 66, toFreq: 24, gain: 0.38, attack: 0.01, decay: 0.5, type: 'triangle', wet: 0.25 });
  noiseHit(bus, { type: 'lowpass', freq: 520, toFreq: 70, q: 0.7, gain: 0.32, attack: 0.01, decay: 0.4, rate: 0.7, wet: 0.3 });
  noiseHit(bus, { type: 'bandpass', freq: 340, toFreq: 120, q: 0.9, gain: 0.2, attack: 0.008, decay: 0.28, at: 0.02, wet: 0.3 });
  // Tinnitus: very quiet, slow-attack sine partials, not a beep.
  toneHit(bus, { freq: 3200, toFreq: 2820, gain: 0.065, attack: 0.05, decay: 1.1, wet: 0.2 });
  toneHit(bus, { freq: 4780, toFreq: 4300, gain: 0.022, attack: 0.09, decay: 0.95, wet: 0.2 });
}

/** Respawn: soft upward whoosh and a rising D5→A5 acknowledgement. */
export function playRespawn(bus: VoiceBus): void {
  noiseHit(bus, { type: 'bandpass', freq: 320, toFreq: 1700, q: 0.8, gain: 0.06, attack: 0.09, decay: 0.2, rate: 0.9, wet: 0.35 });
  bell(bus, 587.33, 0.03, 0.062, 0.2, 0.55);
  bell(bus, 880, 0.14, 0.07, 0.27, 0.55);
  noiseHit(bus, { type: 'highpass', freq: 4200, q: 0.6, gain: 0.014, attack: 0.08, decay: 0.25, at: 0.14, wet: 0.7 });
}

/** Match start: a low pulse and a rising two-note klang so the round begins with intent. */
export function playMatchStart(bus: VoiceBus): void {
  toneHit(bus, { freq: 92, toFreq: 46, gain: 0.38, attack: 0.008, decay: 0.3, wet: 0.3 });
  noiseHit(bus, { type: 'bandpass', freq: 900, toFreq: 3800, q: 0.7, gain: 0.065, attack: 0.1, decay: 0.25, at: 0.02, wet: 0.9 });
  bell(bus, 587.33, 0.02, 0.15, 0.22, 1);
  bell(bus, 880, 0.13, 0.16, 0.3, 1);
}

/**
 * Match end stinger. The caller routes it through a bus that bypasses the
 * phase-driven master fade, so it stays audible while the pass fades out.
 * Won: a rising D-major fanfare. Lost: a low G-minor falling close.
 */
export function playMatchEnd(bus: VoiceBus, playerWon: boolean): void {
  if (playerWon) {
    toneHit(bus, { freq: 98, toFreq: 44, gain: 0.4, attack: 0.006, decay: 0.38, wet: 0.3 });
    toneHit(bus, { freq: 49, toFreq: 36, gain: 0.18, attack: 0.008, decay: 0.36, type: 'triangle', wet: 0.2 });
    bell(bus, 587.33, 0.02, 0.15, 0.2, 1); // D5
    bell(bus, 739.99, 0.16, 0.16, 0.2, 1); // F#5
    bell(bus, 880, 0.3, 0.18, 0.22, 1); // A5
    bell(bus, 1174.66, 0.45, 0.2, 0.5, 1.1); // D6
    noiseHit(bus, { type: 'highpass', freq: 5200, q: 0.6, gain: 0.035, attack: 0.12, decay: 0.46, at: 0.44, wet: 1.1 });
    return;
  }
  // Low, falling three-note close with a soft sub underneath.
  toneHit(bus, { freq: 84, toFreq: 28, gain: 0.5, attack: 0.01, decay: 0.6, wet: 0.3 });
  noiseHit(bus, { type: 'lowpass', freq: 320, toFreq: 90, q: 0.7, gain: 0.14, attack: 0.06, decay: 0.5, at: 0.3, rate: 0.7, wet: 0.4 });
  const close = (freq: number, at: number, gain: number, decay: number): void => {
    toneHit(bus, { freq, gain, attack: 0.02, decay, at, type: 'sine', wet: 1.1 });
    toneHit(bus, { freq: freq / 2, gain: gain * 0.45, attack: 0.03, decay: decay * 0.9, at, type: 'triangle', wet: 0.8 });
  };
  close(196, 0.02, 0.16, 0.34); // G3
  close(155.56, 0.22, 0.15, 0.4); // Eb3
  close(116.54, 0.44, 0.17, 0.6); // Bb2
}
