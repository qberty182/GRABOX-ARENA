import type { WeaponId } from '../data/weapons';
import { BOT_ROSTER } from '../data/match';
import type { VoiceBus } from './bus';
import { casingDelaySeconds, ENABLE_CASING_AUDIO, playCasingClink } from './casing';
import { NearFieldVoice } from './near-field';
import type { SampleBank } from './sample-bank';
import { playHeadshotPing, playHitmarker } from './sfx-feedback';
import { CombatGate } from './variation';

/**
 * GRÅBOX — combat voices that use the controlled variation gate.
 *
 * The player's shot is handed to `NearFieldVoice`: exactly one recorded
 * ElevenLabs WAV through a dry hip↔ADS EQ chain, behind the master/limiter.
 * The old synthetic attack/mech layers and the synth fallback are gone from
 * this path, so one shot can never sound like two tracks. Synthetic casing
 * audio is off (`ENABLE_CASING_AUDIO = false`): `weapon:fired` schedules no
 * delayed clink, noise burst or oscillator of any kind.
 *
 * Bot shots use the same nine recorded ElevenLabs dry WAVs as the player, but
 * with the distant-voice treatment: low gain (1/(1 + d/18) below 0.62), a
 * distance lowpass, a reverb send and a stable per-bot stereo pan. There is no
 * synthetic fallback: a missing sample group is silent. Bot shots never
 * schedule casing; bot-on-bot kills stay silent (AudioManager). No inner jitter
 * stacks on the controlled gate: SampleBank is called with `rateJitter: 0`.
 *
 * Audit trail (see `near-field-profile.ts`, `mix.ts`):
 *   player shot      one ElevenLabs WAV source, no oscillators/noise layers at
 *                    the shot; ADS level ×0.87–0.89, presence peak 2.1–2.6 kHz;
 *                    gate still ducks every automatic retrigger ×0.84
 *   bot shot         one recorded WAV (no synth fallback if missing), ×0.97 trim,
 *                    distance lowpass/reverb, per-bot pan ±0.30–0.50
 *   hit body         ×0.94 trim → ≤ 1.006× old; ducked ≤ 0.825×
 *   hit headshot     ×0.90 trim → ≤ 0.963× old sample (ducked ≤ 0.790×),
 *                    plus the bright ping (layer sum 0.354 × gate gain); the
 *                    `hit` sample group is ×2.78 so it cuts through the shot
 *   casing           OFF: no delayed nodes at all (voice kept behind the flag)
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

/**
 * Stable stereo slots, in `BOT_ROSTER` order: left/right pairs spread the bots
 * across the field without positional AudioListener tracking. Unknown ids stay
 * centered. Player shots never use a panner.
 */
const BOT_PAN_SLOTS: readonly number[] = [-0.5, 0.5, -0.3, 0.3, -0.42, 0.42];

/** Stereo pan for one bot id (-1..1); unknown/empty ids return 0 (center). */
export function botPan(botId: string): number {
  if (typeof botId !== 'string' || botId.length === 0) return 0;
  const index = BOT_ROSTER.findIndex((profile) => profile.id === botId);
  if (index < 0) return 0;
  return BOT_PAN_SLOTS[index % BOT_PAN_SLOTS.length] ?? 0;
}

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
   * EQ, no synthetic layers). The casing is off by default; when
   * `ENABLE_CASING_AUDIO` is flipped on, a played WAV also schedules the old
   * gated clink. A missing WAV group is completely silent.
   */
  playerShot(bus: VoiceBus, weaponId: WeaponId, nowMs: number, adsProgress = 0): void {
    const variation = this.gate.next('playerShot', nowMs);
    const played = this.nearField.play(bus, weaponId, {
      gain: variation.gain,
      detuneCents: variation.detuneCents,
      adsProgress,
    });
    if (played && ENABLE_CASING_AUDIO) this.casing(bus, weaponId, nowMs);
  }

  /**
   * Bot shot: one recorded ElevenLabs WAV, gated and distance-damped. The
   * per-bot pan and lowpass/reverb keep it clearly separate from the player's
   * dry centered near-field voice. No synthetic fallback and no casing.
   */
  botShot(bus: VoiceBus, weaponId: WeaponId, distance: number, nowMs: number, botId = ''): void {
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
    this.samples.play(bus, `shot:${weaponId}`, {
      gain, rate: variation.rate, rateJitter: 0, muffle, wet: 1.05, pan: botPan(botId),
    });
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

  /** Optional casing clink (only reachable when ENABLE_CASING_AUDIO is true). */
  private casing(bus: VoiceBus, weaponId: WeaponId, nowMs: number): void {
    const variation = this.gate.next('casing', nowMs);
    if (variation.skipped || !(variation.gain > 0)) return;
    const at = casingDelaySeconds(weaponId, this.rng);
    playCasingClink(bus, weaponId, { at, detuneCents: variation.detuneCents, gain: variation.gain });
  }
}
