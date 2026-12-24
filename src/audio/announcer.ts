import type { VoiceBus } from './bus';
import { ANNOUNCER_LINES, type AnnouncerLineId } from './announcer-lines';
import { AnnouncerMatchTracker } from './announcer-queue';
import { AnnouncerPlayback } from './announcer-playback';
import {
  ANNOUNCER_END_HOLD_MS,
  type AnnouncerDebug,
  type AnnouncerHudState,
  type AnnouncerOptions,
} from './announcer-types';

/**
 * GRÅBOX — taktiska röst-callouts (announcer), publikt API och matchregler.
 *
 * Modulen är fristående: den lyssnar inte på spelhändelser själv utan äger
 * matchstate, triggers och det publika API:t. `AudioManager` kopplar spelhändelser
 * → `matchStarted/onHud/onPlayerKill/...`.
 *
 * Arkitektur (allt re-exporteras publikt härifrån):
 *  - `announcer-lines.ts`   – cue-tabell för de nio engelska ElevenLabs-repliker
 *    (id, fil, text, prioritet, cooldown, TTL) och manifestmappning
 *    (mp3 → wav → ogg, endast listade filer).
 *  - `announcer-types.ts`   – publika typer, debug-interface och tidskonstanter.
 *  - `announcer-queue.ts`   – prioritetskö, cooldown-gate, HUD-läsning och
 *    `AnnouncerMatchTracker` (streak, strikt ledning, final-60).
 *  - `announcer-audio.ts`   – röstkanal, manifest/rådata/dekod, fil- och
 *    radio-röster, fade. Allt ljud går via kanalen → radio-kedjan → `bus.master`.
 *    `announcer-radio.ts` ger den militära komradio-karaktären (högpass 450 Hz +
 *    lågpass 3200 Hz, mjuk tanh-saturation, lätt kompressor) och en kort
 *    squelch-blip i början/slutet av varje filreplik. Endast manifestets filer
 *    hämtas (inga 404:or); saknad/oläsbar fil → vald `fallback`: radiosquelch
 *    eller tystnad. Spelets AudioManager använder `'silent'`, den fristående
 *    modulens standard är `'radio'`.
 *  - `announcer-playback.ts` – en röst i taget, gap, preemption, duck/hold.
 *
 * Den här filen översätter bara triggers till `AnnouncerPlayback.request()` och
 * sätter ihop debug-snapshoten. Alla publika metoder är isolerade och kastar
 * aldrig; ogiltig indata ignoreras.
 */
export class Announcer {
  private readonly tracker = new AnnouncerMatchTracker();
  private readonly playback: AnnouncerPlayback;
  private disposed = false;

  constructor(options: AnnouncerOptions = {}) {
    this.playback = new AnnouncerPlayback(options);
  }

  get volume(): number {
    return this.playback.volume;
  }

  /** Klämmer 0..1. 0 = av: stoppar pågående, tömmer kön och släpper duck direkt. */
  setVolume(volume: number): void {
    if (this.disposed) return;
    this.playback.setVolume(volume);
  }

  /**
   * Idempotent: skapar röstkanalen för (ny) kontext och laddar manifestet en
   * gång. Samma ctx ⇒ ingen ny hämtning/dekodning. Ny ctx ⇒ rådata dekodas om.
   */
  prepare(bus: VoiceBus | null): void {
    if (this.disposed) return;
    this.playback.prepare(bus);
  }

  /** Rensar matchstate, kö och pågående röst, släpper duck. Spelar ingen replik. */
  reset(): void {
    if (this.disposed) return;
    this.tracker.reset();
    this.playback.resetAll();
  }

  /**
   * Startar en ny match: stoppar pågående, rensar kö/historik/cooldowns och
   * nollställer streak, ledare och 60 s-state, sedan köas `match-start`.
   * Ogiltig/saknad duration tolkas som 0 (då kan final-60 aldrig trigga).
   * Returvärde: true om match-start accepterades i kön.
   */
  matchStarted(durationSeconds: number): boolean {
    if (this.disposed) return false;
    this.tracker.start(durationSeconds);
    this.playback.resetAll();
    return this.playback.request('match-start');
  }

  onHud(state: AnnouncerHudState): void {
    if (this.disposed) return;
    for (const lineId of this.tracker.hud(state)) this.playback.request(lineId);
  }

  onPlayerKill(): void {
    if (this.disposed) return;
    const lineId = this.tracker.kill();
    if (lineId) this.playback.request(lineId);
  }

  onPlayerDied(): void {
    if (this.disposed) return;
    this.tracker.died();
  }

  /** Låg ammo när 0 < ammoMag <= max(1, floor(magazineSize * 0.2)). Ogiltiga tal ignoreras. */
  onWeaponFired(ammoMag: number, magazineSize: number): void {
    if (this.disposed) return;
    const lineId = this.tracker.weaponFired(ammoMag, magazineSize);
    if (lineId) this.playback.request(lineId);
  }

  /** Tomt magasin (t.ex. redan 0 innan skottet) → samma low-ammo-replik och cooldown. */
  onWeaponEmpty(): void {
    if (this.disposed) return;
    const lineId = this.tracker.weaponEmpty();
    if (lineId) this.playback.request(lineId);
  }

  /**
   * Matchslut: rensar köade repliker under kritisk prioritet (100), håller
   * ljudgrafen vid liv i 7000 ms och köar victory/defeat. En pågående lägre
   * replik fadear ut och matchslutsrepliken startar efter fade + gap.
   * Dubbletter efter att matchen redan är ended ignoreras.
   */
  matchEnded(playerWon: boolean): void {
    if (this.disposed) return;
    if (!this.tracker.end()) return;
    this.playback.dropBelow(ANNOUNCER_LINES.victory.priority);
    this.playback.hold(ANNOUNCER_END_HOLD_MS);
    this.playback.request(playerWon === true ? 'victory' : 'defeat');
  }

  /**
   * Direktförfrågan. true = accepterad i kön (eller tyst konsumerad); false =
   * okänt id, tystnad, cooldown, dubblett, full kö eller redan spelande id.
   * Fungerar även utanför en aktiv match (QA/trigger).
   */
  request(lineId: AnnouncerLineId): boolean {
    if (this.disposed) return false;
    return this.playback.request(lineId);
  }

  /** Stoppar pågående + tömmer kön + släpper duck. Matchtracking behålls (paus). */
  cancel(): void {
    if (this.disposed) return;
    this.playback.cancel();
  }

  /** Readonly ögonblicksbild för QA (nya arrayer varje anrop; mutera den fritt). */
  debug(): AnnouncerDebug {
    return {
      ...this.playback.debugSnapshot(),
      phase: this.tracker.phase,
      streak: this.tracker.streak,
      leader: this.tracker.leader,
      finalSixty: this.tracker.finalSixty,
    };
  }

  /** Stoppar allt, rensar timers och kopplar ned kanalen. Idempotent. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.playback.dispose();
  }
}

// ---- Publika ingångar: audio.ts och testerna kan importera allt från announcer.ts.
export {
  ANNOUNCER_MANIFEST,
  ANNOUNCER_VOICE_DIR,
  ANNOUNCER_LINES,
  ANNOUNCER_LINE_IDS,
  isAnnouncerLineId,
  normalizeVoiceFileName,
  mapManifestFiles,
} from './announcer-lines';
export type { AnnouncerLineDef, AnnouncerLineId } from './announcer-lines';
export {
  ANNOUNCER_DEFAULT_VOLUME,
  ANNOUNCER_MAX_PENDING,
  ANNOUNCER_GAP_MS,
  ANNOUNCER_FADE_MS,
  ANNOUNCER_END_PAD_MS,
  ANNOUNCER_HOLD_MARGIN_MS,
  ANNOUNCER_END_HOLD_MS,
  ANNOUNCER_FILE_GAIN,
  ANNOUNCER_RADIO_CUE_MS,
} from './announcer-types';
export type {
  AnnouncerHudState,
  AnnouncerOptions,
  AnnouncerDebug,
  AnnouncerFallback,
  AnnouncerPhase,
  AnnouncerPlaybackState,
  AnnouncerLineStatus,
  AnnouncerManifestState,
  AnnouncerFinalSixty,
} from './announcer-types';
