import type { WeaponId } from '../data/weapons';
import type { VoiceBus } from './bus';
import {
  resolveNearFieldEq,
  weaponNearFieldProfile,
  type ResolvedNearFieldEq,
} from './near-field-profile';
import { sampleCharacter, shotSource, type SampleBank, type ShotCharacter } from './sample-bank';
import { centsToRate } from './variation';

/**
 * GRÅBOX — single-WAV near-field voice for the player's own weapons.
 *
 * One shot = one recorded ElevenLabs WAV, routed through a dry EQ chain:
 *   shot sample (attack→end for dry/close-mic, cropped only for roomy)
 *   → HP → low shelf → presence peak → aim trim → master.
 * No synthetic crack/body/punch/tail layer, no mechanical tick and no synth
 * fallback are added here: those old layers made the recorded take sound like
 * two shots at once. The casing clink is scheduled separately after the shot
 * (`casing.ts`), so at shot time the player voice is still only this one
 * source. No reverb send is used for the player. Bots use the same recorded
 * takes through the distance-damped, reverb-fed path in `CombatAudio.botShot`.
 *
 * The combat gate supplies a light, natural gain/detune window from
 * `variation.ts` (±18 cents, ±4 % gain; automatic-fire retriggers ducked to
 * ×0.90 gain and half the detune window). Every shot still plays the same
 * fixed take for its weapon; the old ducked values can be edited in
 * `variation.ts` without touching this voice.
 * `adsProgress` comes from the pure `weapon:fired` payload and only blends
 * EQ/level. If the WAV group is missing the shot is silent (never a synth
 * overlay); there is no synthetic shot fallback anywhere.
 */

export interface PlayerShotOptions {
  /** Controlled gain from `CombatGate` (fresh 0.96–1.04; ducked ×0.90). */
  gain?: number;
  /** Controlled detune in cents from `CombatGate`. */
  detuneCents?: number;
  /** 0 = hipfire, 1 = full ADS, taken from the shot event. */
  adsProgress?: number;
}

/** Output-clock anti-click fades for full-file close-mic/dry playback (seconds). */
export const NEAR_FIELD_SOFT_FADE_IN_S = 0.0015;
export const NEAR_FIELD_SOFT_FADE_OUT_S = 0.05;

export interface NearFieldWindow {
  /** Source offset: only the configured silent pre-roll for close-mic/dry (0 for a fresh take). */
  startAt: number;
  /** Source seconds to play from `startAt`; omitted → to the end of the file. */
  playFor?: number;
  fadeIn: number;
  fadeOut: number;
  /** Gain trim relative to the sample group's calibrated base level. */
  trim: number;
}

const MAX_GATE_GAIN = 1.25;

function clampGain(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 1;
  return value < 0 ? 0 : value > MAX_GATE_GAIN ? MAX_GATE_GAIN : value;
}

function safeWeaponId(weaponId: WeaponId): WeaponId {
  return weaponId === 'carbine' || weaponId === 'smg' || weaponId === 'marksman' ? weaponId : 'carbine';
}

/**
 * Which part of the sample the dry player voice plays for one weapon:
 *   - `'dry'` / `'close-mic'`: from the recorded attack to the end of the file
 *     (no `playFor` cap, only soft anti-click fades: 1.5 ms in / 50 ms out).
 *     The active ElevenLabs takes are trimmed to the attack and start at 0
 *     (`leadIn: 0`), so the one recorded take begins at t0. A source with a
 *     baked silent pre-roll can still configure `leadIn` to skip only that
 *     silence;
 *   - `'roomy'`: the old per-weapon crop (`startAt`/`playFor`/fades) from
 *     `near-field-profile.ts`, so a distant/roomy capture keeps its tail gate.
 * The trim applies to every character. `character` and `leadIn` default to the
 * central shot config in `sample-bank.ts`; the optional third argument is a
 * test/advanced override for `leadIn`.
 */
export function resolveNearFieldWindow(
  weaponId: WeaponId,
  character?: ShotCharacter,
  leadInOverride?: number,
): NearFieldWindow {
  const id = safeWeaponId(weaponId);
  const { sample } = weaponNearFieldProfile(id);
  const kind = character ?? sampleCharacter(`shot:${id}`) ?? 'close-mic';
  if (kind === 'roomy') return { ...sample };
  const rawLeadIn = leadInOverride ?? shotSource(id).leadIn ?? 0;
  const startAt = Number.isFinite(rawLeadIn) ? Math.min(0.05, Math.max(0, rawLeadIn)) : 0;
  return {
    startAt,
    fadeIn: NEAR_FIELD_SOFT_FADE_IN_S,
    fadeOut: NEAR_FIELD_SOFT_FADE_OUT_S,
    trim: sample.trim,
  };
}

export class NearFieldVoice {
  private readonly samples: SampleBank;

  constructor(samples: SampleBank) {
    this.samples = samples;
  }

  /**
   * Build the per-shot dry chain and play exactly one recorded sample. Returns
   * false when the bus/context is unusable or the sample group is missing;
   * never throws (a broken voice must only become silence).
   */
  play(bus: VoiceBus, weaponId: WeaponId, options: PlayerShotOptions = {}): boolean {
    if (!bus || !bus.ctx || !bus.master) return false;
    try {
      const id = safeWeaponId(weaponId);
      if (!this.samples.has(`shot:${id}`)) return false;
      const eq = resolveNearFieldEq(id, options.adsProgress);
      const gateGain = clampGain(options.gain);
      if (!(gateGain > 0)) return false;
      const detuneCents = Number.isFinite(options.detuneCents) ? (options.detuneCents as number) : 0;
      const pitch = centsToRate(detuneCents);
      const input = this.buildChain(bus, eq);
      if (!input) return false;
      // The sample output lands on the chain input instead of the master bus.
      // `wet: 0` means the shared room is never fed by this voice.
      const dryBus: VoiceBus = { ctx: bus.ctx, master: input, reverb: bus.reverb, noise: bus.noise };
      const window = resolveNearFieldWindow(id);
      const played = this.samples.play(dryBus, `shot:${id}`, {
        gain: gateGain * window.trim,
        rate: pitch,
        rateJitter: 0,
        wet: 0,
        startAt: window.startAt,
        ...(window.playFor === undefined ? {} : { playFor: window.playFor }),
        fadeIn: window.fadeIn,
        fadeOut: window.fadeOut,
      });
      // No synth fallback: a missing/undecodable shot group stays silent rather
      // than replacing the clean recorded track with the old layered recipe.
      return played;
    } catch {
      return false;
    }
  }

  /** input → highpass → low shelf → presence peak → level trim → master. */
  private buildChain(bus: VoiceBus, eq: ResolvedNearFieldEq): GainNode | null {
    const { ctx } = bus;
    const input = ctx.createGain();
    input.gain.value = 1;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = eq.highpassHz;
    highpass.Q.value = eq.highpassQ;

    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = eq.lowShelfHz;
    lowShelf.gain.value = eq.lowShelfDb;

    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = eq.presenceHz;
    presence.Q.value = eq.presenceQ;
    presence.gain.value = eq.presenceDb;

    const level = ctx.createGain();
    level.gain.value = eq.level;

    input.connect(highpass);
    highpass.connect(lowShelf);
    lowShelf.connect(presence);
    presence.connect(level);
    level.connect(bus.master);
    return input;
  }
}
