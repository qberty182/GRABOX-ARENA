import { assetUrl } from '../core/asset-url';
import { clamp, type VoiceBus } from './bus';
import {
  ANNOUNCER_LINES, ANNOUNCER_LINE_IDS, isAnnouncerLineId,
  type AnnouncerLineDef, type AnnouncerLineId,
} from './announcer-lines';
import { AnnouncerQueue, AnnouncerTimers, CooldownGate } from './announcer-queue';
import { AnnouncerVoiceDeck } from './announcer-audio';
import {
  ANNOUNCER_DEFAULT_VOLUME, ANNOUNCER_END_PAD_MS, ANNOUNCER_FADE_MS, ANNOUNCER_GAP_MS,
  ANNOUNCER_HOLD_MARGIN_MS, ANNOUNCER_MAX_PENDING,
  type AnnouncerDebug, type AnnouncerFallback, type AnnouncerLineStatus,
  type AnnouncerOptions, type AnnouncerPlaybackState, type AnnouncerVoice,
} from './announcer-types';

/**
 * GRÅBOX — announcer playback: en röst i taget. Äger kö, cooldown, timers,
 * duck/hold och reglerna: `pump()` startar högsta prioritet när kanalen är
 * ledig och tillgången klar (listad men ej dekodad fil väntas in; saknad fil →
 * radio/tyst fallback). Naturligt slut → gap (350 ms) → nästa; strikt högre
 * prioritet → fade (80 ms) → gap → nästa, aldrig överlapp. Cooldown registreras
 * först när repliken startar (eller konsumeras tyst); TTL, dedupe och maxstorlek
 * ligger i `AnnouncerQueue`. Duck hålls över gap medan köade repliker väntar
 * och släpps när kön är tom eller vid cancel/volym 0/reset/dispose/matchstart.
 * Publika `Announcer` lägger på matchregler och API:t.
 */

export type AnnouncerPlaybackSnapshot = Pick<AnnouncerDebug,
  'volume' | 'speaking' | 'current' | 'pending' | 'lastLine' | 'available' | 'fallback'
  | 'played' | 'prepared' | 'ducked' | 'fading' | 'state' | 'manifest' | 'lines' | 'silent'>;

interface ActiveVoice extends AnnouncerVoice {
  readonly token: number;
}

export class AnnouncerPlayback {
  private readonly nowFn: () => number;
  private readonly onDuck: ((ducked: boolean) => void) | null;
  private readonly onHold: ((ms: number) => void) | null;
  private readonly fallbackMode: AnnouncerFallback;
  private readonly deck: AnnouncerVoiceDeck;
  private readonly queue = new AnnouncerQueue(ANNOUNCER_MAX_PENDING);
  private readonly cooldowns = new CooldownGate();
  private readonly timers: AnnouncerTimers;
  private volumeValue: number;

  private state: AnnouncerPlaybackState = 'idle';
  private current: ActiveVoice | null = null;
  private voiceSeq = 0;
  private ducked = false;
  private pumping = false;
  private played: AnnouncerLineId[] = [];
  private lastLine: AnnouncerLineId | null = null;
  private silentPlayed: AnnouncerLineId[] = [];
  private disposed = false;

  constructor(options: AnnouncerOptions = {}) {
    const opts: AnnouncerOptions = options && typeof options === 'object' ? options : {};
    this.volumeValue = typeof opts.volume === 'number' && Number.isFinite(opts.volume)
      ? clamp(opts.volume, 0, 1)
      : ANNOUNCER_DEFAULT_VOLUME;
    this.fallbackMode = opts.fallback === 'silent' ? 'silent' : 'radio';
    this.onDuck = typeof opts.onDuck === 'function' ? opts.onDuck : null;
    this.onHold = typeof opts.onHold === 'function' ? opts.onHold : null;
    const sourceNow = typeof opts.now === 'function' ? opts.now : () => Date.now();
    this.nowFn = () => {
      try {
        const value = sourceNow();
        return Number.isFinite(value) ? value : Date.now();
      } catch {
        return Date.now();
      }
    };
    const setFn = typeof opts.setTimer === 'function' ? opts.setTimer : (fn: () => void, ms: number) => globalThis.setTimeout(fn, ms);
    const clearFn = typeof opts.clearTimer === 'function' ? opts.clearTimer : (handle: unknown) => globalThis.clearTimeout(handle as number);
    this.timers = new AnnouncerTimers(setFn, clearFn);
    const fetchFn = typeof opts.fetchImpl === 'function'
      ? opts.fetchImpl
      : typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null;
    const resolveFn = typeof opts.resolveUrl === 'function' ? opts.resolveUrl : assetUrl;
    this.deck = new AnnouncerVoiceDeck({ fetchFn, resolveFn, onUpdate: () => this.pump() });
  }

  get volume(): number { return this.volumeValue; }

  /** Klämmer 0..1. 0 = av: stoppar pågående, tömmer kön och släpper duck direkt. */
  setVolume(volume: number): void {
    if (this.disposed) return;
    const next = typeof volume === 'number' && Number.isFinite(volume) ? clamp(volume, 0, 1) : 0;
    this.volumeValue = next;
    if (next > 0) {
      this.deck.setGain(next, false);
      return;
    }
    this.stopPlaybackNow();
    this.queue.clear();
    this.deck.setGain(0, true);
    this.releaseDuck();
  }

  /**
   * Idempotent. Samma ctx ⇒ ingen ny hämtning/dekodning. Ny ctx ⇒ rådata
   * dekodas om och gamla kön/rösten släpps. En förfrågan som köats före första
   * prepare behålls och startar när dekodningen är klar.
   */
  prepare(bus: VoiceBus | null): void {
    if (this.disposed) return;
    if (!bus || typeof bus !== 'object' || !bus.ctx || typeof bus.ctx.createGain !== 'function') {
      this.detachPlayback();
      return;
    }
    const ctx = bus.ctx;
    let closed = true;
    try { closed = ctx.state === 'closed'; } catch { /* stängd/oläsbar */ }
    if (closed) { if (this.deck.context === ctx) this.detachPlayback(); return; }
    if (this.deck.sameContext(ctx)) {
      this.deck.rebind(bus);
      return;
    }
    const hadContext = this.deck.context !== null || this.current !== null;
    this.stopPlaybackNow();
    if (hadContext) this.queue.clear();
    this.releaseDuck();
    this.deck.attach(bus, this.volumeValue);
  }

  /** Direktförfrågan: true = accepterad i kön (eller tyst konsumerad). */
  request(lineId: AnnouncerLineId): boolean {
    if (this.disposed || this.volumeValue <= 0 || !isAnnouncerLineId(lineId)) return false;
    const def = ANNOUNCER_LINES[lineId];
    const now = this.nowFn();
    if (this.cooldowns.isCooling(this.groupOf(def), now)) return false;
    if (this.current?.lineId === lineId) return false;
    if (this.queue.enqueue(lineId, def.priority, now + def.ttlMs, now) !== 'added') return false;
    if (this.state === 'idle') this.pump();
    else if (this.state === 'playing') this.maybePreempt();
    return true;
  }

  /** Paus: stoppa pågående + töm kön + släpp duck; behåll cooldown/historik. */
  cancel(): void {
    if (this.disposed) return;
    this.stopPlaybackNow();
    this.queue.clear();
    this.releaseDuck();
  }

  /** Ny match / reset: som cancel + nollställda cooldowns och rensad historik. */
  resetAll(): void {
    if (this.disposed) return;
    this.cancel();
    this.cooldowns.reset();
    this.played = [];
    this.lastLine = null;
    this.silentPlayed = [];
  }

  /** Matchslut: rensa köade repliker under `priority` (behåll kritiska). */
  dropBelow(priority: number): void {
    this.queue.removeWhere((entry) => entry.priority < priority);
  }

  /** Håll ljudgrafen vid liv (matchslut). */
  hold(ms: number): void {
    this.callHold(ms);
  }

  /** Readonly ögonblicksbild av uppspelningsdelen; Announcer lägger på matchfälten. */
  debugSnapshot(): AnnouncerPlaybackSnapshot {
    try {
      const lines = {} as Record<AnnouncerLineId, AnnouncerLineStatus>;
      for (const id of ANNOUNCER_LINE_IDS) lines[id] = this.deck.statusOf(id);
      return {
        volume: this.volumeValue, speaking: this.current !== null, current: this.current?.lineId ?? null,
        pending: this.queue.ids(this.nowFn()), lastLine: this.lastLine, available: this.deck.available(),
        fallback: this.fallbackMode, played: [...this.played], prepared: this.deck.prepared,
        ducked: this.ducked, fading: this.state === 'fading', state: this.state,
        manifest: this.deck.manifest, lines, silent: [...this.silentPlayed],
      };
    } catch {
      const lines = {} as Record<AnnouncerLineId, AnnouncerLineStatus>;
      for (const id of ANNOUNCER_LINE_IDS) lines[id] = 'pending';
      return {
        volume: this.volumeValue, speaking: false, current: null, pending: [], lastLine: null,
        available: [], fallback: this.fallbackMode, played: [], prepared: false, ducked: this.ducked,
        fading: false, state: this.state, manifest: 'idle', lines, silent: [],
      };
    }
  }

  /** Stoppar allt, rensar timers och kopplar ned kanalen. Idempotent. */
  dispose(): void {
    if (this.disposed) return;
    this.stopPlaybackNow();
    this.queue.clear();
    this.releaseDuck(); // innan disposed sätts så duck alltid släpps
    this.disposed = true;
    this.deck.dispose();
    this.played = [];
    this.lastLine = null;
    this.silentPlayed = [];
  }

  // ---------------------------------------------------------------- internals

  private groupOf(def: AnnouncerLineDef): string { return def.cooldownGroup ?? def.id; }

  /** Startar nästa möjliga replik om kanalen är ledig. Väntar in manifest/dekod. */
  private pump(): void {
    if (this.pumping || this.disposed || this.volumeValue <= 0 || this.state !== 'idle') return;
    if (!this.deck.attached) { this.releaseDuck(); return; }
    this.pumping = true;
    try {
      for (let guard = 0; guard < ANNOUNCER_MAX_PENDING + 4; guard += 1) {
        const now = this.nowFn();
        this.queue.prune(now);
        const entry = this.queue.peek();
        if (!entry) { this.releaseDuck(); return; }
        const def = ANNOUNCER_LINES[entry.lineId];
        if (this.cooldowns.isCooling(this.groupOf(def), now)) { this.queue.shift(); continue; }
        const kind = this.deck.assetKind(entry.lineId);
        if (kind === 'wait') return;
        this.queue.shift();
        if (kind === 'fallback' && this.fallbackMode === 'silent') { this.consumeSilently(def, now); continue; }
        this.startVoice(def, kind === 'file' ? 'file' : 'radio', now);
        return;
      }
    } finally {
      this.pumping = false;
    }
  }

  /** Tyst fallback: ingen audio, ingen duck, inget onHold — men cooldown bokförs. */
  private consumeSilently(def: AnnouncerLineDef, now: number): void {
    this.cooldowns.start(this.groupOf(def), def.cooldownMs, now);
    this.silentPlayed.push(def.id);
  }

  private startVoice(def: AnnouncerLineDef, kind: 'file' | 'radio', now: number): void {
    let voice: AnnouncerVoice | null = null;
    if (kind === 'file') {
      voice = this.deck.startFile(def.id);
      if (!voice && this.fallbackMode === 'silent') { this.consumeSilently(def, now); return; }
    }
    if (!voice) voice = this.deck.startRadio(def.id);
    if (!voice) { this.consumeSilently(def, now); return; }
    const active: ActiveVoice = { ...voice, token: ++this.voiceSeq };
    this.cooldowns.start(this.groupOf(def), def.cooldownMs, now);
    this.lastLine = def.id;
    this.played.push(def.id);
    this.current = active;
    this.state = 'playing';
    this.timers.arm('end', Math.max(10, active.durationMs + ANNOUNCER_END_PAD_MS), () => this.finishVoice(active.token));
    this.setDucked(true);
    this.callHold(active.durationMs + ANNOUNCER_HOLD_MARGIN_MS);
  }

  /** Strikt högre prioritet i kön ⇒ fada ut pågående röst; gapet följer efter fade. */
  private maybePreempt(): void {
    const top = this.queue.peek();
    const cur = this.current;
    if (!top || !cur || this.state !== 'playing' || top.priority <= cur.priority) return;
    this.timers.clear('end');
    this.state = 'fading';
    this.deck.fadeOut(cur, ANNOUNCER_FADE_MS);
    this.timers.arm('fade', ANNOUNCER_FADE_MS, () => this.finishFade(cur.token));
  }

  private finishVoice(token: number): void {
    const cur = this.current;
    if (!cur || cur.token !== token || this.state !== 'playing') return;
    this.current = null;
    this.deck.stopVoice(cur, false);
    this.afterVoice();
  }

  private finishFade(token: number): void {
    const cur = this.current;
    if (!cur || cur.token !== token || this.state !== 'fading') return;
    this.current = null;
    this.deck.stopVoice(cur, true);
    this.afterVoice();
  }

  /** Efter avslutad/fadad röst: gap om fler väntar, annars släpp duck. */
  private afterVoice(): void {
    this.queue.prune(this.nowFn());
    if (this.queue.size === 0) { this.state = 'idle'; this.releaseDuck(); return; }
    this.state = 'gap';
    this.timers.arm('gap', ANNOUNCER_GAP_MS, () => { this.state = 'idle'; this.pump(); });
  }

  /** Stoppar aktuell röst direkt, rensar alla timers. Rör inte duck/historik. */
  private stopPlaybackNow(): void {
    this.timers.clearAll();
    const cur = this.current;
    this.current = null;
    this.state = 'idle';
    if (cur) this.deck.stopVoice(cur, true);
  }

  private setDucked(on: boolean): void {
    if (this.ducked === on) return;
    this.ducked = on;
    try { this.onDuck?.(on); } catch { /* en trasig callback får aldrig stoppa ljudet */ }
  }

  private releaseDuck(): void { this.setDucked(false); }

  private callHold(ms: number): void {
    try {
      this.onHold?.(Math.max(0, Math.round(ms)));
    } catch { /* ignorera */ }
  }

  /** prepare(null)/stängd ctx: stoppa allt och lossa kanalen; aldrig ansluten = rör inte kön. */
  private detachPlayback(): void {
    if (!this.deck.context && !this.current) return;
    this.stopPlaybackNow(); this.queue.clear(); this.releaseDuck(); this.deck.detach(true);
  }
}
