import type { WeaponId } from '../data/weapons';
import type { VoiceBus } from './bus';
import { casingDelaySeconds, playCasingClink } from './casing';
import { NearFieldVoice } from './near-field';
import type { SampleBank } from './sample-bank';
import { playHeadshotPing, playHitmarker } from './sfx-feedback';
import { playShot } from './sfx-weapons';
import { CombatGate } from './variation';

/**
 * GRÅBOX — combat voices that use the controlled variation gate.
 *
 * The player's shot is handed to `NearFieldVoice`: exactly one recorded
 * ElevenLabs WAV through a dry hip↔ADS EQ chain, behind the master/limiter.
 * The old synthetic attack/mech layers and the synth fallback are gone from
 * this path, so one shot can never sound like two tracks. `weapon:fired` also
 * schedules the separate, quiet brass casing clink on the audio clock through
 * its own 150 ms cooldown channel (delayed 0.16–0.34 s).
 *
 * Bot shots keep the recorded sample with distance muffle and reverb; its
 * synthetic recipe is used only when the sample group is missing (one or the
 * other, never both). Bot shots never schedule casing; bot-on-bot kills stay
 * silent (AudioManager). No inner jitter stacks on the controlled gate:
 * SampleBank is called with `rateJitter: 0`, and `playShot` turns its own
 * gain/pitch jitter off when it receives `detuneCents`.
 *
 * Audit trail (see `near-field-profile.ts`, `mix.ts`):
 *   player shot      one ElevenLabs WAV source, no oscillators/noise layers at
 *                    the shot; ADS level ×0.87–0.89, presence peak 2.1–2.6 kHz;
 *                    gate still ducks every automatic retrigger ×0.84
 *   bot shot         one sample (or one synth fallback if missing), ×0.97 trim
 *   hit body         ×0.94 trim → ≤ 1.006× old; ducked ≤ 0.825×
 *   hit headshot     ×0.90 trim → ≤ 0.963× old sample (ducked ≤ 0.790×),
 *                    plus the bright ping (layer sum 0.354 × gate gain); the
 *                    `hit` sample group is ×2.78 so it cuts through the shot
 *   casing           ≤ 0.29 layer sum, delayed 0.16–0.34 s and muted in bursts
 *   kill sample      unchanged (0.82 × level; headshot only shifts rate)
 * `mix.ts` master gain (0.78) and limiter settings are untouched; browser QA
 * checks the actual node triggers per shot.
 */

const BOT_WINDOW_MS = 100;
const BOT_WINDOW_MAX = 10;
const BOT_BASE_GAIN = 0.62;
const BOT_DISTANCE_SCALE = 18;

/** Trim for the unchanged distant bot voice. */
const BOT_TRIM = 0.97;
const HIT_BODY_BASE = 0.9;
const HIT_HEAD_BASE = 1.05;
const HIT_TRIM = 0.94;
/** The headshot sample is trimmed a little further: the added ping layer pays for it. */
const HIT_HEAD_TRIM = 0.9;
/** Headshot pitch lift on the CC0 `hit` sample (unchanged from before). */
const HEADSHOT_RATE = 1.14;
/**
 * The `hit` sample group is boosted ×2.78 in `sample-bank.ts` so it cuts through
 * the dry near-field attack. The synth fallback gets the same ×2.78 here so the
 * fallback stays at the old relative loudness; the ping's base gains are ×5.1.
 */
export const HIT_FALLBACK_BOOST = 2.78;

export class CombatAudio {
  private readonly samples: SampleBank;
  private readonly rng: () => number;
  private readonly gate: CombatGate;
  private readonly nearField: NearFieldVoice;
  private readonly botShots: number[] = [];

  constructor(samples: SampleBank, rng: () => number = Math.random) {
    this.samples = samples;
    this.rng = rng;
    this.gate = new CombatGate(rng);
    this.nearField = new NearFieldVoice(samples);
  }

  /** New pass: clear the bot fire window and every cooldown (RNG stream untouched). */
  reset(): void {
    this.botShots.length = 0;
    this.gate.reset();
  }

  /**
   * Player shot: one gate roll feeds the single-WAV near-field voice (hip↔ADS
   * EQ, no synthetic layers) and, only when that WAV actually played, the
   * optional gated casing clink. A missing WAV group is completely silent.
   */
  playerShot(bus: VoiceBus, weaponId: WeaponId, nowMs: number, adsProgress = 0): void {
    const variation = this.gate.next('playerShot', nowMs);
    const played = this.nearField.play(bus, weaponId, {
      gain: variation.gain,
      detuneCents: variation.detuneCents,
      adsProgress,
    });
    if (played) this.casing(bus, weaponId, nowMs);
  }

  /** Bot shot: distance-damped as before, gated like the player's but with its own 100 ms window. */
  botShot(bus: VoiceBus, weaponId: WeaponId, distance: number, nowMs: number): void {
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    while (this.botShots.length > 0 && now - (this.botShots[0] ?? now) > BOT_WINDOW_MS) this.botShots.shift();
    if (this.botShots.length >= BOT_WINDOW_MAX) return;
    this.botShots.push(now);
    const dist = Number.isFinite(distance) ? Math.max(0, distance) : 20;
    const variation = this.gate.next('botShot', now);
    // Same weapon character, 1/(1 + d/18) falloff on top of a 0.62 base: a
    // point-blank bot is still quieter than the player; far ones barely there.
    const gain = (BOT_BASE_GAIN / (1 + dist / BOT_DISTANCE_SCALE)) * BOT_TRIM * variation.gain;
    const muffle = Math.min(0.85, dist / 90);
    const played = this.samples.play(bus, `shot:${weaponId}`, { gain, rate: variation.rate, rateJitter: 0, muffle, wet: 1.05 });
    if (!played) playShot(bus, weaponId, { gain, muffle, detuneCents: variation.detuneCents, wet: 1.05 });
  }

  /**
   * Player hit feedback. Body: the CC0 `hit` sample (or `playHitmarker`) with
   * controlled detune/gain. Headshot: same, but the rate is lifted by 14 % and
   * a short bright ping is layered on top so it reads clearly brighter. The
   * kill-confirm cue is separate (AudioManager) and stays distinct.
   */
  hit(bus: VoiceBus, headshot: boolean, nowMs: number): void {
    const variation = this.gate.next('hit', nowMs);
    const trim = headshot ? HIT_HEAD_TRIM : HIT_TRIM;
    const gain = (headshot ? HIT_HEAD_BASE : HIT_BODY_BASE) * trim * variation.gain;
    const rate = (headshot ? HEADSHOT_RATE : 1) * variation.rate;
    const played = this.samples.play(bus, 'hit', { gain, rate, rateJitter: 0, wet: 0.16 });
    if (!played) {
      playHitmarker(bus, headshot, { detuneCents: variation.detuneCents, gain: trim * variation.gain * HIT_FALLBACK_BOOST });
    }
    if (headshot) playHeadshotPing(bus, { detuneCents: variation.detuneCents, gain: variation.gain });
  }

  /** Casing clink: its own cooldown channel; skipped attempts never extend the cooldown. */
  private casing(bus: VoiceBus, weaponId: WeaponId, nowMs: number): void {
    const variation = this.gate.next('casing', nowMs);
    if (variation.skipped || !(variation.gain > 0)) return;
    const at = casingDelaySeconds(weaponId, this.rng);
    playCasingClink(bus, weaponId, { at, detuneCents: variation.detuneCents, gain: variation.gain });
  }
}
