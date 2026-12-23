import { assetUrl } from '../core/asset-url';
import { assetStatus } from '../core/asset-status';
import { clamp, type VoiceBus } from './bus';

/**
 * GRÅBOX — inspelade CC0-prover (se `public/CREDITS.md`).
 *
 * Filerna hämtas asynkront som ArrayBuffer direkt när sidan laddas (ingen
 * AudioContext skapas förrän spelaren klickar på Spela). Efter unlock dekodas
 * de med riggens AudioContext och spelas sedan via `bus` in i samma master-,
 * limiter- och reverbkedja som de syntetiska reservrösterna. `play()` returnerar
 * false om en provgrupp inte är laddad, så anroparen kan falla tillbaka på
 * motsvarande WebAudio-syntes utan avbrott.
 */

export interface SamplePlayOptions {
  /** Extra nivåfaktor ovanpå gruppens kalibrerade grundnivå (1 = normal). */
  gain?: number;
  /** Tonhöjdsfaktor (1 = original). */
  rate?: number;
  /**
   * Relative random spread (±) on the final playback rate; 0 disables it.
   * Defaults to `DEFAULT_RATE_JITTER` (0.025) for the legacy feel. Combat
   * channels pass 0 because they already carry a controlled detune in `rate`.
   */
  rateJitter?: number;
  /** Om satt: sträck/komprimera provet så att det ryms inom `fitTo` sekunder. */
  fitTo?: number;
  /** 0..1 distansdämpning: sänker diskanten för fientliga skott på håll. */
  muffle?: number;
  /** Reverbsändning relativt torrsignalen. */
  wet?: number;
}

/** Filnamn relativt `public/`. Flera filer i en grupp väljs slumpmässigt. */
export const SAMPLE_FILES: Readonly<Record<string, readonly string[]>> = {
  'shot:carbine': ['audio/weapons/carbine-shot.wav'],
  'shot:smg': ['audio/weapons/smg-shot.wav'],
  'shot:marksman': ['audio/weapons/marksman-shot.wav'],
  'reload:carbine': ['audio/reload/carbine-reload.wav'],
  'reload:smg': ['audio/reload/smg-reload.wav'],
  'reload:marksman': ['audio/reload/marksman-reload.ogg'],
  'reload-end': ['audio/reload/reload-end.wav'],
  empty: ['audio/weapons/empty-click.wav'],
  hit: ['audio/feedback/hitmarker.ogg'],
  kill: ['audio/feedback/kill-confirm.ogg'],
  'step:concrete': [
    'audio/footsteps/concrete-01.ogg',
    'audio/footsteps/concrete-02.ogg',
    'audio/footsteps/concrete-03.ogg',
    'audio/footsteps/concrete-04.ogg',
    'audio/footsteps/concrete-05.ogg',
  ],
  'step:dark': [
    'audio/footsteps/wood-01.ogg',
    'audio/footsteps/wood-02.ogg',
    'audio/footsteps/wood-03.ogg',
    'audio/footsteps/wood-04.ogg',
    'audio/footsteps/wood-05.ogg',
  ],
  'step:metal': [
    'audio/footsteps/metal-01.wav',
    'audio/footsteps/metal-02.wav',
    'audio/footsteps/metal-03.wav',
    'audio/footsteps/metal-04.wav',
    'audio/footsteps/metal-05.wav',
  ],
  'step:grate': [
    'audio/footsteps/metal-01.wav',
    'audio/footsteps/metal-02.wav',
    'audio/footsteps/metal-03.wav',
    'audio/footsteps/metal-04.wav',
    'audio/footsteps/metal-05.wav',
  ],
  // Fjärran fiskmåsar över hamnen (Rango Mango, CC0). Spelas sällan och lågt
  // ovanpå vind-/havsbädden; gruppen laddas och dekodas som alla andra prov.
  'ambient:gull': [
    'audio/ambient/gull-01.wav',
    'audio/ambient/gull-02.wav',
    'audio/ambient/gull-03.wav',
    'audio/ambient/gull-04.wav',
  ],
};

/** Kalibrerad grundnivå per grupp (proven är peak-normaliserade till ~0,9). */
const LEVELS: Readonly<Record<string, number>> = {
  'shot:carbine': 0.78,
  'shot:smg': 0.7,
  'shot:marksman': 0.86,
  'reload:carbine': 0.62,
  'reload:smg': 0.62,
  'reload:marksman': 0.7,
  'reload-end': 0.68,
  empty: 0.82,
  hit: 0.72,
  kill: 0.82,
  'step:concrete': 0.58,
  'step:dark': 0.56,
  'step:metal': 0.52,
  'step:grate': 0.5,
  'ambient:gull': 0.34,
};

const ALL_FILES: readonly string[] = [...new Set(Object.values(SAMPLE_FILES).flat())];

/** Legacy random rate spread for ordinary callers (footsteps, gulls, reloads). */
export const DEFAULT_RATE_JITTER = 0.025;

/**
 * Final playback-rate factor for one sample: an explicit `rate`, an optional
 * `fitTo` stretch, and a random spread of ±`rateJitter` around it. `roll` is
 * one 0..1 RNG sample (non-finite → 0.5, i.e. no shift). Combat channels pass
 * `rateJitter: 0` so the gate's rate is applied exactly once.
 */
export function sampleRate(bufferDuration: number, options: SamplePlayOptions, roll: number): number {
  let rate = Number.isFinite(options.rate) ? (options.rate ?? 1) : 1;
  if (options.fitTo !== undefined && options.fitTo > 0.1 && bufferDuration > 0.05) {
    rate = bufferDuration / options.fitTo;
  }
  if (!Number.isFinite(rate)) rate = 1;
  const spread = Number.isFinite(options.rateJitter) ? clamp(options.rateJitter ?? 0, 0, 0.2) : DEFAULT_RATE_JITTER;
  const pick = Number.isFinite(roll) ? clamp(roll, 0, 1) : 0.5;
  const vary = spread > 0 ? 1 + (pick * 2 - 1) * spread : 1;
  const value = clamp(rate * vary, 0.65, 1.5);
  return Number.isFinite(value) ? value : 1;
}

export class SampleBank {
  private readonly raw = new Map<string, Promise<ArrayBuffer | null>>();
  private readonly buffers = new Map<string, AudioBuffer[]>();
  private readonly failedFiles: string[] = [];
  private decoding = false;
  private decoded = 0;
  private disposed = false;

  constructor() {
    for (const file of ALL_FILES) this.raw.set(file, this.fetchRaw(file));
    for (const key of Object.keys(SAMPLE_FILES)) assetStatus.set(`audio:${key}`, 'pending');
  }

  /** Antal dekodade filer / totalt antal filer (för diagnostik och QA). */
  get status(): { decoded: number; total: number; groups: number; failed: readonly string[] } {
    return { decoded: this.decoded, total: ALL_FILES.length, groups: this.buffers.size, failed: this.failedFiles };
  }

  private async fetchRaw(file: string): Promise<ArrayBuffer | null> {
    try {
      const response = await fetch(assetUrl(file), { credentials: 'same-origin' });
      if (!response.ok) {
        this.failedFiles.push(file);
        return null;
      }
      return await response.arrayBuffer();
    } catch {
      this.failedFiles.push(file);
      return null;
    }
  }

  /**
   * Börja dekoda när riggen har en levande AudioContext (först efter CTA-klicket).
   * Idempotent; om ett tidigare försök misslyckades (t.ex. stängd kontext) görs
   * ett nytt försök nästa gång metoden anropas.
   */
  prepare(ctx: AudioContext): void {
    if (this.disposed || this.decoding || this.buffers.size > 0) return;
    this.decoding = true;
    void this.decodeAll(ctx).finally(() => {
      this.decoding = false;
    });
  }

  private async decodeAll(ctx: AudioContext): Promise<void> {
    let decodedNow = 0;
    let failedNow = 0;
    const decodedFiles = new Map<string, AudioBuffer>();
    for (const [key, files] of Object.entries(SAMPLE_FILES)) {
      const list: AudioBuffer[] = [];
      for (const file of files) {
        const cached = decodedFiles.get(file);
        if (cached) {
          list.push(cached);
          continue;
        }
        const raw = await this.raw.get(file);
        if (!raw) {
          failedNow += 1;
          continue;
        }
        try {
          // decodeAudioData detachar argumentet: skicka en kopia så råbufferten kan återanvändas.
          const buffer = await ctx.decodeAudioData(raw.slice(0));
          decodedFiles.set(file, buffer);
          list.push(buffer);
          decodedNow += 1;
        } catch {
          failedNow += 1;
        }
      }
      if (list.length > 0 && !this.disposed) this.buffers.set(key, list);
    }
    if (!this.disposed) {
      this.decoded = decodedNow;
      if (failedNow > 0 && this.failedFiles.length === 0) this.failedFiles.push('decode-fel');
    }
    for (const key of Object.keys(SAMPLE_FILES)) {
      assetStatus.set(`audio:${key}`, this.buffers.has(key) ? 'ready' : 'failed');
    }
  }

  has(key: string): boolean {
    return (this.buffers.get(key)?.length ?? 0) > 0;
  }

  /** Spela ett prov ur gruppen; false om gruppen saknas (→ syntetisk fallback). */
  play(bus: VoiceBus, key: string, options: SamplePlayOptions = {}): boolean {
    if (this.disposed) return false;
    const list = this.buffers.get(key);
    if (!list || list.length === 0) return false;
    const ctx = bus.ctx;
    try {
      const buffer = list[Math.min(list.length - 1, Math.floor(Math.random() * list.length))];
      if (!buffer) return false;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = sampleRate(buffer.duration, options, Math.random());
      const muffle = clamp(options.muffle ?? 0, 0, 0.85);
      let tail: AudioNode = source;
      if (muffle > 0.01) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 14000 * Math.pow(1 - muffle, 2.4) + 420;
        filter.Q.value = 0.7;
        tail.connect(filter);
        tail = filter;
      }
      const level = clamp((options.gain ?? 1) * (LEVELS[key] ?? 0.7), 0, 3);
      const gain = ctx.createGain();
      gain.gain.value = level;
      tail.connect(gain);
      gain.connect(bus.master);
      const wet = clamp(options.wet ?? 0.35, 0, 3);
      if (wet > 0.001) {
        const send = ctx.createGain();
        send.gain.value = wet;
        gain.connect(send);
        send.connect(bus.reverb);
      }
      source.start(ctx.currentTime + 0.002);
      return true;
    } catch {
      return false;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.buffers.clear();
    this.raw.clear();
  }
}
