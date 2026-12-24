import { describe, expect, it } from 'vitest';
import {
  Announcer,
  ANNOUNCER_DEFAULT_VOLUME,
  ANNOUNCER_END_HOLD_MS,
  ANNOUNCER_END_PAD_MS,
  ANNOUNCER_FADE_MS,
  ANNOUNCER_FILE_GAIN,
  ANNOUNCER_GAP_MS,
  ANNOUNCER_HOLD_MARGIN_MS,
  ANNOUNCER_LINE_IDS,
  ANNOUNCER_LINES,
  ANNOUNCER_MANIFEST,
  ANNOUNCER_MAX_PENDING,
  ANNOUNCER_RADIO_CUE_MS,
  mapManifestFiles,
  type AnnouncerHudState,
  type AnnouncerLineId,
  type AnnouncerOptions,
} from '../src/audio/announcer';
import type { VoiceBus } from '../src/audio/bus';
import {
  fillSquelch, RADIO_COMPRESSOR, RADIO_HIGHPASS_HZ, RADIO_LOWPASS_HZ,
  RADIO_SHAPER_DRIVE, RADIO_SQUELCH_END_LEAD_S, RADIO_SQUELCH_END_PEAK,
  RADIO_SQUELCH_END_S, RADIO_SQUELCH_START_PEAK, RADIO_SQUELCH_START_S,
  radioShaperCurve,
} from '../src/audio/announcer-radio';

/**
 * GRÅBOX — announcer: prioritetskö, cooldown, triggers, manifest/fallback och
 * duck/hold. Helt deterministiskt: fejkad klocka/timers, fejkad fetch-server
 * och en liten inspelande WebAudio-kontext (inget DOM, ingen riktig AudioContext).
 */

const VOICE_MS = 1000;
const BASE = 'https://voice.test/';
const resolveUrl = (path: string): string => `${BASE}${path}`;

const manifestWith = (...files: string[]): { version: number; files: string[] } => ({ version: 1, files });

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** Vänta ut mikrotask-kedjan (fetch → json → arrayBuffer → decode) utan riktiga timers. */
async function settle(): Promise<void> {
  for (let i = 0; i < 300; i += 1) await Promise.resolve();
}

// ---------------------------------------------------------------- fake WebAudio

type ParamEvent = { kind: 'set' | 'linear' | 'exp' | 'target' | 'cancel'; value?: number; time?: number; tau?: number };

class FakeParam {
  value = 0;
  readonly events: ParamEvent[] = [];
  setValueAtTime(value: number, time: number): void {
    this.value = value;
    this.events.push({ kind: 'set', value, time });
  }
  linearRampToValueAtTime(value: number, time: number): void {
    this.value = value;
    this.events.push({ kind: 'linear', value, time });
  }
  exponentialRampToValueAtTime(value: number, time: number): void {
    this.value = value;
    this.events.push({ kind: 'exp', value, time });
  }
  setTargetAtTime(value: number, time: number, tau: number): void {
    this.value = value;
    this.events.push({ kind: 'target', value, time, tau });
  }
  cancelScheduledValues(time: number): void {
    this.events.push({ kind: 'cancel', time });
  }
}

class FakeNode {
  readonly targets: FakeNode[] = [];
  disconnected = false;
  connect(target: FakeNode): void {
    this.targets.push(target);
  }
  disconnect(): void {
    this.disconnected = true;
  }
}

class FakeGain extends FakeNode {
  readonly gain = new FakeParam();
}

class FakeSource extends FakeNode {
  buffer: unknown = null;
  readonly playbackRate = new FakeParam();
  readonly starts: number[] = [];
  readonly stops: number[] = [];
  start(when = 0, _offset = 0, _duration = 0): void {
    this.starts.push(when);
  }
  stop(when?: number): void {
    this.stops.push(when ?? -1);
  }
}

class FakeOscillator extends FakeNode {
  type = 'sine';
  readonly frequency = new FakeParam();
  readonly starts: number[] = [];
  readonly stops: number[] = [];
  start(when = 0): void {
    this.starts.push(when);
  }
  stop(when?: number): void {
    this.stops.push(when ?? -1);
  }
}

class FakeFilter extends FakeNode {
  type = 'lowpass';
  readonly frequency = new FakeParam();
  readonly Q = new FakeParam();
  readonly gain = new FakeParam();
}

class FakeShaper extends FakeNode {
  curve: Float32Array | null = null;
  oversample = 'none';
}

class FakeCompressor extends FakeNode {
  readonly threshold = new FakeParam();
  readonly knee = new FakeParam();
  readonly ratio = new FakeParam();
  readonly attack = new FakeParam();
  readonly release = new FakeParam();
}

class FakeBuffer {
  readonly duration: number;
  readonly sampleRate: number;
  readonly numberOfChannels: number;
  readonly data: Float32Array;
  constructor(channels: number, length: number, sampleRate: number) {
    this.numberOfChannels = channels;
    this.sampleRate = sampleRate;
    this.duration = length / sampleRate;
    this.data = new Float32Array(length);
  }
  getChannelData(channel = 0): Float32Array {
    return channel === 0 ? this.data : new Float32Array(1);
  }
}

class FakeContext {
  state: 'running' | 'suspended' | 'closed' = 'running';
  readonly sampleRate = 48000;
  readonly sources: FakeSource[] = [];
  readonly gains: FakeGain[] = [];
  readonly oscillators: FakeOscillator[] = [];
  readonly filters: FakeFilter[] = [];
  readonly shapers: FakeShaper[] = [];
  readonly compressors: FakeCompressor[] = [];
  readonly buffers: FakeBuffer[] = [];
  readonly decodeCalls: number[] = [];
  decodeGate: { promise: Promise<void>; resolve: () => void } | null = null;
  private readonly clock: FakeClock;

  constructor(clock: FakeClock) {
    this.clock = clock;
  }

  get currentTime(): number {
    return this.clock.time / 1000;
  }

  createGain(): FakeGain {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }

  createBufferSource(): FakeSource {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }

  createOscillator(): FakeOscillator {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
  }

  createBiquadFilter(): FakeFilter {
    const filter = new FakeFilter();
    this.filters.push(filter);
    return filter;
  }

  createWaveShaper(): FakeShaper {
    const shaper = new FakeShaper();
    this.shapers.push(shaper);
    return shaper;
  }

  createDynamicsCompressor(): FakeCompressor {
    const compressor = new FakeCompressor();
    this.compressors.push(compressor);
    return compressor;
  }

  createBuffer(channels: number, length: number, sampleRate: number): FakeBuffer {
    const buffer = new FakeBuffer(channels, length, sampleRate);
    this.buffers.push(buffer);
    return buffer;
  }

  async decodeAudioData(raw: ArrayBuffer): Promise<AudioBuffer> {
    const view = new Int32Array(raw);
    this.decodeCalls.push(view[0] ?? 0);
    if (this.decodeGate) await this.decodeGate.promise;
    if (((view[1] ?? 0) & 1) === 1) throw new Error('decode-fel');
    return { duration: (view[0] ?? 0) / 1000, sampleRate: this.sampleRate, __voice: true } as unknown as AudioBuffer;
  }
}

class FakeClock {
  time = 0;
  private nextId = 1;
  private readonly timers: Array<{ id: number; at: number; fn: () => void; cancelled: boolean }> = [];

  now = (): number => this.time;

  setTimer = (fn: () => void, ms: number): unknown => {
    const timer = { id: this.nextId, at: this.time + Math.max(0, ms), fn, cancelled: false };
    this.nextId += 1;
    this.timers.push(timer);
    return timer.id;
  };

  clearTimer = (handle: unknown): void => {
    const timer = this.timers.find((candidate) => candidate.id === handle);
    if (timer) timer.cancelled = true;
  };

  /** Hoppa framåt och avfyra timers i tidordning (FIFO vid samma tid). */
  advance(ms: number): void {
    const target = this.time + ms;
    for (;;) {
      let next: { id: number; at: number; fn: () => void; cancelled: boolean } | null = null;
      for (const timer of this.timers) {
        if (timer.cancelled || timer.at > target) continue;
        if (!next || timer.at < next.at || (timer.at === next.at && timer.id < next.id)) next = timer;
      }
      if (!next) break;
      next.cancelled = true;
      this.time = next.at;
      next.fn();
    }
    this.time = target;
  }
}

// ---------------------------------------------------------------- fake voice server

interface FakeFile {
  durationMs: number;
  decodeFail?: boolean;
  status?: number;
}

function makeRaw(durationMs: number, decodeFail: boolean): ArrayBuffer {
  const buffer = new ArrayBuffer(8);
  const view = new Int32Array(buffer);
  view[0] = durationMs;
  view[1] = decodeFail ? 1 : 0;
  return buffer;
}

class FakeServer {
  readonly requests: string[] = [];
  manifest: unknown = manifestWith(...ANNOUNCER_LINE_IDS.map((id) => `${id}.mp3`));
  manifestStatus: 'ok' | 'missing' | 'bad-json' | 'throw' = 'ok';
  readonly files = new Map<string, FakeFile>();

  constructor(durationMs = VOICE_MS) {
    for (const id of ANNOUNCER_LINE_IDS) this.files.set(`${id}.mp3`, { durationMs });
  }

  readonly fetch = (async (input: string | URL | Request): Promise<Response> => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const path = rawUrl.startsWith(BASE) ? rawUrl.slice(BASE.length) : rawUrl;
    this.requests.push(path);
    const response = (ok: boolean, json?: () => unknown, buffer?: () => ArrayBuffer): Response =>
      ({
        ok,
        status: ok ? 200 : 404,
        json: async () => (json ? json() : null),
        arrayBuffer: async () => (buffer ? buffer() : new ArrayBuffer(0)),
      }) as unknown as Response;
    if (path === ANNOUNCER_MANIFEST) {
      if (this.manifestStatus === 'throw') throw new Error('nätverk');
      if (this.manifestStatus === 'missing') return response(false);
      if (this.manifestStatus === 'bad-json') return response(true, () => { throw new Error('trasig json'); });
      return response(true, () => this.manifest);
    }
    const file = this.files.get(path.split('/').pop() ?? '');
    if (!file || file.status === 404) return response(false);
    return response(true, undefined, () => makeRaw(file.durationMs, file.decodeFail === true));
  }) as unknown as typeof fetch;
}

interface VoiceRig {
  readonly ctx: FakeContext;
  readonly master: FakeGain;
  readonly bus: VoiceBus;
}

function makeBus(clock: FakeClock): VoiceRig {
  const ctx = new FakeContext(clock);
  const master = new FakeGain();
  const bus: VoiceBus = {
    ctx: ctx as unknown as AudioContext,
    master: master as unknown as GainNode,
    reverb: new FakeNode() as unknown as ConvolverNode,
    noise: { duration: 2, __noise: true } as unknown as AudioBuffer,
  };
  return { ctx, master, bus };
}

// ---------------------------------------------------------------- harness

interface HarnessOptions {
  volume?: number;
  fallback?: 'radio' | 'silent';
  prepare?: boolean;
  manifest?: unknown;
  manifestStatus?: FakeServer['manifestStatus'];
  files?: Record<string, number | null | FakeFile>;
  durationMs?: number;
}

interface Harness {
  clock: FakeClock;
  server: FakeServer;
  ctx: FakeContext;
  master: FakeGain;
  bus: VoiceBus;
  announcer: Announcer;
  duck: boolean[];
  holds: number[];
  /** Filröster (dekodade röstbuffertar), inte radio-cuens bruskällor. */
  voiceSources(): FakeSource[];
  /** Alla hämtade röstfiler (utan manifestet). */
  fileRequests(): string[];
}

async function createHarness(options: HarnessOptions = {}): Promise<Harness> {
  const clock = new FakeClock();
  const server = new FakeServer(options.durationMs ?? VOICE_MS);
  if (options.manifest !== undefined) server.manifest = options.manifest;
  if (options.manifestStatus) server.manifestStatus = options.manifestStatus;
  for (const [name, file] of Object.entries(options.files ?? {})) {
    if (file === null) server.files.delete(name);
    else if (typeof file === 'number') server.files.set(name, { durationMs: file });
    else server.files.set(name, file);
  }
  const rig = makeBus(clock);
  const duck: boolean[] = [];
  const holds: number[] = [];
  const announcer = new Announcer({
    volume: options.volume,
    fallback: options.fallback,
    onDuck: (value) => duck.push(value),
    onHold: (ms) => holds.push(ms),
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    fetchImpl: server.fetch,
    resolveUrl,
  });
  if (options.prepare !== false) {
    announcer.prepare(rig.bus);
    await settle();
  }
  return {
    clock,
    server,
    ctx: rig.ctx,
    master: rig.master,
    bus: rig.bus,
    announcer,
    duck,
    holds,
    voiceSources: () => rig.ctx.sources.filter((source) => (source.buffer as { __voice?: boolean } | null)?.__voice === true),
    fileRequests: () => server.requests.filter((request) => request !== ANNOUNCER_MANIFEST),
  };
}

function endVoice(h: Harness, durationMs = VOICE_MS): void {
  h.clock.advance(durationMs + ANNOUNCER_END_PAD_MS);
}

function nextAfterGap(h: Harness): void {
  h.clock.advance(ANNOUNCER_GAP_MS);
}

/** Låt pågående röst sluta och nästa (om någon väntar) starta efter gapet. */
function playThrough(h: Harness, durationMs = VOICE_MS): void {
  endVoice(h, durationMs);
  nextAfterGap(h);
}

function hud(playerKills: number, otherKills: readonly number[], timeRemaining = 100, durationSeconds = 120): AnnouncerHudState {
  return {
    timeRemaining,
    durationSeconds,
    playerKills,
    standings: [{ isPlayer: true, kills: playerKills }, ...otherKills.map((kills) => ({ isPlayer: false, kills }))],
  };
}

// ================================================================ line data

describe('announcer-lines', () => {
  it('har exakta id:n, standardfiler, texter, prioriteter, cooldown och TTL', () => {
    expect(ANNOUNCER_LINE_IDS).toEqual([
      'match-start', 'lead-taken', 'lead-lost', 'killstreak-3', 'killstreak-5',
      'final-60', 'low-ammo', 'victory', 'defeat',
    ]);
    expect(ANNOUNCER_MANIFEST).toBe('audio/voice/manifest.json');
    expect(Object.keys(ANNOUNCER_LINES).sort()).toEqual([...ANNOUNCER_LINE_IDS].sort());
    expect(ANNOUNCER_MAX_PENDING).toBe(6);
    expect(ANNOUNCER_DEFAULT_VOLUME).toBe(0.8);

    const expected: Record<AnnouncerLineId, { text: string; priority: number; cooldownMs: number; ttlMs: number; group?: string }> = {
      'match-start': { text: 'Team Deathmatch. Weapons free.', priority: 100, cooldownMs: 0, ttlMs: 1500 },
      'lead-taken': { text: 'Taking the lead.', priority: 65, cooldownMs: 12000, ttlMs: 4500, group: 'lead' },
      'lead-lost': { text: 'Enemy in the lead.', priority: 65, cooldownMs: 12000, ttlMs: 4500, group: 'lead' },
      'killstreak-3': { text: 'Three in a row. Keep it up.', priority: 55, cooldownMs: 0, ttlMs: 2500 },
      'killstreak-5': { text: 'Five in a row. Unstoppable.', priority: 80, cooldownMs: 0, ttlMs: 2500 },
      'final-60': { text: 'Sixty seconds left.', priority: 75, cooldownMs: 0, ttlMs: 4000 },
      'low-ammo': { text: 'Low ammo. Reload.', priority: 25, cooldownMs: 30000, ttlMs: 5000 },
      victory: { text: 'Victory.', priority: 100, cooldownMs: 0, ttlMs: 6000 },
      defeat: { text: 'Defeat.', priority: 100, cooldownMs: 0, ttlMs: 6000 },
    };
    for (const id of ANNOUNCER_LINE_IDS) {
      const def = ANNOUNCER_LINES[id];
      const want = expected[id];
      expect(def.id).toBe(id);
      expect(def.file).toBe(`${id}.mp3`);
      expect(def.text).toBe(want.text);
      expect(def.priority).toBe(want.priority);
      expect(def.cooldownMs).toBe(want.cooldownMs);
      expect(def.cooldownGroup ?? def.id).toBe(want.group ?? id);
      expect(def.ttlMs).toBe(want.ttlMs);
    }
    // lead-taken/lead-lost delar gruppen `lead`, low-ammo har egen lång cooldown.
    expect(ANNOUNCER_LINES['lead-taken'].cooldownGroup).toBe('lead');
    expect(ANNOUNCER_LINES['lead-lost'].cooldownGroup).toBe('lead');
    expect(ANNOUNCER_LINES['low-ammo'].cooldownMs).toBe(30000);
  });

  it('mapManifestFiles: mp3 > wav > ogg, sökvägar normaliseras och okända filer ignoreras', () => {
    const map = mapManifestFiles([
      'audio/voice/victory.wav',
      'victory.mp3',
      'lead-taken.ogg',
      'junk.mp3',
      '/audio/voice//match-start.wav',
      'audio\\voice\\defeat.MP3',
      'low-ammo.mp3?cache=1#x',
      42,
      null,
      '',
    ]);
    expect(map.get('victory')).toBe('victory.mp3');
    expect(map.get('lead-taken')).toBe('lead-taken.ogg');
    expect(map.get('match-start')).toBe('match-start.wav');
    expect(map.get('defeat')).toBe('defeat.MP3');
    expect(map.get('low-ammo')).toBe('low-ammo.mp3');
    expect(map.has('killstreak-3')).toBe(false);
    expect(map.size).toBe(5);
    expect(mapManifestFiles('inte en lista').size).toBe(0);
    expect(mapManifestFiles(null).size).toBe(0);
    expect(mapManifestFiles(['../..', '.', '']).size).toBe(0);
  });
});

// ================================================================ queue, gap, preemption

describe('prioritetskö, gap och preemption', () => {
  it('spelar högst prioritet först, en röst i taget, med säkerhetsgap och FIFO vid lika prioritet', async () => {
    // Korta filer (100 ms) så att hela den sex djupa kön hinner spelas innan TTL:erna (2,5–5 s) löper ut.
    const SHORT = 100;
    const h = await createHarness({ durationMs: SHORT });
    expect(h.announcer.request('victory')).toBe(true); // pågående (100) så allt annat köas
    for (const id of ['low-ammo', 'killstreak-3', 'match-start', 'lead-taken', 'killstreak-5', 'final-60'] as const) {
      expect(h.announcer.request(id)).toBe(true);
    }
    const d0 = h.announcer.debug();
    expect(d0.current).toBe('victory');
    expect(d0.speaking).toBe(true);
    expect(d0.pending).toEqual(['match-start', 'killstreak-5', 'final-60', 'lead-taken', 'killstreak-3', 'low-ammo']);
    expect(h.voiceSources()).toHaveLength(1);

    const order = ['match-start', 'killstreak-5', 'final-60', 'lead-taken', 'killstreak-3', 'low-ammo'] as const;
    const starts = [h.voiceSources()[0]!.starts[0]!];
    for (const expected of order) {
      endVoice(h, SHORT);
      expect(h.announcer.debug().current).toBeNull();
      expect(h.announcer.debug().speaking).toBe(false);
      if (expected !== 'low-ammo') expect(h.announcer.debug().state).toBe('gap');
      nextAfterGap(h);
      expect(h.announcer.debug().current).toBe(expected);
      expect(h.announcer.debug().speaking).toBe(true);
      const sources = h.voiceSources();
      expect(sources).toHaveLength(starts.length + 1);
      starts.push(sources[sources.length - 1]!.starts[0]!);
    }
    expect(starts).toHaveLength(7);
    for (let i = 1; i < starts.length; i += 1) {
      // Varje ny röst startar först efter föregående fils slut + gap (aldrig överlapp).
      expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual((SHORT + ANNOUNCER_GAP_MS) / 1000);
    }
    expect(h.announcer.debug().played).toEqual(['victory', 'match-start', 'killstreak-5', 'final-60', 'lead-taken', 'killstreak-3', 'low-ammo']);
    endVoice(h, SHORT);
    expect(h.announcer.debug().ducked).toBe(false);
    expect(h.announcer.debug().pending).toEqual([]);
    expect(h.announcer.debug().state).toBe('idle');
  });

  it('dedupe: samma line-id ligger aldrig dubbelt i kön eller mot pågående röst', async () => {
    const h = await createHarness();
    expect(h.announcer.request('victory')).toBe(true);
    expect(h.announcer.request('killstreak-3')).toBe(true);
    expect(h.announcer.request('killstreak-3')).toBe(false);
    expect(h.announcer.debug().pending).toEqual(['killstreak-3']);
    expect(h.announcer.request('victory')).toBe(false); // redan spelande
    expect(h.announcer.request('lead-taken')).toBe(true);
    expect(h.announcer.request('lead-taken')).toBe(false);
    expect(h.announcer.debug().pending).toEqual(['lead-taken', 'killstreak-3']);
    endVoice(h);
    nextAfterGap(h);
    expect(h.announcer.debug().current).toBe('lead-taken');
    expect(h.announcer.request('lead-taken')).toBe(false); // pågående line-id
    expect(h.announcer.debug().played).toEqual(['victory', 'lead-taken']);
  });

  it('släpper utgångna TTL-repliker innan de startar (TTL räknas från request)', async () => {
    const h = await createHarness({ files: { 'victory.mp3': 6000 } });
    expect(h.announcer.request('victory')).toBe(true); // blockerar i 6000 ms
    expect(h.announcer.request('lead-taken')).toBe(true); // TTL 4500
    expect(h.announcer.request('low-ammo')).toBe(true); // TTL 5000
    h.clock.advance(4499);
    expect(h.announcer.debug().pending).toEqual(['lead-taken', 'low-ammo']);
    h.clock.advance(1);
    expect(h.announcer.debug().pending).toEqual(['low-ammo']);
    h.clock.advance(500);
    expect(h.announcer.debug().pending).toEqual([]);
    endVoice(h, 6000);
    expect(h.announcer.debug().played).toEqual(['victory']);
    expect(h.announcer.debug().current).toBeNull();
    expect(h.announcer.debug().ducked).toBe(false);
    h.clock.advance(2000);
    expect(h.voiceSources()).toHaveLength(1);
  });

  it('begränsar kön till sex: lägst prioriterad släpps, ny lägre/equal avvisas', async () => {
    const h = await createHarness();
    expect(h.announcer.request('victory')).toBe(true);
    for (const id of ['match-start', 'killstreak-5', 'final-60', 'lead-taken', 'killstreak-3', 'low-ammo'] as const) {
      expect(h.announcer.request(id)).toBe(true);
    }
    expect(h.announcer.debug().pending).toEqual(['match-start', 'killstreak-5', 'final-60', 'lead-taken', 'killstreak-3', 'low-ammo']);
    // defeat (100) är viktigare än lägst (low-ammo 25) → low-ammo släpps.
    expect(h.announcer.request('defeat')).toBe(true);
    expect(h.announcer.debug().pending).toEqual(['match-start', 'defeat', 'killstreak-5', 'final-60', 'lead-taken', 'killstreak-3']);
    // low-ammo (25) är nu lägre än lägst (killstreak-3 55) → avvisas.
    expect(h.announcer.request('low-ammo')).toBe(false);
    expect(h.announcer.debug().pending).toEqual(['match-start', 'defeat', 'killstreak-5', 'final-60', 'lead-taken', 'killstreak-3']);
    // dubblett av redan köad → avvisas.
    expect(h.announcer.request('defeat')).toBe(false);
    // FIFO vid lika prioritet: match-start (100) började före defeat (100).
    endVoice(h);
    nextAfterGap(h);
    expect(h.announcer.debug().current).toBe('match-start');
    endVoice(h);
    nextAfterGap(h);
    expect(h.announcer.debug().current).toBe('defeat');
  });

  it('preempt: högre prioritet fadear ut pågående röst; nästa startar först efter fade + gap', async () => {
    const h = await createHarness();
    expect(h.announcer.request('low-ammo')).toBe(true);
    expect(h.ctx.gains).toHaveLength(2); // kanal + line-gain
    expect(h.ctx.gains[1]!.gain.value).toBe(ANNOUNCER_FILE_GAIN);
    const lowGain = h.ctx.gains[1]!;
    const lowSource = h.voiceSources()[0]!;

    h.clock.advance(100);
    expect(h.announcer.request('killstreak-3')).toBe(true); // 55 > 25 → preempt
    let d = h.announcer.debug();
    expect(d.current).toBe('low-ammo');
    expect(d.state).toBe('fading');
    expect(d.fading).toBe(true);
    expect(d.speaking).toBe(true);
    expect(d.pending).toEqual(['killstreak-3']);
    expect(h.voiceSources()).toHaveLength(1); // ingen ny röst ännu
    const fadeEnd = (100 + ANNOUNCER_FADE_MS) / 1000;
    const ramp = lowGain.gain.events.find((event) => event.kind === 'linear');
    expect(ramp?.value).toBe(0);
    expect(ramp?.time).toBeCloseTo(fadeEnd, 6);
    expect(lowSource.stops[0]).toBeCloseTo(fadeEnd + 0.02, 6);

    // En ännu högre replik hinner köas medan faden pågår → den ska starta först.
    h.clock.advance(10);
    expect(h.announcer.request('lead-taken')).toBe(true); // 65 > 55
    expect(h.announcer.debug().pending).toEqual(['lead-taken', 'killstreak-3']);
    expect(h.announcer.debug().state).toBe('fading');

    h.clock.advance(70); // t = 180: faden klar → gap, fortfarande ingen ny röst
    d = h.announcer.debug();
    expect(d.current).toBeNull();
    expect(d.state).toBe('gap');
    expect(d.ducked).toBe(true);
    expect(h.voiceSources()).toHaveLength(1);
    h.clock.advance(ANNOUNCER_GAP_MS - 1);
    expect(h.announcer.debug().current).toBeNull();
    expect(h.voiceSources()).toHaveLength(1);
    h.clock.advance(1); // t = 530: gapet slut → lead-taken startar
    expect(h.announcer.debug().current).toBe('lead-taken');
    expect(h.announcer.debug().played).toEqual(['low-ammo', 'lead-taken']);
    expect(h.announcer.debug().pending).toEqual(['killstreak-3']);
    const leadSource = h.voiceSources()[1]!;
    expect(leadSource.starts[0]).toBeCloseTo(fadeEnd + ANNOUNCER_GAP_MS / 1000, 6);
    expect(leadSource.starts[0]!).toBeGreaterThan(lowSource.stops[0]!);

    // Efter lead-taken: killstreak-3 (55) väntade kvar och startar efter slut + gap.
    playThrough(h);
    expect(h.announcer.debug().current).toBe('killstreak-3');
    const third = h.voiceSources()[2]!;
    expect(third.starts[0]! - leadSource.starts[0]!).toBeGreaterThanOrEqual((VOICE_MS + ANNOUNCER_GAP_MS) / 1000);
    endVoice(h);
    expect(h.announcer.debug().played).toEqual(['low-ammo', 'lead-taken', 'killstreak-3']);
    expect(h.duck).toEqual([true, false]);
  });

  it('lika eller lägre prioritet preemptar inte utan köas', async () => {
    const h = await createHarness();
    expect(h.announcer.request('victory')).toBe(true); // 100
    expect(h.announcer.request('match-start')).toBe(true); // 100, lika → köas
    expect(h.announcer.request('low-ammo')).toBe(true); // 25 → köas
    const d = h.announcer.debug();
    expect(d.current).toBe('victory');
    expect(d.state).toBe('playing');
    expect(d.pending).toEqual(['match-start', 'low-ammo']);
    expect(h.voiceSources()).toHaveLength(1);
    expect(h.voiceSources()[0]!.stops).toEqual([]); // ingen fade/stop
  });
});

// ================================================================ cooldowns

describe('cooldowns', () => {
  it('low-ammo: 30 s cooldown delas av skott och tomt magasin', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    playThrough(h);
    h.announcer.onWeaponFired(6, 30); // tröskel 6 → startar
    const startedAt = h.clock.time;
    expect(h.announcer.debug().current).toBe('low-ammo');
    expect(h.announcer.debug().played).toEqual(['match-start', 'low-ammo']);
    playThrough(h);

    h.clock.advance(30000 - (h.clock.time - startedAt) - 100); // 29,9 s efter start
    h.announcer.onWeaponFired(2, 30);
    h.announcer.onWeaponEmpty();
    expect(h.announcer.debug().played).toEqual(['match-start', 'low-ammo']);
    expect(h.announcer.debug().pending).toEqual([]);
    expect(h.announcer.debug().current).toBeNull();

    h.clock.advance(100); // exakt 30 s efter start → cooldown släppt
    h.announcer.onWeaponEmpty();
    expect(h.announcer.debug().current).toBe('low-ammo');
    expect(h.announcer.debug().played).toEqual(['match-start', 'low-ammo', 'low-ammo']);
  });

  it('lead: första HUD är baslinje, strikt ledning krävs och lead-taken/lead-lost delar 12 s', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    playThrough(h);
    h.announcer.onHud(hud(0, [0]));
    expect(h.announcer.debug().leader).toBe(false);
    expect(h.announcer.debug().played).toEqual(['match-start']);

    h.announcer.onHud(hud(1, [0])); // icke-ledare → ledare
    expect(h.announcer.debug().current).toBe('lead-taken');
    expect(h.announcer.debug().leader).toBe(true);
    const leadStart = h.clock.time;
    playThrough(h);
    const at = (ms: number): void => h.clock.advance(ms - (h.clock.time - leadStart));

    at(2000);
    h.announcer.onHud(hud(1, [1])); // delad ledning = icke-ledare → lead-lost blockeras av lead-gruppen
    expect(h.announcer.debug().leader).toBe(false);
    expect(h.announcer.debug().current).toBeNull();
    expect(h.announcer.debug().played).toEqual(['match-start', 'lead-taken']);

    at(3000);
    h.announcer.onHud(hud(2, [1])); // ledare igen → lead-taken blockeras av SAMMA grupp
    expect(h.announcer.debug().leader).toBe(true);
    expect(h.announcer.debug().current).toBeNull();
    expect(h.announcer.debug().played).toEqual(['match-start', 'lead-taken']);

    at(11999);
    h.announcer.onHud(hud(2, [8])); // fortfarande inom 12 s → ingen lead-lost
    expect(h.announcer.debug().current).toBeNull();
    // (HUD:en satte wasLeader=false, så nästa HUD är en ny övergång…)
    at(12000);
    h.announcer.onHud(hud(3, [8])); // icke-ledare kvar → ingen övergång
    expect(h.announcer.debug().current).toBeNull();
    h.announcer.onHud(hud(4, [8])); // ledare → icke-ledare? nej: 4 < 8 → kvar icke-ledare
    expect(h.announcer.debug().current).toBeNull();
    // Ny övergång till ledare efter cooldownens slut → lead-taken släpps.
    h.announcer.onHud(hud(9, [8]));
    expect(h.announcer.debug().current).toBe('lead-taken');
    expect(h.announcer.debug().played).toEqual(['match-start', 'lead-taken', 'lead-taken']);
  });

  it('lead: delad ledning räknas som icke-ledare och ledarbyte ger lead-taken/lead-lost', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    playThrough(h);
    h.announcer.onHud(hud(2, [2, 1])); // baslinje: delad ledning → icke-ledare
    expect(h.announcer.debug().leader).toBe(false);
    h.announcer.onHud(hud(3, [2, 3])); // 3 vs 3 → inte strikt ledare
    expect(h.announcer.debug().current).toBeNull();
    expect(h.announcer.debug().played).toEqual(['match-start']);
    h.announcer.onHud(hud(4, [3, 3])); // nu strikt ledare
    expect(h.announcer.debug().leader).toBe(true);
    expect(h.announcer.debug().current).toBe('lead-taken');
    const leadStart = h.clock.time;
    playThrough(h);
    h.clock.advance(12000 - (h.clock.time - leadStart)); // lead-gruppens 12 s cooldown slut
    h.announcer.onHud(hud(4, [4, 0])); // delad igen → icke-ledare → lead-lost
    expect(h.announcer.debug().leader).toBe(false);
    expect(h.announcer.debug().current).toBe('lead-lost');
  });

  it('lead: första HUD sätter baslinje även när spelaren redan leder; standings kan ge playerKills', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    playThrough(h);
    h.announcer.onHud(hud(5, [0]));
    expect(h.announcer.debug().leader).toBe(true);
    expect(h.announcer.debug().played).toEqual(['match-start']); // ingen lead-taken på baslinjen
    h.announcer.onHud(hud(5, [5])); // delad → icke-ledare
    expect(h.announcer.debug().current).toBe('lead-lost');

    // Ny match (nollställer cooldown): playerKills saknas/ogiltigt → spelarens rad i standings används.
    h.announcer.matchStarted(120);
    playThrough(h);
    h.announcer.onHud({
      timeRemaining: 100, durationSeconds: 120, playerKills: Number.NaN,
      standings: [{ isPlayer: true, kills: 1 }, { isPlayer: false, kills: 0 }],
    });
    expect(h.announcer.debug().leader).toBe(true);
    h.announcer.onHud({
      timeRemaining: 99, durationSeconds: 120, playerKills: Number.NaN,
      standings: [{ isPlayer: true, kills: 1 }, { isPlayer: false, kills: 1 }, { isPlayer: false, kills: 0 }],
    });
    expect(h.announcer.debug().leader).toBe(false);
    expect(h.announcer.debug().current).toBe('lead-lost');
  });

  it('matchStarted nollställer streak, lead- och final-60-state samt cooldowns mellan matcher', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    playThrough(h);
    h.announcer.onHud(hud(0, [], 100));
    h.announcer.onHud(hud(1, [0], 100)); // lead-taken startar → lead-cooldown
    playThrough(h);
    h.announcer.onHud(hud(0, [0], 100)); // blocked av cooldown, men wasLeader uppdateras
    h.announcer.onHud(hud(0, [], 60)); // final-60 startar
    expect(h.announcer.debug().current).toBe('final-60');
    playThrough(h);
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill(); // streak 2

    h.announcer.matchStarted(120);
    let d = h.announcer.debug();
    expect(d.streak).toBe(0);
    expect(d.leader).toBeNull();
    expect(d.finalSixty).toBe('armed');
    playThrough(h);
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill(); // streak 2 i nya matchen → ingen killstreak-3
    expect(h.announcer.debug().current).toBeNull();
    h.announcer.onHud(hud(0, [], 60)); // final-60 får trigga igen (en gång)
    expect(h.announcer.debug().current).toBe('final-60');
    playThrough(h);
    h.announcer.onHud(hud(0, [], 59));
    expect(h.announcer.debug().current).toBeNull();
    // lead-cooldownen är nollställd: övergång 0→ledare släpps direkt.
    h.announcer.onHud(hud(1, [0], 59));
    expect(h.announcer.debug().current).toBe('lead-taken');
    playThrough(h);
    h.announcer.onPlayerKill(); // streak 3 → killstreak-3
    expect(h.announcer.debug().current).toBe('killstreak-3');
    d = h.announcer.debug();
    expect(d.played).toEqual(['match-start', 'final-60', 'lead-taken', 'killstreak-3']);
  });

  it('killstreak: 3 och 5 triggar en gång per streak; död nollställer och tillåter nya', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    playThrough(h);
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill();
    expect(h.announcer.debug().streak).toBe(2);
    expect(h.announcer.debug().current).toBeNull();
    h.announcer.onPlayerKill(); // 3
    expect(h.announcer.debug().current).toBe('killstreak-3');
    expect(h.announcer.debug().played).toEqual(['match-start', 'killstreak-3']);
    playThrough(h);
    h.announcer.onPlayerKill(); // 4
    expect(h.announcer.debug().current).toBeNull();
    h.announcer.onPlayerKill(); // 5
    expect(h.announcer.debug().current).toBe('killstreak-5');
    expect(h.announcer.debug().played).toEqual(['match-start', 'killstreak-3', 'killstreak-5']);
    playThrough(h);
    h.announcer.onPlayerKill(); // 6 → inget
    h.announcer.onPlayerKill(); // 7 → inget
    expect(h.announcer.debug().current).toBeNull();
    expect(h.announcer.debug().played).toEqual(['match-start', 'killstreak-3', 'killstreak-5']);
    h.announcer.onPlayerDied();
    expect(h.announcer.debug().streak).toBe(0);
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill();
    expect(h.announcer.debug().current).toBeNull();
    h.announcer.onPlayerKill(); // 3 igen efter död
    expect(h.announcer.debug().current).toBe('killstreak-3');
    playThrough(h);
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill(); // 5 igen
    expect(h.announcer.debug().current).toBe('killstreak-5');
    expect(h.announcer.debug().played).toEqual(['match-start', 'killstreak-3', 'killstreak-5', 'killstreak-3', 'killstreak-5']);
  });

  it('final-60: triggar exakt en gång när tiden korsar 60 s (startduration > 60)', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    playThrough(h);
    h.announcer.onHud(hud(0, [], 61));
    expect(h.announcer.debug().finalSixty).toBe('armed');
    expect(h.announcer.debug().current).toBeNull();
    h.announcer.onHud(hud(0, [], 60.01));
    expect(h.announcer.debug().current).toBeNull();
    h.announcer.onHud(hud(0, [], 60));
    expect(h.announcer.debug().current).toBe('final-60');
    expect(h.announcer.debug().finalSixty).toBe('fired');
    playThrough(h);
    h.announcer.onHud(hud(0, [], 59));
    h.announcer.onHud(hud(0, [], 30));
    h.announcer.onHud(hud(0, [], 0.5));
    expect(h.announcer.debug().played).toEqual(['match-start', 'final-60']);
    expect(h.announcer.debug().current).toBeNull();
    // ogiltig tid varken triggar eller förstör state
    h.announcer.onHud({ timeRemaining: Number.NaN, durationSeconds: 120, playerKills: 0, standings: [] });
    expect(h.announcer.debug().finalSixty).toBe('fired');
  });

  it('final-60: ingen trigger om matchen startade med duration <= 60 eller saknad/ogiltig duration', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(60);
    playThrough(h);
    h.announcer.onHud({ timeRemaining: 59, durationSeconds: 60, playerKills: 0, standings: [] });
    h.announcer.onHud({ timeRemaining: 0.2, durationSeconds: 60, playerKills: 0, standings: [] });
    expect(h.announcer.debug().finalSixty).toBe('inactive');
    expect(h.announcer.debug().played).toEqual(['match-start']);

    expect(h.announcer.matchStarted(Number.NaN)).toBe(true); // ogiltig → 0, match-start köas ändå
    expect(h.announcer.debug().finalSixty).toBe('inactive');
    playThrough(h);
    h.announcer.onHud({ timeRemaining: 59, durationSeconds: 0, playerKills: 0, standings: [] });
    expect(h.announcer.debug().played).toEqual(['match-start']);
    expect(h.announcer.debug().current).toBeNull();

    expect(h.announcer.matchStarted(-30)).toBe(true);
    playThrough(h);
    h.announcer.onHud({ timeRemaining: 55, durationSeconds: -30, playerKills: 0, standings: [] });
    expect(h.announcer.debug().played).toEqual(['match-start']);

    // Duration > 60 men första HUD är redan <= 60 → korsar från startdurationen → triggar en gång.
    h.announcer.matchStarted(120);
    playThrough(h);
    h.announcer.onHud(hud(0, [], 59));
    expect(h.announcer.debug().current).toBe('final-60');
  });
});

// ================================================================ triggers

describe('triggers: matchstart, ammo, matchslut', () => {
  it('matchStarted köar match-start, duckar och kallar onHold; ny match spelar om och rensar', async () => {
    const h = await createHarness();
    expect(h.announcer.matchStarted(120)).toBe(true);
    let d = h.announcer.debug();
    expect(d.phase).toBe('active');
    expect(d.current).toBe('match-start');
    expect(d.played).toEqual(['match-start']);
    expect(d.speaking).toBe(true);
    expect(d.ducked).toBe(true);
    expect(d.prepared).toBe(true);
    expect(h.duck).toEqual([true]);
    expect(h.holds).toEqual([VOICE_MS + ANNOUNCER_HOLD_MARGIN_MS]);
    expect(h.voiceSources()).toHaveLength(1);
    expect((h.voiceSources()[0]!.buffer as { __voice?: boolean }).__voice).toBe(true);

    // Ny match mitt i en replik: gammal röst stoppas, match-start spelas om, kön rensas.
    expect(h.announcer.request('low-ammo')).toBe(true);
    expect(h.announcer.request('finns-inte' as AnnouncerLineId)).toBe(false);
    expect(h.announcer.matchStarted(90)).toBe(true);
    d = h.announcer.debug();
    expect(d.played).toEqual(['match-start']);
    expect(d.pending).toEqual([]);
    expect(d.current).toBe('match-start');
    expect(h.voiceSources()).toHaveLength(2);
    expect(h.voiceSources()[0]!.stops.length).toBeGreaterThan(0); // gamla rösten stoppad
    expect(h.duck).toEqual([true, false, true]); // duck släpps och tas igen för nya matchen
    expect(h.holds).toEqual([1500, 1500]);
  });

  it('low-ammo: tröskel max(1, floor(mag * 0.2)); ogiltiga tal ignoreras', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    playThrough(h);
    h.announcer.onWeaponFired(7, 30); // 7 > 6 → inget
    expect(h.announcer.debug().current).toBeNull();
    h.announcer.onWeaponFired(6, 30); // 6 <= 6 → low-ammo
    expect(h.announcer.debug().current).toBe('low-ammo');
    playThrough(h);
    h.clock.advance(30000);

    h.announcer.onWeaponFired(2, 4); // max(1, floor(0.8)=0) = 1 → 2 > 1 → inget
    expect(h.announcer.debug().current).toBeNull();
    h.announcer.onWeaponFired(1, 4); // 1 <= 1 → low-ammo
    expect(h.announcer.debug().current).toBe('low-ammo');
    playThrough(h);
    h.clock.advance(30000);

    h.announcer.onWeaponFired(1, 1); // max(1, 0) = 1 → low-ammo
    expect(h.announcer.debug().current).toBe('low-ammo');
  });

  it('low-ammo: ogiltiga tal och ammo 0 via onWeaponFired ignoreras; onWeaponEmpty triggar', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    playThrough(h);
    const invalid: Array<[number, number]> = [
      [Number.NaN, 30], [5, Number.NaN], [Number.POSITIVE_INFINITY, 30], [5, Number.POSITIVE_INFINITY],
      [-1, 30], [0, 30], [5, 0], [5, -3],
    ];
    for (const [ammo, mag] of invalid) h.announcer.onWeaponFired(ammo, mag);
    expect(h.announcer.debug().current).toBeNull();
    expect(h.announcer.debug().played).toEqual(['match-start']);
    expect(h.announcer.debug().pending).toEqual([]);
    h.announcer.onWeaponEmpty(); // magasinet redan tomt → low-ammo
    expect(h.announcer.debug().current).toBe('low-ammo');
    expect(h.announcer.debug().played).toEqual(['match-start', 'low-ammo']);
  });

  it('matchEnded(true): rensar lägre kö, onHold(7000), fadear ut lägre pågående röst och spelar victory efter fade + gap', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    playThrough(h); // match-start klar
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill(); // streak 3 → killstreak-3
    playThrough(h); // låt killstreak-3 spela klart
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill(); // streak 5 → killstreak-5 (80) startar
    const preemptAt = h.clock.time;
    expect(h.announcer.debug().current).toBe('killstreak-5');
    expect(h.announcer.debug().played).toEqual(['match-start', 'killstreak-3', 'killstreak-5']);

    h.announcer.onHud(hud(5, [0], 61)); // baslinje: ledare
    h.announcer.onHud(hud(5, [6], 61)); // ledare → icke-ledare → lead-lost (65) köas
    h.announcer.onHud(hud(5, [6], 60)); // final-60 (75) köas
    h.announcer.onWeaponFired(6, 30); // low-ammo (25) köas
    expect(h.announcer.debug().pending).toEqual(['final-60', 'lead-lost', 'low-ammo']);
    const holdsBefore = h.holds.length;

    h.clock.advance(100);
    h.announcer.matchEnded(true);
    let d = h.announcer.debug();
    expect(d.phase).toBe('ended');
    expect(d.current).toBe('killstreak-5'); // fadear ut, inte bortkastad direkt
    expect(d.state).toBe('fading');
    expect(d.fading).toBe(true);
    expect(d.pending).toEqual(['victory']); // lägre köade repliker rensade
    expect(d.played).toEqual(['match-start', 'killstreak-3', 'killstreak-5']);
    expect(h.holds.slice(holdsBefore)).toEqual([ANNOUNCER_END_HOLD_MS]);
    expect(h.holds).toContain(7000);
    // match-start: true→false; killstreak-3: true→false; killstreak-5: true (pågår).
    expect(h.duck).toEqual([true, false, true, false, true]);
    const killSource = h.voiceSources()[2]!;
    const killGain = h.ctx.gains[3]!;
    const fadeEnd = (preemptAt + 100 + ANNOUNCER_FADE_MS) / 1000;
    expect(killGain.gain.events.find((event) => event.kind === 'linear')?.time).toBeCloseTo(fadeEnd, 6);
    expect(killSource.stops[0]).toBeCloseTo(fadeEnd + 0.02, 6);

    h.clock.advance(ANNOUNCER_FADE_MS); // fade klar → gap, victory väntar
    d = h.announcer.debug();
    expect(d.current).toBeNull();
    expect(d.state).toBe('gap');
    expect(d.pending).toEqual(['victory']);
    expect(d.ducked).toBe(true);
    expect(h.voiceSources()).toHaveLength(3);
    h.clock.advance(ANNOUNCER_GAP_MS - 1);
    expect(h.voiceSources()).toHaveLength(3);
    h.clock.advance(1);
    d = h.announcer.debug();
    expect(d.current).toBe('victory');
    expect(d.played).toEqual(['match-start', 'killstreak-3', 'killstreak-5', 'victory']);
    expect(d.pending).toEqual([]);
    expect(d.state).toBe('playing');
    const victorySource = h.voiceSources()[3]!;
    expect(victorySource.starts[0]).toBeCloseTo(fadeEnd + ANNOUNCER_GAP_MS / 1000, 6);
    expect(victorySource.starts[0]!).toBeGreaterThan(killSource.stops[0]!); // aldrig överlapp
    expect(h.holds[h.holds.length - 1]).toBe(VOICE_MS + ANNOUNCER_HOLD_MARGIN_MS);

    // Efter matchslut: inga fler triggers, dubblett matchEnded ignoreras.
    endVoice(h);
    d = h.announcer.debug();
    expect(d.ducked).toBe(false);
    expect(h.duck).toEqual([true, false, true, false, true, false]);
    const playedAfter = [...d.played];
    const holdsAfter = h.holds.length;
    h.announcer.matchEnded(false);
    expect(h.holds.length).toBe(holdsAfter);
    h.announcer.onHud(hud(99, [], 30));
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill();
    h.announcer.onPlayerDied();
    h.announcer.onWeaponFired(6, 30);
    h.announcer.onWeaponEmpty();
    h.clock.advance(5000);
    expect(h.announcer.debug().played).toEqual(playedAfter);
    expect(h.announcer.debug().pending).toEqual([]);
    expect(h.announcer.debug().current).toBeNull();
    expect(h.announcer.debug().streak).toBe(5); // kills efter ended ignoreras (ingen ökning, ingen nollställning)
    expect(h.voiceSources()).toHaveLength(4);
  });

  it('matchEnded(false): köar defeat, rensar lägre kö och preemptar inte en lika prioriterad pågående röst', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120); // match-start (100) spelar
    expect(h.announcer.request('killstreak-3')).toBe(true);
    expect(h.announcer.request('low-ammo')).toBe(true);
    expect(h.announcer.debug().pending).toEqual(['killstreak-3', 'low-ammo']);
    h.announcer.matchEnded(false);
    let d = h.announcer.debug();
    expect(d.phase).toBe('ended');
    expect(d.current).toBe('match-start');
    expect(d.state).toBe('playing'); // 100 är inte strikt lägre än defeat (100) → ingen preempt
    expect(h.voiceSources()[0]!.stops).toEqual([]);
    expect(d.pending).toEqual(['defeat']);
    expect(h.holds).toEqual([VOICE_MS + ANNOUNCER_HOLD_MARGIN_MS, ANNOUNCER_END_HOLD_MS]);

    endVoice(h); // match-start tar slut → gap (defeat väntar)
    d = h.announcer.debug();
    expect(d.current).toBeNull();
    expect(d.state).toBe('gap');
    expect(d.ducked).toBe(true);
    expect(h.voiceSources()).toHaveLength(1);
    nextAfterGap(h);
    d = h.announcer.debug();
    expect(d.current).toBe('defeat');
    expect(d.played).toEqual(['match-start', 'defeat']);
    expect(d.pending).toEqual([]);
    endVoice(h);
    expect(h.announcer.debug().ducked).toBe(false);
    expect(h.duck).toEqual([true, false]);
  });
});

// ================================================================ manifest & fallback

describe('manifest, dekodning och fallback', () => {
  it('hämtar endast listade filer: mp3 > wav > ogg, okända ignoreras, saknad replik ger radio utan 404', async () => {
    const h = await createHarness({
      manifest: manifestWith(
        'audio/voice/match-start.wav',
        'victory.mp3',
        'victory.wav',
        'audio/voice//lead-taken.ogg',
        'not-a-line.mp3',
        'audio/voice/low-ammo.MP3',
        'killstreak-5.mp3',
      ),
      files: { 'match-start.wav': 1000, 'lead-taken.ogg': 800, 'low-ammo.MP3': 600, 'killstreak-5.mp3': null },
    });

    expect(h.server.requests.filter((request) => request === ANNOUNCER_MANIFEST)).toHaveLength(1);
    expect([...h.fileRequests()].sort()).toEqual([
      'audio/voice/killstreak-5.mp3',
      'audio/voice/lead-taken.ogg',
      'audio/voice/low-ammo.MP3',
      'audio/voice/match-start.wav',
      'audio/voice/victory.mp3',
    ]);
    expect(h.fileRequests()).not.toContain('audio/voice/victory.wav'); // mp3 hade prioritet
    expect(h.fileRequests()).not.toContain('audio/voice/not-a-line.mp3'); // okänd fil ignoreras
    expect(h.fileRequests()).not.toContain('audio/voice/defeat.mp3'); // ej listad → ingen 404

    let d = h.announcer.debug();
    expect(d.manifest).toBe('ready');
    expect(d.prepared).toBe(true);
    expect(d.available).toEqual(['match-start', 'lead-taken', 'low-ammo', 'victory']); // line-ordning
    expect(d.lines['match-start']).toBe('ready');
    expect(d.lines['lead-taken']).toBe('ready');
    expect(d.lines['low-ammo']).toBe('ready');
    expect(d.lines['victory']).toBe('ready');
    expect(d.lines['killstreak-5']).toBe('failed'); // listad men 404
    expect(d.lines['defeat']).toBe('unlisted');
    expect(d.lines['killstreak-3']).toBe('unlisted');

    // Ej listad replik → radio-cue, ingen filhämtning, ingen 404.
    const requestsBefore = h.fileRequests().length;
    expect(h.announcer.request('defeat')).toBe(true);
    d = h.announcer.debug();
    expect(d.current).toBe('defeat');
    expect(d.played).toEqual(['defeat']);
    expect(d.lastLine).toBe('defeat');
    expect(d.ducked).toBe(true);
    expect(h.fileRequests()).toHaveLength(requestsBefore);
    expect(h.ctx.oscillators.length).toBeGreaterThan(0); // radio-cue: toneHit
    expect(h.voiceSources()).toHaveLength(0); // ingen filröst
    expect(h.holds).toEqual([ANNOUNCER_RADIO_CUE_MS + ANNOUNCER_HOLD_MARGIN_MS]);
    expect(h.duck).toEqual([true]);
    endVoice(h, ANNOUNCER_RADIO_CUE_MS);
    expect(h.announcer.debug().ducked).toBe(false);

    // Listad men saknad (404) → radio-fallback, inget nytt försök.
    expect(h.announcer.request('killstreak-5')).toBe(true);
    expect(h.announcer.debug().current).toBe('killstreak-5');
    expect(h.announcer.debug().played).toEqual(['defeat', 'killstreak-5']);
    expect(h.fileRequests()).toHaveLength(requestsBefore);
    expect(h.holds[h.holds.length - 1]).toBe(ANNOUNCER_RADIO_CUE_MS + ANNOUNCER_HOLD_MARGIN_MS);
    endVoice(h, ANNOUNCER_RADIO_CUE_MS);

    // Dekodad fil (wav) spelas som fil, med filens längd i onHold.
    expect(h.announcer.request('lead-taken')).toBe(true);
    expect(h.voiceSources()).toHaveLength(1);
    expect(h.holds[h.holds.length - 1]).toBe(800 + ANNOUNCER_HOLD_MARGIN_MS);
    expect(h.announcer.debug().current).toBe('lead-taken');
  });

  it('saknat manifest: bara manifestanrop, alla repliker blir radio, inga upprepade försök på ny ctx', async () => {
    const h = await createHarness({ manifestStatus: 'missing' });
    expect(h.server.requests).toEqual([ANNOUNCER_MANIFEST]);
    let d = h.announcer.debug();
    expect(d.manifest).toBe('missing');
    expect(d.prepared).toBe(true);
    expect(d.available).toEqual([]);
    expect(d.lines['match-start']).toBe('unlisted');

    expect(h.announcer.request('match-start')).toBe(true);
    d = h.announcer.debug();
    expect(d.current).toBe('match-start');
    expect(d.lastLine).toBe('match-start');
    expect(d.played).toEqual(['match-start']);
    expect(d.ducked).toBe(true);
    expect(h.duck).toEqual([true]);
    expect(h.holds).toEqual([ANNOUNCER_RADIO_CUE_MS + ANNOUNCER_HOLD_MARGIN_MS]);
    expect(h.ctx.oscillators).toHaveLength(2);
    expect(h.ctx.sources).toHaveLength(2); // två noiseHit-brus
    expect(h.fileRequests()).toEqual([]);
    endVoice(h, ANNOUNCER_RADIO_CUE_MS);
    expect(h.announcer.debug().ducked).toBe(false);

    // Stängd ctx → ny ctx: manifestet hämtas inte om, men radio fungerar på nya ctx.
    h.ctx.state = 'closed';
    const rig2 = makeBus(h.clock);
    h.announcer.prepare(rig2.bus);
    await settle();
    expect(h.server.requests).toEqual([ANNOUNCER_MANIFEST]);
    expect(h.announcer.debug().prepared).toBe(true);
    expect(h.announcer.debug().available).toEqual([]);
    expect(h.announcer.request('victory')).toBe(true);
    expect(h.announcer.debug().current).toBe('victory');
    expect(rig2.ctx.oscillators).toHaveLength(2);
    expect(rig2.ctx.sources).toHaveLength(2);
    expect(h.announcer.debug().played).toEqual(['match-start', 'victory']);
  });

  it('ogiltigt manifest (files ej lista / trasig JSON / nätverksfel) → radio-fallback utan krasch', async () => {
    const scenarios: HarnessOptions[] = [
      { manifest: { version: 1, files: 'inte-en-lista' } },
      { manifest: { version: 1 } },
      { manifest: null },
      { manifestStatus: 'bad-json' },
      { manifestStatus: 'throw' },
    ];
    for (const scenario of scenarios) {
      const h = await createHarness(scenario);
      expect(h.announcer.debug().manifest).toBe('missing');
      expect(h.announcer.debug().prepared).toBe(true);
      expect(h.server.requests).toEqual([ANNOUNCER_MANIFEST]);
      expect(h.announcer.request('match-start')).toBe(true);
      expect(h.announcer.debug().current).toBe('match-start');
      expect(h.ctx.oscillators.length).toBeGreaterThan(0);
      expect(h.voiceSources()).toHaveLength(0);
      expect(h.fileRequests()).toEqual([]);
    }
  });

  it('dekodfel → radio-fallback, ingen ny fetch; ny ctx dekodar om från cachad rådata', async () => {
    const h = await createHarness({
      manifest: manifestWith('match-start.mp3', 'victory.wav'),
      files: { 'victory.wav': 700, 'match-start.mp3': { durationMs: 1000, decodeFail: true } },
    });
    expect(h.server.requests.filter((request) => request === ANNOUNCER_MANIFEST)).toHaveLength(1);
    expect(h.fileRequests()).toEqual(['audio/voice/match-start.mp3', 'audio/voice/victory.wav']);
    expect(h.ctx.decodeCalls).toHaveLength(2);
    let d = h.announcer.debug();
    expect(d.prepared).toBe(true);
    expect(d.available).toEqual(['victory']);
    expect(d.lines['match-start']).toBe('failed');
    expect(d.lines['victory']).toBe('ready');
    expect(d.played).toEqual([]);

    expect(h.announcer.request('match-start')).toBe(true);
    d = h.announcer.debug();
    expect(d.current).toBe('match-start');
    expect(d.played).toEqual(['match-start']);
    expect(h.ctx.oscillators.length).toBeGreaterThan(0); // radio
    expect(h.voiceSources()).toHaveLength(0);
    expect(h.ctx.decodeCalls).toHaveLength(2); // ingen omdekodning i samma ctx
    expect(h.fileRequests()).toHaveLength(2); // ingen ny fetch
    endVoice(h, ANNOUNCER_RADIO_CUE_MS);

    // Ny ctx: samma rådata dekodas om (victory lyckas, match-start prövas igen men felar).
    const rig2 = makeBus(h.clock);
    h.announcer.prepare(rig2.bus);
    await settle();
    expect(rig2.ctx.decodeCalls).toHaveLength(2);
    expect(h.ctx.decodeCalls).toHaveLength(2); // gamla ctx orörd
    expect(h.server.requests.filter((request) => request === ANNOUNCER_MANIFEST)).toHaveLength(1);
    expect(h.fileRequests()).toHaveLength(2);
    expect(h.announcer.debug().available).toEqual(['victory']);
    expect(h.announcer.debug().lines['match-start']).toBe('failed');
    expect(h.announcer.request('victory')).toBe(true);
    const fresh = rig2.ctx.sources.filter((source) => (source.buffer as { __voice?: boolean } | null)?.__voice === true);
    expect(fresh).toHaveLength(1);
    expect(h.holds[h.holds.length - 1]).toBe(700 + ANNOUNCER_HOLD_MARGIN_MS);
  });

  it('väntar in pågående dekodning av listad fil innan kön startar (ingen radio i förtid)', async () => {
    const h = await createHarness({ prepare: false });
    const gate = deferred();
    h.ctx.decodeGate = gate;
    h.announcer.prepare(h.bus);
    await settle();

    let d = h.announcer.debug();
    expect(d.manifest).toBe('ready');
    expect(d.prepared).toBe(false);
    expect(d.available).toEqual([]);
    expect(d.lines['match-start']).toBe('pending');
    expect(h.announcer.request('match-start')).toBe(true);
    d = h.announcer.debug();
    expect(d.current).toBeNull();
    expect(d.speaking).toBe(false);
    expect(d.pending).toEqual(['match-start']);
    expect(h.ctx.oscillators).toHaveLength(0);
    expect(h.voiceSources()).toHaveLength(0);
    expect(h.duck).toEqual([]);
    expect(h.holds).toEqual([]);
    expect(h.fileRequests()).toHaveLength(9); // rådata för alla listade filer är redan hämtad

    h.clock.advance(1000); // inom TTL (1500 ms); fortfarande ingen radio
    expect(h.announcer.debug().current).toBeNull();
    expect(h.announcer.debug().pending).toEqual(['match-start']);
    expect(h.ctx.oscillators).toHaveLength(0);

    gate.resolve();
    await settle();
    d = h.announcer.debug();
    expect(d.prepared).toBe(true);
    expect(d.available).toHaveLength(9);
    expect(d.current).toBe('match-start');
    expect(d.ducked).toBe(true);
    expect(h.voiceSources()).toHaveLength(1);
    expect(h.ctx.oscillators).toHaveLength(0); // fil, inte radio
    expect(h.duck).toEqual([true]);
    expect(h.holds).toEqual([VOICE_MS + ANNOUNCER_HOLD_MARGIN_MS]);
  });

  it('request före prepare köas och startar när kanalen och dekodningen är klar', async () => {
    const h = await createHarness({ prepare: false });
    expect(h.announcer.request('match-start')).toBe(true);
    let d = h.announcer.debug();
    expect(d.current).toBeNull();
    expect(d.speaking).toBe(false);
    expect(d.pending).toEqual(['match-start']);
    expect(h.duck).toEqual([]);
    expect(h.holds).toEqual([]);
    h.clock.advance(500); // fortfarande inom TTL
    h.announcer.prepare(h.bus);
    await settle();
    d = h.announcer.debug();
    expect(d.current).toBe('match-start');
    expect(d.played).toEqual(['match-start']);
    expect(d.prepared).toBe(true);
    expect(h.duck).toEqual([true]);
    expect(h.voiceSources()).toHaveLength(1);
  });

  it('prepare är idempotent; ny ctx dekodar om från cachad rådata utan nya fetch', async () => {
    const h = await createHarness({
      prepare: false,
      manifest: manifestWith('match-start.mp3', 'victory.wav'),
      files: { 'victory.wav': 700 },
    });
    h.announcer.prepare(h.bus);
    h.announcer.prepare(h.bus); // innan manifestet hunnit ladda
    await settle();
    h.announcer.prepare(h.bus); // efter
    await settle();
    expect(h.server.requests.filter((request) => request === ANNOUNCER_MANIFEST)).toHaveLength(1);
    expect(h.fileRequests()).toHaveLength(2);
    expect(h.ctx.gains).toHaveLength(1); // bara kanalen
    expect(h.ctx.gains[0]!.targets).toContain(h.ctx.filters[0]); // kanalen → radio-högpass
    expect(h.ctx.decodeCalls).toHaveLength(2);

    expect(h.announcer.request('match-start')).toBe(true);
    expect(h.voiceSources()).toHaveLength(1);
    expect(h.ctx.gains).toHaveLength(2); // kanal + line-gain
    h.announcer.prepare(h.bus); // samma ctx → rör inte pågående röst
    await settle();
    expect(h.announcer.debug().current).toBe('match-start');
    expect(h.ctx.gains).toHaveLength(2);
    expect(h.ctx.decodeCalls).toHaveLength(2);
    expect(h.fileRequests()).toHaveLength(2);

    // Stängd ctx → ny ctx: rådata cachad, inga nya fetch, omdekodning på nya ctx.
    h.ctx.state = 'closed';
    const rig2 = makeBus(h.clock);
    h.announcer.prepare(rig2.bus);
    await settle();
    expect(h.server.requests.filter((request) => request === ANNOUNCER_MANIFEST)).toHaveLength(1);
    expect(h.fileRequests()).toHaveLength(2);
    expect(h.ctx.decodeCalls).toHaveLength(2); // gamla ctx orörd
    expect(rig2.ctx.decodeCalls).toHaveLength(2); // omdekodat
    expect(h.announcer.debug().available).toEqual(['match-start', 'victory']);
    expect(h.announcer.debug().current).toBeNull(); // gamla rösten stoppades
    expect(h.voiceSources()[0]!.stops.length).toBeGreaterThan(0);
    expect(h.announcer.request('victory')).toBe(true);
    const fresh = rig2.ctx.sources.filter((source) => (source.buffer as { __voice?: boolean } | null)?.__voice === true);
    expect(fresh).toHaveLength(1);
    expect(h.holds[h.holds.length - 1]).toBe(700 + ANNOUNCER_HOLD_MARGIN_MS);
    expect(h.duck).toEqual([true, false, true]); // gammal duck släppt, ny röst duckar
  });
});

// ================================================================ radio effect

describe('militär radioeffekt på announcer-kanalen', () => {
  interface SquelchSource extends FakeSource {
    buffer: { __graboxSquelch: 'start' | 'end' };
  }
  const squelchSources = (h: Harness): SquelchSource[] =>
    h.ctx.sources.filter((source) => {
      const kind = (source.buffer as { __graboxSquelch?: 'start' | 'end' } | null)?.__graboxSquelch;
      return kind === 'start' || kind === 'end';
    }) as SquelchSource[];

  it('bygger högpass → lågpass → mjuk WaveShaper → kompressor → bus.master på röstkanalen', async () => {
    const h = await createHarness();
    expect(h.ctx.filters).toHaveLength(2);
    const highpass = h.ctx.filters[0]!;
    const lowpass = h.ctx.filters[1]!;
    expect(highpass.type).toBe('highpass');
    expect(highpass.frequency.value).toBe(RADIO_HIGHPASS_HZ);
    expect(highpass.Q.value).toBeCloseTo(0.707, 9);
    expect(lowpass.type).toBe('lowpass');
    expect(lowpass.frequency.value).toBe(RADIO_LOWPASS_HZ);
    expect(lowpass.Q.value).toBeCloseTo(0.707, 9);
    expect(h.ctx.shapers).toHaveLength(1);
    expect(h.ctx.compressors).toHaveLength(1);
    const shaper = h.ctx.shapers[0]!;
    const compressor = h.ctx.compressors[0]!;
    const channel = h.ctx.gains[0]!;
    // Hela kedjan i ordning; inget annat hänger på kanalen.
    expect(channel.targets).toEqual([highpass]);
    expect(highpass.targets).toEqual([lowpass]);
    expect(lowpass.targets).toEqual([shaper]);
    expect(shaper.targets).toEqual([compressor]);
    expect(compressor.targets).toEqual([h.master]);

    // Mjuk, symmetrisk och monoton tanh-kurva med enhetsförstärkning vid ±1.
    const curve = shaper.curve;
    expect(curve).not.toBeNull();
    expect(curve!.length).toBeGreaterThan(1000);
    expect(curve![0]).toBeCloseTo(-1, 6);
    expect(curve![curve!.length - 1]).toBeCloseTo(1, 6);
    expect(curve![Math.floor(curve!.length / 2)]).toBeCloseTo(0, 6);
    for (let i = 1; i < curve!.length; i += 1) expect(curve![i]!).toBeGreaterThanOrEqual(curve![i - 1]!);
    // Lätt mättnad: lutningen i mitten är bara ~1,6× (inte hård dist).
    const mid = Math.floor(curve!.length / 2);
    const dx = 2 / (curve!.length - 1);
    const centerSlope = (curve![mid + 1]! - curve![mid - 1]!) / (2 * dx);
    expect(centerSlope).toBeCloseTo(RADIO_SHAPER_DRIVE / Math.tanh(RADIO_SHAPER_DRIVE), 2);
    expect(centerSlope).toBeGreaterThan(1.3);
    expect(centerSlope).toBeLessThan(1.9);
    expect(shaper.oversample).toBe('2x');

    expect(compressor.threshold.value).toBe(RADIO_COMPRESSOR.thresholdDb);
    expect(compressor.knee.value).toBe(RADIO_COMPRESSOR.kneeDb);
    expect(compressor.ratio.value).toBe(RADIO_COMPRESSOR.ratio);
    expect(compressor.attack.value).toBe(RADIO_COMPRESSOR.attackSeconds);
    expect(compressor.release.value).toBe(RADIO_COMPRESSOR.releaseSeconds);

    // Volymreglaget är fortfarande kanalens gain; duckningen ligger kvar på
    // `duck`-noden och announcern fadear fortfarande via line-gainen.
    expect(channel.gain.value).toBe(ANNOUNCER_DEFAULT_VOLUME);
    expect(h.announcer.request('victory')).toBe(true);
    expect(channel.gain.value).toBe(ANNOUNCER_DEFAULT_VOLUME);
    expect(h.duck).toEqual([true]);
  });

  it('lägger en kort squelch vid start och slut (samma line-gain, inga oscillatorer)', async () => {
    const h = await createHarness();
    expect(h.announcer.request('victory')).toBe(true);
    expect(h.voiceSources()).toHaveLength(1);
    expect(h.voiceSources()[0]!.starts[0]).toBe(0);

    const clips = squelchSources(h);
    expect(clips).toHaveLength(2);
    const start = clips.find((clip) => clip.buffer.__graboxSquelch === 'start')!;
    const end = clips.find((clip) => clip.buffer.__graboxSquelch === 'end')!;
    expect(start.starts[0]).toBeCloseTo(0, 9);
    expect(end.starts[0]).toBeCloseTo(VOICE_MS / 1000 - RADIO_SQUELCH_END_LEAD_S, 9);

    const lineGain = h.ctx.gains[1]!;
    expect(lineGain.gain.value).toBe(ANNOUNCER_FILE_GAIN);
    expect(start.targets).toEqual([lineGain]);
    expect(end.targets).toEqual([lineGain]);
    expect(lineGain.targets).toEqual([h.ctx.gains[0]!]);
    // Squelchen är ren brusblip: 0 oscillatorer, inga extra gain-noder.
    expect(h.ctx.oscillators).toHaveLength(0);
    expect(h.ctx.gains).toHaveLength(2);

    const startBuf = h.ctx.buffers[0]!;
    const endBuf = h.ctx.buffers[1]!;
    expect(startBuf.duration).toBeCloseTo(RADIO_SQUELCH_START_S, 9);
    expect(endBuf.duration).toBeCloseTo(RADIO_SQUELCH_END_S, 9);
    const peak = (buffer: FakeBuffer): number => buffer.data.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    expect(peak(startBuf)).toBeCloseTo(RADIO_SQUELCH_START_PEAK, 6);
    expect(peak(endBuf)).toBeCloseTo(RADIO_SQUELCH_END_PEAK, 6);
    expect(Math.abs(startBuf.data[0]!)).toBe(0);
    expect(Math.abs(startBuf.data[startBuf.data.length - 1]!)).toBeLessThan(1e-5);
    expect(Math.abs(endBuf.data[endBuf.data.length - 1]!)).toBeLessThan(1e-5);

    // Filens egen längd styr fortfarande sluttimern: squelchen förlänger inte rösten.
    endVoice(h);
    expect(h.announcer.debug().current).toBeNull();
    expect(h.duck).toEqual([true, false]);
  });

  it('fadar ut och stoppar squelchen tillsammans med rösten; volym 0 tystar allt', async () => {
    const h = await createHarness();
    expect(h.announcer.request('low-ammo')).toBe(true);
    h.clock.advance(100);
    expect(h.announcer.request('killstreak-3')).toBe(true); // 55 > 25 → preempt
    expect(h.announcer.debug().state).toBe('fading');
    const fading = squelchSources(h);
    expect(fading).toHaveLength(2);
    const fadeEnd = (100 + ANNOUNCER_FADE_MS) / 1000;
    for (const clip of fading) {
      expect(clip.stops.length).toBeGreaterThan(0);
      expect(clip.stops[0]).toBeCloseTo(fadeEnd + 0.02, 6);
    }

    h.clock.advance(ANNOUNCER_FADE_MS);
    nextAfterGap(h);
    expect(h.announcer.debug().current).toBe('killstreak-3');
    const active = squelchSources(h).slice(-2);
    h.announcer.setVolume(0);
    expect(h.announcer.debug().ducked).toBe(false);
    expect(h.announcer.debug().speaking).toBe(false);
    for (const clip of active) expect(clip.stops.length).toBeGreaterThan(0);
    expect(h.ctx.gains[0]!.gain.value).toBe(0);
    expect(h.ctx.filters[0]!.frequency.value).toBe(RADIO_HIGHPASS_HZ); // kedjan står kvar
  });
});

describe('announcer-radio helpers', () => {
  it('fillSquelch är deterministisk, peak-normaliserad och tyst i ändarna', () => {
    const sr = 48000;
    const a = new Float32Array(Math.round(sr * RADIO_SQUELCH_START_S));
    const b = new Float32Array(a.length);
    fillSquelch(a, sr, 'start');
    fillSquelch(b, sr, 'start');
    expect(Array.from(a)).toEqual(Array.from(b));
    expect(Math.abs(a[0]!)).toBe(0);
    expect(Math.max(...a.map(Math.abs))).toBeCloseTo(RADIO_SQUELCH_START_PEAK, 6);
    expect(Math.abs(a[a.length - 1]!)).toBeLessThan(1e-5);

    const end = new Float32Array(Math.round(sr * RADIO_SQUELCH_END_S));
    fillSquelch(end, sr, 'end');
    expect(Math.max(...end.map(Math.abs))).toBeCloseTo(RADIO_SQUELCH_END_PEAK, 6);
    expect(Math.abs(end[end.length - 1]!)).toBeLessThan(1e-5);
    // Dålig sample rate / tom buffert får aldrig kasta eller ge NaN.
    expect(() => fillSquelch(new Float32Array(0), Number.NaN, 'end')).not.toThrow();
  });

  it('radioShaperCurve är symmetrisk, monoton och enhetsnormaliserad', () => {
    const curve = radioShaperCurve();
    expect(curve.length).toBe(2049);
    expect(curve[0]).toBeCloseTo(-1, 9);
    expect(curve[curve.length - 1]).toBeCloseTo(1, 9);
    expect(curve[1024]).toBe(0);
    for (let i = 1; i < curve.length; i += 1) expect(curve[i]!).toBeGreaterThanOrEqual(curve[i - 1]!);
    for (const x of [0, 0.1, 0.25, 0.5, 0.75, 1]) {
      // x = −1..1 mappas till index 0..2048 (2048 steg över 2049 punkter).
      const index = Math.round((x + 1) * 1024);
      const exactX = index / 1024 - 1;
      const expected = Math.tanh(RADIO_SHAPER_DRIVE * exactX) / Math.tanh(RADIO_SHAPER_DRIVE);
      expect(curve[index]).toBeCloseTo(expected, 6); // Float32-kurva
    }
  });
});

// ================================================================ volume, duck, hold, lifecycle

describe('volym, duck, onHold och livscykel', () => {
  it('volym: default 0.8, klämning 0..1 och kanalens gain följer setVolume', async () => {
    const h = await createHarness();
    expect(h.announcer.volume).toBe(ANNOUNCER_DEFAULT_VOLUME);
    const channel = h.ctx.gains[0]!;
    expect(channel.gain.value).toBe(0.8);
    expect(channel.targets).toContain(h.ctx.filters[0]);

    h.announcer.setVolume(0.35);
    expect(h.announcer.volume).toBe(0.35);
    expect(channel.gain.value).toBe(0.35);
    expect(channel.gain.events.some((event) => event.kind === 'target' && event.value === 0.35)).toBe(true);
    h.announcer.setVolume(2);
    expect(h.announcer.volume).toBe(1);
    expect(channel.gain.value).toBe(1);
    h.announcer.setVolume(-3);
    expect(h.announcer.volume).toBe(0);
    expect(channel.gain.value).toBe(0);
    h.announcer.setVolume(Number.NaN); // ogiltigt → 0 (av)
    expect(h.announcer.volume).toBe(0);
    h.announcer.setVolume(0.5);
    expect(h.announcer.volume).toBe(0.5);
    expect(channel.gain.value).toBe(0.5);

    const quiet = await createHarness({ volume: 0 });
    expect(quiet.announcer.volume).toBe(0);
    expect(quiet.ctx.gains[0]!.gain.value).toBe(0);
    expect(quiet.announcer.request('match-start')).toBe(false);
    expect(quiet.duck).toEqual([]);
    expect(quiet.voiceSources()).toHaveLength(0);
  });

  it('volym 0 = av: stoppar pågående, tömmer kön, släpper duck, ignorerar nya repliker och matchstart', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    expect(h.announcer.request('low-ammo')).toBe(true); // köas bakom match-start
    expect(h.announcer.debug().pending).toEqual(['low-ammo']);
    expect(h.duck).toEqual([true]);

    h.announcer.setVolume(0);
    let d = h.announcer.debug();
    expect(d.current).toBeNull();
    expect(d.speaking).toBe(false);
    expect(d.pending).toEqual([]);
    expect(d.ducked).toBe(false);
    expect(h.duck).toEqual([true, false]);
    expect(h.ctx.gains[0]!.gain.value).toBe(0);
    expect(h.voiceSources()[0]!.stops.length).toBeGreaterThan(0); // pågående röst stoppad
    const sourcesBefore = h.ctx.sources.length;

    h.clock.advance(10000); // inga kvarlämnade timers får starta något
    expect(h.announcer.debug().played).toEqual(['match-start']);
    expect(h.ctx.sources).toHaveLength(sourcesBefore);
    expect(h.announcer.request('victory')).toBe(false);
    expect(h.announcer.request('low-ammo')).toBe(false);
    expect(h.announcer.matchStarted(120)).toBe(false); // tyst matchstart → ingen kö
    expect(h.announcer.debug().current).toBeNull();
    expect(h.announcer.debug().pending).toEqual([]);
    expect(h.duck).toEqual([true, false]);

    h.announcer.setVolume(0.8);
    h.clock.advance(5000);
    expect(h.announcer.debug().played).toEqual([]); // gammal kö återuppstår inte
    expect(h.announcer.debug().pending).toEqual([]);
    expect(h.announcer.debug().ducked).toBe(false);
    expect(h.announcer.request('victory')).toBe(true); // på igen → fungerar
    expect(h.announcer.debug().current).toBe('victory');
    expect(h.duck).toEqual([true, false, true]);
  });

  it('duck: true vid start, hålls över gap för köade repliker och släpps först när sista rösten slutat', async () => {
    const SHORT = 400; // korta filer så att killstreak-3 (TTL 2500) hinner fram i kön
    const h = await createHarness({ durationMs: SHORT });
    expect(h.announcer.request('victory')).toBe(true);
    expect(h.announcer.request('match-start')).toBe(true);
    expect(h.announcer.request('killstreak-3')).toBe(true);
    expect(h.duck).toEqual([true]);
    expect(h.announcer.debug().pending).toEqual(['match-start', 'killstreak-3']);

    endVoice(h, SHORT); // victory slut, kö finns → gap, fortfarande duckad
    expect(h.announcer.debug().state).toBe('gap');
    expect(h.announcer.debug().ducked).toBe(true);
    expect(h.duck).toEqual([true]);
    nextAfterGap(h);
    expect(h.announcer.debug().current).toBe('match-start');
    expect(h.duck).toEqual([true]); // ingen ny true

    endVoice(h, SHORT);
    nextAfterGap(h);
    expect(h.announcer.debug().current).toBe('killstreak-3');
    expect(h.duck).toEqual([true]);
    endVoice(h, SHORT);
    expect(h.announcer.debug().ducked).toBe(false);
    expect(h.announcer.debug().state).toBe('idle');
    expect(h.duck).toEqual([true, false]);
  });

  it('onDuck/onHold-fel får inte krascha eller stoppa uppspelningen', async () => {
    const clock = new FakeClock();
    const server = new FakeServer(VOICE_MS);
    const rig = makeBus(clock);
    let duckCalls = 0;
    let holdCalls = 0;
    const announcer = new Announcer({
      onDuck: () => {
        duckCalls += 1;
        throw new Error('duck-fel');
      },
      onHold: () => {
        holdCalls += 1;
        throw new Error('hold-fel');
      },
      now: clock.now,
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
      fetchImpl: server.fetch,
      resolveUrl,
    });
    announcer.prepare(rig.bus);
    await settle();
    expect(() => announcer.request('victory')).not.toThrow();
    expect(duckCalls).toBe(1);
    expect(holdCalls).toBe(1);
    expect(announcer.debug().current).toBe('victory');
    expect(announcer.debug().ducked).toBe(true);
    expect(() => clock.advance(VOICE_MS + ANNOUNCER_END_PAD_MS)).not.toThrow();
    expect(duckCalls).toBe(2);
    expect(announcer.debug().ducked).toBe(false);
    expect(announcer.debug().state).toBe('idle');
  });

  it('cancel: stoppar pågående, tömmer kön, släpper duck men behåller matchtracking (paus)', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    playThrough(h);
    expect(h.duck).toEqual([true, false]); // match-start slut → duck släppt
    h.announcer.onHud(hud(0, [0])); // baslinje: inte ledare
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill(); // streak 2
    expect(h.announcer.request('victory')).toBe(true); // pågående (100)
    expect(h.announcer.request('low-ammo')).toBe(true); // köad
    expect(h.duck).toEqual([true, false, true]);

    h.announcer.cancel();
    let d = h.announcer.debug();
    expect(d.current).toBeNull();
    expect(d.speaking).toBe(false);
    expect(d.pending).toEqual([]);
    expect(d.ducked).toBe(false);
    expect(d.phase).toBe('active');
    expect(d.streak).toBe(2);
    expect(d.leader).toBe(false);
    expect(h.duck).toEqual([true, false, true, false]);
    expect(h.voiceSources().at(-1)!.stops.length).toBeGreaterThan(0);
    const sourcesBefore = h.ctx.sources.length;
    h.clock.advance(10000);
    expect(h.ctx.sources).toHaveLength(sourcesBefore);
    expect(h.announcer.debug().played).toEqual(['match-start', 'victory']);

    // Matchtracking lever: nästa kill blir streak 3 → killstreak-3; HUD-övergång ger lead-taken.
    h.announcer.onPlayerKill();
    expect(h.announcer.debug().current).toBe('killstreak-3');
    playThrough(h);
    h.announcer.onHud(hud(1, [0]));
    expect(h.announcer.debug().current).toBe('lead-taken');
    expect(h.announcer.debug().played).toEqual(['match-start', 'victory', 'killstreak-3', 'lead-taken']);
  });

  it('reset: rensar matchstate, kö, pågående röst och duck och spelar ingen ny replik', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120); // match-start spelar
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill();
    expect(h.announcer.request('low-ammo')).toBe(true);
    h.announcer.onHud(hud(0, [], 60)); // final-60 köas
    expect(h.announcer.debug().pending).toEqual(['final-60', 'low-ammo']);
    expect(h.duck).toEqual([true]);

    h.announcer.reset();
    const d = h.announcer.debug();
    expect(d.current).toBeNull();
    expect(d.speaking).toBe(false);
    expect(d.pending).toEqual([]);
    expect(d.played).toEqual([]);
    expect(d.lastLine).toBeNull();
    expect(d.ducked).toBe(false);
    expect(d.phase).toBe('idle');
    expect(d.streak).toBe(0);
    expect(d.leader).toBeNull();
    expect(d.finalSixty).toBe('inactive');
    expect(h.duck).toEqual([true, false]);
    const sourcesBefore = h.ctx.sources.length;
    h.clock.advance(10000);
    expect(h.ctx.sources).toHaveLength(sourcesBefore);
    expect(h.announcer.debug().played).toEqual([]);

    // Triggers ignoreras i idle.
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill();
    h.announcer.onHud(hud(9, [], 60));
    h.announcer.onWeaponEmpty();
    expect(h.announcer.debug().current).toBeNull();
    expect(h.announcer.debug().streak).toBe(0);
    // Ny match fungerar igen.
    expect(h.announcer.matchStarted(120)).toBe(true);
    expect(h.announcer.debug().current).toBe('match-start');
    expect(h.announcer.debug().played).toEqual(['match-start']);
  });

  it('dispose: släpper duck, rensar timers/kanal och gör alla metoder ofarliga; idempotent', async () => {
    const h = await createHarness();
    h.announcer.matchStarted(120);
    expect(h.announcer.request('low-ammo')).toBe(true);
    expect(h.duck).toEqual([true]);
    const channel = h.ctx.gains[0]!;
    h.announcer.dispose();
    expect(h.duck).toEqual([true, false]);
    expect(channel.disconnected).toBe(true);
    expect(h.announcer.debug().ducked).toBe(false);
    expect(h.announcer.debug().prepared).toBe(false);
    const sourcesBefore = h.ctx.sources.length;
    h.clock.advance(10000);
    expect(h.ctx.sources).toHaveLength(sourcesBefore);
    expect(h.announcer.request('victory')).toBe(false);
    expect(h.announcer.matchStarted(120)).toBe(false);
    h.announcer.onHud(hud(9, [], 60));
    h.announcer.onPlayerKill();
    h.announcer.onPlayerDied();
    h.announcer.onWeaponFired(6, 30);
    h.announcer.onWeaponEmpty();
    h.announcer.onHud(null as unknown as AnnouncerHudState);
    h.announcer.matchEnded(true);
    expect(h.announcer.debug().current).toBeNull();

    expect(() => h.announcer.dispose()).not.toThrow(); // idempotent
    h.announcer.setVolume(0.5); // ignoreras efter dispose
    expect(h.announcer.volume).toBe(0.8);
    const gainsBefore = h.ctx.gains.length; // kanal + match-startens line-gain
    h.announcer.prepare(h.bus);
    await settle();
    expect(h.ctx.gains).toHaveLength(gainsBefore); // ingen ny kanal efter dispose
    expect(h.server.requests.filter((request) => request === ANNOUNCER_MANIFEST)).toHaveLength(1);
    expect(h.announcer.debug().current).toBeNull();
    expect(h.duck).toEqual([true, false]);
  });

  it('silent fallback: inget ljud, ingen duck, inget onHold; line konsumeras och cooldown bokförs', async () => {
    const h = await createHarness({ manifestStatus: 'missing', fallback: 'silent' });
    expect(h.announcer.debug().fallback).toBe('silent');
    expect(h.announcer.request('low-ammo')).toBe(true);
    let d = h.announcer.debug();
    expect(d.current).toBeNull();
    expect(d.speaking).toBe(false);
    expect(d.played).toEqual([]);
    expect(d.lastLine).toBeNull();
    expect(d.silent).toEqual(['low-ammo']);
    expect(d.ducked).toBe(false);
    expect(h.duck).toEqual([]);
    expect(h.holds).toEqual([]);
    expect(h.ctx.sources).toHaveLength(0);
    expect(h.ctx.oscillators).toHaveLength(0);
    expect(h.ctx.gains).toHaveLength(1); // bara kanalen
    expect(h.announcer.request('low-ammo')).toBe(false); // cooldown 30 s bokförd
    h.clock.advance(30000);
    expect(h.announcer.request('low-ammo')).toBe(true);
    expect(h.announcer.debug().silent).toEqual(['low-ammo', 'low-ammo']);

    // Matchslut håller grafen men spelar inget och duckar inte.
    h.announcer.matchEnded(true);
    d = h.announcer.debug();
    expect(h.holds).toEqual([ANNOUNCER_END_HOLD_MS]);
    expect(h.duck).toEqual([]);
    expect(d.silent).toEqual(['low-ammo', 'low-ammo', 'victory']);
    expect(d.played).toEqual([]);
    expect(d.current).toBeNull();
    expect(d.pending).toEqual([]);
    expect(d.phase).toBe('ended');
  });

  it('silent fallback blandat: fil spelar, ej listade repliker konsumeras tyst mellan rösterna', async () => {
    const h = await createHarness({ fallback: 'silent', manifest: manifestWith('match-start.mp3') });
    h.announcer.matchStarted(120);
    expect(h.announcer.debug().current).toBe('match-start');
    expect(h.announcer.request('killstreak-3')).toBe(true);
    expect(h.announcer.request('low-ammo')).toBe(true);
    expect(h.announcer.debug().pending).toEqual(['killstreak-3', 'low-ammo']);
    expect(h.duck).toEqual([true]);

    endVoice(h); // match-start slut, kö finns → gap, duck hålls
    expect(h.announcer.debug().state).toBe('gap');
    expect(h.duck).toEqual([true]);
    nextAfterGap(h); // båda är tysta → konsumeras direkt, kön tom → release duck
    const d = h.announcer.debug();
    expect(d.current).toBeNull();
    expect(d.state).toBe('idle');
    expect(d.ducked).toBe(false);
    expect(d.played).toEqual(['match-start']);
    expect(d.silent).toEqual(['killstreak-3', 'low-ammo']);
    expect(d.lastLine).toBe('match-start');
    expect(h.duck).toEqual([true, false]);
    expect(h.voiceSources()).toHaveLength(1); // endast filkällan
    expect(h.ctx.sources).toHaveLength(3); // röst + start-/slut-squelch
    expect(h.ctx.oscillators).toHaveLength(0);
    expect(h.holds).toEqual([VOICE_MS + ANNOUNCER_HOLD_MARGIN_MS]); // inget onHold för tysta
  });

  it('debug: fullständig ögonblicksbild, available i line-ordning och kopior varje anrop', async () => {
    const h = await createHarness({
      manifest: manifestWith('low-ammo.mp3', 'match-start.wav', 'victory.mp3'),
      files: { 'match-start.wav': 1000 },
    });
    const d = h.announcer.debug();
    expect(d.volume).toBe(0.8);
    expect(d.speaking).toBe(false);
    expect(d.current).toBeNull();
    expect(d.pending).toEqual([]);
    expect(d.lastLine).toBeNull();
    expect(d.available).toEqual(['match-start', 'low-ammo', 'victory']);
    expect(d.fallback).toBe('radio');
    expect(d.played).toEqual([]);
    expect(d.prepared).toBe(true);
    expect(d.ducked).toBe(false);
    expect(d.fading).toBe(false);
    expect(d.phase).toBe('idle');
    expect(d.state).toBe('idle');
    expect(d.manifest).toBe('ready');
    expect(d.lines['match-start']).toBe('ready');
    expect(d.lines['low-ammo']).toBe('ready');
    expect(d.lines['victory']).toBe('ready');
    expect(d.lines['defeat']).toBe('unlisted');
    expect(d.silent).toEqual([]);
    expect(d.streak).toBe(0);
    expect(d.leader).toBeNull();
    expect(d.finalSixty).toBe('inactive');

    h.announcer.matchStarted(120);
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill();
    expect(h.announcer.request('low-ammo')).toBe(true);
    const snap = h.announcer.debug();
    expect(snap.current).toBe('match-start');
    expect(snap.pending).toEqual(['low-ammo']);
    expect(snap.speaking).toBe(true);
    expect(snap.ducked).toBe(true);
    expect(snap.lastLine).toBe('match-start');
    expect(snap.played).toEqual(['match-start']);
    expect(snap.streak).toBe(2);
    // Ögonblicksbilden är en kopia: att mutera den påverkar inte nästa debug().
    (snap.pending as AnnouncerLineId[]).push('victory');
    (snap.played as AnnouncerLineId[]).push('defeat');
    const next = h.announcer.debug();
    expect(next.pending).toEqual(['low-ammo']);
    expect(next.played).toEqual(['match-start']);
  });

  it('dålig indata: okända id:n, trasiga HUD/vapenvärden, ogiltig duration och garbage-options kastar aldrig', async () => {
    expect(new Announcer(null as unknown as AnnouncerOptions).volume).toBe(ANNOUNCER_DEFAULT_VOLUME);
    const fallbackProbe = new Announcer({ volume: Number.NaN, fallback: 'nonsense' as AnnouncerOptions['fallback'] });
    expect(fallbackProbe.volume).toBe(ANNOUNCER_DEFAULT_VOLUME);
    expect(fallbackProbe.debug().fallback).toBe('radio');

    const h = await createHarness({ prepare: false });
    h.announcer.prepare(null);
    h.announcer.prepare({} as unknown as VoiceBus);
    h.announcer.prepare({ ctx: {} } as unknown as VoiceBus);
    expect(h.server.requests).toEqual([]);
    h.announcer.prepare(h.bus);
    await settle();
    expect(h.server.requests.filter((request) => request === ANNOUNCER_MANIFEST)).toHaveLength(1);

    expect(h.announcer.request('finns-inte' as AnnouncerLineId)).toBe(false);
    expect(h.announcer.request(null as unknown as AnnouncerLineId)).toBe(false);
    expect(h.announcer.request(42 as unknown as AnnouncerLineId)).toBe(false);
    expect(h.announcer.debug().pending).toEqual([]);

    expect(h.announcer.matchStarted('120' as unknown as number)).toBe(true); // ogiltig → 0
    expect(h.announcer.debug().phase).toBe('active');
    expect(h.announcer.debug().current).toBe('match-start');
    expect(h.announcer.debug().finalSixty).toBe('inactive');

    // Trasiga HUD-värden: ignoreras tyst, ingen final-60/lead-trigger.
    h.announcer.onHud(null as unknown as AnnouncerHudState);
    h.announcer.onHud({} as AnnouncerHudState);
    h.announcer.onHud({ timeRemaining: Number.NaN, durationSeconds: 120, playerKills: -5, standings: 'x' as unknown as [] });
    h.announcer.onHud({ timeRemaining: 59, durationSeconds: 120, playerKills: Number.NaN, standings: [null, 7, { isPlayer: false, kills: Number.POSITIVE_INFINITY }] as unknown as [] });
    expect(h.announcer.debug().leader).toBeNull();
    expect(h.announcer.debug().finalSixty).toBe('inactive');

    // Trasiga vapen-/killsvärden: ignoreras tyst.
    for (const [ammo, mag] of [[Number.NaN, 30], [6, Number.NaN], [6, 0], [-1, 30]] as const) h.announcer.onWeaponFired(ammo, mag);
    expect(h.announcer.debug().pending).toEqual([]);
    h.announcer.onPlayerDied();
    h.announcer.onPlayerKill(); // streak 1, inget trigger

    // matchEnded med icke-boolean → defeat; kön under 100 rensas; inga triggers efter ended.
    expect(() => h.announcer.matchEnded('ja' as unknown as boolean)).not.toThrow();
    expect(h.announcer.debug().phase).toBe('ended');
    expect(h.announcer.debug().pending).toEqual(['defeat']);
    h.announcer.onHud(hud(9, [], 30));
    h.announcer.onPlayerKill();
    h.announcer.onPlayerKill();
    h.announcer.onWeaponEmpty();
    expect(h.announcer.debug().pending).toEqual(['defeat']);
    expect(h.announcer.debug().streak).toBe(1);
    expect(() => h.announcer.debug()).not.toThrow();
    expect(() => h.announcer.cancel()).not.toThrow();
    expect(() => h.announcer.reset()).not.toThrow();
    expect(h.announcer.debug().phase).toBe('idle');
    expect(h.announcer.debug().pending).toEqual([]);
  });
});
