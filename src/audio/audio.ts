import type { EventBus, GameEventMap } from '../core/events';
import type { SurfaceKind } from '../data/types';
import type { VoiceBus } from './bus';
import { GullAmbience } from './ambient-gulls';
import { CombatAudio } from './combat-audio';
import { ReloadVoice } from './reload-voice';
import { AudioRig } from './rig';
import { SampleBank } from './sample-bank';
import {
  playKillConfirm,
  playMatchEnd,
  playMatchStart,
  playPlayerDamaged,
  playPlayerDied,
  playRespawn,
} from './sfx-feedback';
import { playEmpty, playReloadEnd, playSwitch } from './sfx-weapons';
import { playJump, playLand, playStep } from './synth';

/**
 * GRÅBOX — ljudpolicyn: riktiga CC0-prover med syntetisk fallback.
 *
 * `sample-bank.ts` laddar och dekodar inspelade filer från `public/audio/`
 * (vapenrapporter, omladdningar, tomklick, hitmarker, kill-confirm och
 * fotsteg). De syntetiska rösterna i `synth.ts` / `sfx-*.ts` finns kvar som
 * reserv om en provfil mot förmodan inte kan laddas. Den låga utomhusambienten
 * byggs fortfarande i `ambient.ts`, och `rig.ts` äger kontexten, mixen,
 * limitern, fade/suspend-klockan och unlock-reglerna. Den här klassen är
 * policylagret: den prenumererar på händelsebussen och avgör vad som spelas.
 *
 *  - The AudioContext is created/resumed only from `ui:start-requested` and
 *    `ui:restart-requested`. `ui:menu-requested` never unlocks anything.
 *  - Ordinary voices require phase === 'playing' and a running context.
 *  - Match start/end cues use the unfaded stinger bus. The start klang waits
 *    until the pass is actually `playing` (a failed pointer lock stays silent)
 *    and still works while the context is waking; the end cue is held awake
 *    until it has rung out.
 *  - Bot shots are distance-damped and rate limited; kills between bots are silent.
 *  - Combat voices (player/bot shots, hits, casing) go through `combat-audio.ts`:
 *    one controlled variation + cooldown gate feeds both sample and synth, the
 *    player's shots schedule a gated brass casing clink, and a headshot layers a
 *    quiet ping on the hit sample. Kill-confirm stays a separate, distinct cue.
 *  - Every handler is isolated: a broken voice degrades to silence.
 */

const STINGER_HOLD_MS = 1350;
const START_HOLD_MS = 700;
/** A CTA gesture clears the way for the `match:started` klang this long afterwards. */
const START_ARM_MS = 1500;
const DEATH_DEDUPE_MS = 900;

/** Fotstegens yta → provgrupp (betong/asfalt, trä/plåt, metall, galler). */
const STEP_SAMPLE: Record<SurfaceKind, string> = {
  concrete: 'step:concrete',
  hazard: 'step:concrete',
  dark: 'step:dark',
  metal: 'step:metal',
  grate: 'step:grate',
};

export class AudioManager {
  private readonly off: Array<() => void> = [];
  private readonly rig = new AudioRig();
  private readonly reload = new ReloadVoice();
  private readonly samples = new SampleBank();
  private readonly combat = new CombatAudio(this.samples);
  private readonly gulls = new GullAmbience((gain, rate) => this.play((bus) => {
    this.samples.play(bus, 'ambient:gull', { gain, rate, wet: 0.95 });
  }));
  private deathAt = 0;
  private startArmedUntil = 0;
  private startPending = false;
  private disposed = false;

  constructor(events: EventBus<GameEventMap>) {
    const on = <K extends keyof GameEventMap>(type: K, handler: (payload: GameEventMap[K]) => void): void => {
      this.off.push(events.on(type, handler));
    };

    // --- unlock & phase (only the CTA clicks may create/resume the context) ---
    // A click also holds the graph awake briefly: a successful pointer lock turns
    // into `playing` and takes over; a failed/slow lock lets the graph suspend.
    on('ui:start-requested', () => {
      this.startArmedUntil = Date.now() + START_ARM_MS;
      this.rig.unlock();
      this.prepareSamples();
      if (this.rig.currentPhase !== 'playing') this.rig.hold(START_HOLD_MS);
    });
    on('ui:restart-requested', () => {
      this.startArmedUntil = Date.now() + START_ARM_MS;
      this.rig.unlock();
      this.prepareSamples();
      if (this.rig.currentPhase !== 'playing') this.rig.hold(START_HOLD_MS);
    });
    // Leaving for the menu never unlocks, and it disarms a pending start klang
    // (`match.start()` announces `match:started` when it resets for the menu).
    on('ui:menu-requested', () => {
      this.startArmedUntil = 0;
      this.startPending = false;
    });
    on('game:phase', ({ phase }) => {
      if (phase === 'playing') {
        this.combat.reset();
        this.rig.setPhase(phase);
        this.gulls.setActive(true);
        this.prepareSamples();
        if (this.startPending) {
          this.startPending = false;
          this.playStartKlang();
        }
        return;
      }
      this.startArmedUntil = 0;
      this.startPending = false;
      this.reload.cancel();
      this.gulls.setActive(false);
      this.rig.setPhase(phase);
    });

    // --- movement (footsteps keep their per-surface character) ---
    on('player:jump', () => this.play((bus) => playJump(bus)));
    on('player:land', ({ impact }) => this.play((bus) => playLand(bus, impact)));
    on('player:step', ({ surface }) => {
      const key = STEP_SAMPLE[surface] ?? 'step:concrete';
      this.play((bus) => {
        const played = this.samples.play(bus, key, {
          rate: 0.93 + Math.random() * 0.14,
          gain: 0.88 + Math.random() * 0.22,
          wet: 0.55,
        });
        if (!played) playStep(bus, surface);
      });
    });

    // --- weapons ---
    on('weapon:fired', ({ weaponId }) => {
      this.reload.cancel();
      this.play((bus) => this.combat.playerShot(bus, weaponId, Date.now()));
    });
    on('weapon:empty', ({ weaponId }) => {
      this.play((bus) => {
        const played = this.samples.play(bus, 'empty', { rate: weaponId === 'marksman' ? 0.9 : 1.05, wet: 0.12 });
        if (!played) playEmpty(bus, weaponId);
      });
    });
    on('weapon:reload-start', ({ weaponId, duration }) => {
      const bus = this.rig.voice();
      if (bus) this.reload.start(bus, weaponId, duration, this.samples);
    });
    on('weapon:reload-end', ({ weaponId }) => {
      this.reload.cancel();
      this.play((bus) => {
        if (!this.samples.play(bus, 'reload-end', { wet: 0.15 })) playReloadEnd(bus, weaponId);
      });
    });
    on('weapon:switched', ({ weaponId }) => {
      this.reload.cancel();
      this.play((bus) => playSwitch(bus, weaponId));
    });
    on('bot:fired', ({ weaponId, distance }) => {
      this.play((bus) => this.combat.botShot(bus, weaponId, distance, Date.now()));
    });

    // --- combat feedback ---
    on('combat:hit', (hit) => {
      // Only the player's own hits produce a hitmarker.
      if (hit.attackerId === 'player') this.play((bus) => this.combat.hit(bus, hit.headshot, Date.now()));
    });
    on('combat:kill', (kill) => {
      if (kill.playerKill) {
        this.play((bus) => {
          const played = this.samples.play(bus, 'kill', {
            rate: kill.headshot ? 1.08 : 1,
            wet: 0.4,
          });
          if (!played) playKillConfirm(bus, kill.headshot);
        });
      } else if (kill.playerDied) this.playDeath();
      // Bot-on-bot kills are intentionally silent: no UI spam in a firefight.
    });
    on('player:damaged', ({ damage }) => this.play((bus) => playPlayerDamaged(bus, damage)));
    on('player:died', () => this.playDeath());
    on('player:respawned', () => this.play((bus) => playRespawn(bus)));

    // --- match cues ---
    on('match:started', () => this.matchStarted());
    on('match:ended', ({ playerWon }) => this.matchEnded(playerWon));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const unsubscribe of this.off) unsubscribe();
    this.off.length = 0;
    this.reload.dispose();
    this.gulls.dispose();
    this.samples.dispose();
    this.rig.dispose();
  }

  /** Starta dekodningen så snart riggen har en levande AudioContext (efter CTA). */
  private prepareSamples(): void {
    try {
      const ctx = this.rig.context;
      if (ctx) this.samples.prepare(ctx);
    } catch {
      /* ett saknat ljudprov får aldrig stoppa ljudet eller spelet */
    }
  }

  /** Run one voice builder if the rig currently allows ordinary voices. */
  private play(voice: (bus: VoiceBus) => void): void {
    const bus = this.rig.voice();
    if (!bus) return;
    try {
      voice(bus);
    } catch {
      /* a broken voice must never interrupt play */
    }
  }

  /** `combat:kill` and `player:died` describe the same death: sound it once. */
  private playDeath(): void {
    const bus = this.rig.voice();
    if (!bus) return;
    const now = Date.now();
    if (now - this.deathAt < DEATH_DEDUPE_MS) return;
    this.deathAt = now;
    try {
      playPlayerDied(bus);
    } catch {
      /* ignore */
    }
  }

  private matchStarted(): void {
    // Only a start/restart gesture (or an already playing pass) may arm the klang.
    // A reset to the menu also emits `match:started` and must stay silent.
    const armed = this.startArmedUntil > Date.now();
    this.startArmedUntil = 0;
    if (this.rig.currentPhase === 'playing') {
      this.playStartKlang();
      return;
    }
    // Pointer lock is still pending: sound the cue once the pass is actually
    // playing, so a failed lock stays silent. It stays pending until then.
    if (armed) this.startPending = true;
  }

  /** Start klang on the unfaded stinger bus; works while the context is still waking. */
  private playStartKlang(): void {
    const bus = this.rig.stingerVoice(false);
    if (!bus) return;
    this.rig.resume();
    try {
      playMatchStart(bus);
    } catch {
      return;
    }
  }

  private matchEnded(playerWon: boolean): void {
    const bus = this.rig.stingerVoice(true);
    if (!bus) return;
    try {
      playMatchEnd(bus, playerWon);
    } catch {
      return;
    }
    // Keeps the graph (and the unfaded stinger bus) awake until the cue has rung out.
    this.rig.hold(STINGER_HOLD_MS);
  }
}
