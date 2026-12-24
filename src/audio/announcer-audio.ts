import { noiseHit, toneHit, type VoiceBus } from './bus';
import {
  createRadioChain, RADIO_SQUELCH_END_LEAD_S, radioSquelchBuffer,
  type RadioChain,
} from './announcer-radio';
import {
  ANNOUNCER_LINES, ANNOUNCER_LINE_IDS, ANNOUNCER_MANIFEST, ANNOUNCER_VOICE_DIR,
  mapManifestFiles, type AnnouncerLineId,
} from './announcer-lines';
import {
  ANNOUNCER_FILE_GAIN, ANNOUNCER_RADIO_CUE_MS,
  type AnnouncerAssetKind, type AnnouncerDeckDeps, type AnnouncerLineStatus,
  type AnnouncerManifestState, type AnnouncerVoice,
} from './announcer-types';

/**
 * GRÅBOX — announcer voice deck: ljudhalvan av announcern. Äger kanalen
 * (GainNode → radiofilter → WaveShaper → kompressor → `bus.master`, riggens
 * röstkanal), manifest-/rådata-/dekodcachen och rösterna: fil = BufferSource →
 * per-line gain (0.9) → channel, plus en kort squelch-blip i början och slutet
 * som går genom samma line-gain/radio-kedja; radio = kort torr squelch
 * (noiseHit/toneHit, wet 0) via temporär gain → channel. Radio-kedjan är
 * `announcer-radio.ts`: högpass 450 Hz + lågpass 3200 Hz, mjuk tanh-saturation
 * och en lätt kompressor — bara på announcer-kanalen, mp3-filerna är orörda.
 * Manifestet hämtas exakt en gång; bara listade `<id>.(mp3|wav|ogg)`-filer
 * hämtas/dekodas, och rådata cachas så en ny AudioContext kan dekoda om utan
 * nya nätverksturer. `onUpdate` får Announcer att pumpa kön. Ingen spelstate/DOM.
 */

function disconnectNode(node: AudioNode | null | undefined): void {
  try {
    node?.disconnect();
  } catch {
    /* redan frånkopplad */
  }
}

export class AnnouncerVoiceDeck {
  private readonly deps: AnnouncerDeckDeps;
  private bus: VoiceBus | null = null;
  private ctx: AudioContext | null = null;
  private channel: GainNode | null = null;
  private radio: RadioChain | null = null;
  private squelch: { start: AudioBuffer | null; end: AudioBuffer | null } | null = null;
  private attachGen = 0;
  private decodeGen = -1;
  private manifestValue: AnnouncerManifestState = 'idle';
  private manifestMap: ReadonlyMap<AnnouncerLineId, string> = new Map();
  private readonly rawPromises = new Map<string, Promise<ArrayBuffer | null>>();
  private readonly buffers = new Map<AnnouncerLineId, AudioBuffer>();
  private readonly decodeFailures = new Set<AnnouncerLineId>();
  private preparedValue = false;
  private disposed = false;

  constructor(deps: AnnouncerDeckDeps) {
    this.deps = deps;
  }

  get context(): AudioContext | null { return this.ctx; }
  get attached(): boolean { return this.bus !== null && this.ctx !== null && this.channel !== null; }
  get manifest(): AnnouncerManifestState { return this.manifestValue; }
  get prepared(): boolean { return this.preparedValue; }

  sameContext(ctx: AudioContext): boolean { return this.ctx === ctx && this.channel !== null; }

  /** Samma ctx men ny bus-referens: behåll kanalen (idempotent prepare). */
  rebind(bus: VoiceBus): void { if (this.ctx) this.bus = bus; }

  /** Ny (eller första) kontext: skapa kanal och (om)dekoda från cachad rådata. */
  attach(bus: VoiceBus, volume: number): void {
    this.detach(false);
    this.attachGen += 1;
    let channel: GainNode | null = null;
    let radio: RadioChain | null = null;
    try {
      channel = bus.ctx.createGain();
      channel.gain.value = volume;
      radio = createRadioChain(bus.ctx);
      if (radio) {
        channel.connect(radio.input);
        radio.output.connect(bus.master);
      } else {
        // Ingen radio-kedja tillgänglig: spela rösten torrt men hörbart.
        channel.connect(bus.master);
      }
    } catch {
      for (const node of radio?.nodes ?? []) disconnectNode(node);
      disconnectNode(channel);
      channel = null;
      radio = null;
    }
    this.channel = channel;
    this.radio = channel ? radio : null;
    this.ctx = channel ? bus.ctx : null;
    this.bus = channel ? bus : null;
    this.preparedValue = false;
    if (!channel) return;
    this.squelch = radio
      ? { start: radioSquelchBuffer(bus.ctx, 'start'), end: radioSquelchBuffer(bus.ctx, 'end') }
      : null;
    if (this.manifestValue === 'idle') {
      this.manifestValue = 'loading';
      void this.loadManifest();
      return;
    }
    if (this.manifestValue !== 'loading') this.ensureDecode();
  }

  /** Koppla loss kanalen. `clearBus=false` behåller bus/ctx tills attach skriver över. */
  detach(clearBus: boolean): void {
    const channel = this.channel;
    const radio = this.radio;
    this.channel = null;
    this.radio = null;
    this.squelch = null;
    disconnectNode(channel);
    for (const node of radio?.nodes ?? []) disconnectNode(node);
    if (clearBus) {
      this.bus = null;
      this.ctx = null;
    }
    this.preparedValue = false;
  }

  setGain(value: number, immediate: boolean): void {
    const channel = this.channel;
    if (!channel) return;
    try {
      const param = channel.gain;
      const now = this.ctx?.currentTime;
      if (!immediate && typeof now === 'number' && Number.isFinite(now)) {
        try {
          param.cancelScheduledValues(now);
          param.setTargetAtTime(value, now, 0.02);
          return;
        } catch { /* fall tillbaka på direkt värde */ }
      }
      param.value = value;
    } catch { /* ignorera */ }
  }

  available(): AnnouncerLineId[] { return ANNOUNCER_LINE_IDS.filter((id) => this.buffers.has(id)); }

  statusOf(lineId: AnnouncerLineId): AnnouncerLineStatus {
    if (this.buffers.has(lineId)) return 'ready';
    if (this.manifestValue === 'idle' || this.manifestValue === 'loading') return 'pending';
    if (!this.manifestMap.has(lineId)) return 'unlisted';
    return this.decodeFailures.has(lineId) ? 'failed' : 'pending';
  }

  /** Vad skulle en replik bli just nu: fil, fallback eller vänta in manifest/dekod? */
  assetKind(lineId: AnnouncerLineId): AnnouncerAssetKind {
    if (this.buffers.has(lineId)) return 'file';
    if (this.manifestValue === 'idle' || this.manifestValue === 'loading') return 'wait';
    return !this.manifestMap.has(lineId) || this.decodeFailures.has(lineId) ? 'fallback' : 'wait';
  }

  private async loadManifest(): Promise<void> {
    let files: unknown = null;
    let ok = false;
    try {
      const fetchFn = this.deps.fetchFn;
      if (fetchFn) {
        const response = await fetchFn(this.deps.resolveFn(ANNOUNCER_MANIFEST), { credentials: 'same-origin' });
        if (response && response.ok) {
          const json: unknown = await response.json();
          const list = json && typeof json === 'object' ? (json as { files?: unknown }).files : null;
          if (Array.isArray(list)) {
            files = list;
            ok = true;
          }
        }
      }
    } catch {
      ok = false;
    }
    if (this.disposed) return;
    this.manifestMap = ok ? mapManifestFiles(files) : new Map();
    this.manifestValue = ok ? 'ready' : 'missing';
    // Starta råhämtningen en gång per listad fil; dekodpasset väntar bara in den.
    for (const file of new Set(this.manifestMap.values())) this.rawPromise(file);
    if (this.ctx && this.channel) this.ensureDecode();
    this.deps.onUpdate();
  }

  private rawPromise(file: string): Promise<ArrayBuffer | null> {
    let promise = this.rawPromises.get(file);
    if (promise) return promise;
    promise = (async (): Promise<ArrayBuffer | null> => {
      try {
        const fetchFn = this.deps.fetchFn;
        if (!fetchFn) return null;
        const response = await fetchFn(this.deps.resolveFn(ANNOUNCER_VOICE_DIR + file), { credentials: 'same-origin' });
        if (!response || !response.ok) return null;
        return await response.arrayBuffer();
      } catch { return null; }
    })();
    this.rawPromises.set(file, promise);
    return promise;
  }

  private ensureDecode(): void {
    if (!this.ctx || !this.channel) return;
    if (this.manifestValue !== 'ready' && this.manifestValue !== 'missing') return;
    if (this.decodeGen === this.attachGen) return;
    this.decodeGen = this.attachGen;
    this.buffers.clear();
    this.decodeFailures.clear();
    this.preparedValue = false;
    void this.decodePass(this.attachGen, this.ctx);
  }

  private async decodePass(gen: number, ctx: AudioContext): Promise<void> {
    const current = (): boolean => !this.disposed && gen === this.attachGen && this.ctx === ctx;
    try {
      for (const [lineId, file] of [...this.manifestMap.entries()]) {
        let raw: ArrayBuffer | null = null;
        try {
          raw = await this.rawPromise(file);
        } catch { raw = null; }
        if (!current()) return;
        if (!raw) { this.decodeFailures.add(lineId); continue; }
        try {
          const buffer = await ctx.decodeAudioData(raw.slice(0));
          if (!current()) return;
          if (buffer && typeof buffer === 'object') this.buffers.set(lineId, buffer);
          else this.decodeFailures.add(lineId);
        } catch { if (current()) this.decodeFailures.add(lineId); }
        this.deps.onUpdate();
      }
      if (!current()) return;
      this.preparedValue = true;
      this.deps.onUpdate();
    } catch {
      if (current()) {
        this.preparedValue = true;
        this.deps.onUpdate();
      }
    }
  }

  /**
   * Filröst: BufferSource + squelch-källor → per-line gain (0.9) → channel →
   * radio-kedjan. Squelchen ligger i samma gain så fade/preempt tystar den med
   * rösten; slutet på filen kapas aldrig (stängningsblipen börjar strax innan
   * filens sista sample). Durationen är fortfarande filens längd.
   */
  startFile(lineId: AnnouncerLineId): AnnouncerVoice | null {
    const ctx = this.ctx;
    const channel = this.channel;
    const buffer = this.buffers.get(lineId);
    if (!ctx || !channel || !buffer) return null;
    let gain: GainNode | null = null;
    let source: AudioBufferSourceNode | null = null;
    let extras: AudioBufferSourceNode[] = [];
    try {
      source = ctx.createBufferSource();
      source.buffer = buffer;
      gain = ctx.createGain();
      gain.gain.value = ANNOUNCER_FILE_GAIN;
      source.connect(gain);
      gain.connect(channel);
      const at = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
      const seconds = Number.isFinite(buffer.duration) && buffer.duration > 0 ? buffer.duration : 0;
      extras = this.startSquelch(ctx, gain, at, seconds);
      source.start(at);
      return {
        lineId, priority: ANNOUNCER_LINES[lineId].priority, durationMs: Math.round(seconds * 1000),
        kind: 'file', gain, source, extras,
      };
    } catch {
      for (const extra of extras) disconnectNode(extra);
      disconnectNode(gain);
      disconnectNode(source);
      return null;
    }
  }

  /** En öppningsklick vid replikstart och en stängningsblip strax före filslut. */
  private startSquelch(ctx: AudioContext, dest: GainNode, at: number, durationSeconds: number): AudioBufferSourceNode[] {
    const out: AudioBufferSourceNode[] = [];
    const buffers = this.squelch;
    if (!buffers) return out;
    const start = (buffer: AudioBuffer | null, when: number): void => {
      if (!buffer) return;
      try {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(dest);
        src.start(when);
        out.push(src);
      } catch { /* en tappad squelch får aldrig tysta rösten */ }
    };
    start(buffers.start, at);
    const endAt = at + Math.max(0.02, durationSeconds - RADIO_SQUELCH_END_LEAD_S);
    start(buffers.end, endAt);
    return out;
  }

  /** Radio-fallback: kort diskret squelch (två dämpade brus-/tonslag, wet 0) via kanalen. */
  startRadio(lineId: AnnouncerLineId): AnnouncerVoice | null {
    const bus = this.bus;
    const ctx = this.ctx;
    const channel = this.channel;
    if (!bus || !ctx || !channel) return null;
    let gain: GainNode | null = null;
    try {
      gain = ctx.createGain();
      gain.gain.value = 1;
      gain.connect(channel);
      const radioBus: VoiceBus = { ...bus, master: gain };
      noiseHit(radioBus, { type: 'bandpass', freq: 1750, toFreq: 1350, q: 1.1, gain: 0.15, attack: 0.004, decay: 0.06, wet: 0 });
      toneHit(radioBus, { freq: 920, toFreq: 780, gain: 0.07, attack: 0.003, decay: 0.05, type: 'triangle', wet: 0 });
      noiseHit(radioBus, { type: 'highpass', freq: 2400, toFreq: 1800, q: 0.7, gain: 0.09, attack: 0.004, decay: 0.07, at: 0.09, wet: 0 });
      toneHit(radioBus, { freq: 640, toFreq: 520, gain: 0.055, attack: 0.004, decay: 0.055, type: 'triangle', at: 0.095, wet: 0 });
      return { lineId, priority: ANNOUNCER_LINES[lineId].priority, durationMs: ANNOUNCER_RADIO_CUE_MS, kind: 'radio', gain, source: null };
    } catch { disconnectNode(gain); return null; }
  }

  /** Kort fade ut: line-gain → 0 och source.stop vid fade-slut. Aldrig överlapp. */
  fadeOut(voice: AnnouncerVoice, fadeMs: number): void {
    try {
      const end = (this.ctx?.currentTime ?? 0) + fadeMs / 1000;
      if (voice.gain && this.ctx) {
        const now = this.ctx.currentTime;
        const param = voice.gain.gain;
        param.cancelScheduledValues(now);
        param.setValueAtTime(param.value, now);
        param.linearRampToValueAtTime(0, end);
        voice.source?.stop(end + 0.02);
        for (const extra of voice.extras ?? []) {
          try { extra.stop(end + 0.02); } catch { /* redan slut */ }
        }
      } else {
        voice.source?.stop();
      }
    } catch {
      try { voice.source?.stop(); } catch { /* ignorera */ }
    }
  }

  /** Frigör noderna. `stopSource` stoppar en pågående källa (fade/cancel). */
  stopVoice(voice: AnnouncerVoice, stopSource: boolean): void {
    try {
      if (voice.source) {
        if (stopSource) voice.source.stop();
        disconnectNode(voice.source);
      }
      for (const extra of voice.extras ?? []) {
        if (stopSource) {
          try { extra.stop(); } catch { /* redan slut */ }
        }
        disconnectNode(extra);
      }
    } catch { /* ignorera */ }
    disconnectNode(voice.gain);
  }

  dispose(): void {
    this.disposed = true;
    this.detach(true);
    this.buffers.clear();
    this.decodeFailures.clear();
    this.rawPromises.clear();
    this.manifestMap = new Map();
    this.manifestValue = 'idle';
    this.preparedValue = false;
  }
}
