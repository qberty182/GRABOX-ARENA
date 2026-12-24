import { assetUrl } from '../core/asset-url';
import { assetStatus } from '../core/asset-status';
import { clamp, type VoiceBus } from './bus';
import { sampleWindow } from './sample-window';

/**
 * GRÅBOX — inspelade prover: CC0-ljud och ElevenLabs-genererade vapen-/röstfiler
 * (se `public/CREDITS.md`).
 *
 * Filerna hämtas asynkront (ingen AudioContext förrän Spela), dekodas med
 * riggens kontext och spelas via `bus` in i samma master/limiter som övriga röster.
 * `play()` returnerar false om gruppen saknas; `startAt`/`playFor`/`fadeIn`/`fadeOut`
 * är frivilliga (närfältsrösten styr hel-/fönster; övriga anrop spelar hela filen).
 */

/**
 * ── SÅ BYTER DU VAPENLJUD (VK-72 Karbin, M9 Vessla, RX-7 Marksman) ──────────
 * Allt som styr vilka filer spelarens närfältsröst och botarnas avståndsröst
 * använder bor i `SHOT_SOURCES`.
 *   1. Lägg filen i `public/audio/weapons/` (dokumentera nya filer i CREDITS.md).
 *   2. Ändra `files` (relativt `public/`). En sökväg = fast ljud varje skott;
 *      flera sökvägar = en väljs slumpmässigt per skott. Varje vapen är nu låst
 *      till en fast tagning (VK-72/RX-7 `-01`, M9 `-02`) så tonhöjden/gainet
 *      varierar mjukt men själva inspelningen är alltid densamma. `.wav`,
 *      `.mp3` och `.ogg` avkodas av `decodeAudioData` och räknas alla av
 *      filinventeringen i tests/assets.test.ts.
 *   3. Sätt `character`: 'close-mic'/'dry' → spelar från attacken till filens slut
 *      med mjuka fades (≤ 2 ms in, ≤ 60 ms ut); attack, kropp och svans klipps
 *      aldrig bort. Inbakad tystnad före attacken hoppas över med `leadIn` (s);
 *      en ren direktinspelning behöver inget `leadIn`. 'roomy' → gamla
 *      fönstertrimningen (startAt/playFor i near-field-profile.ts).
 *   4. `peak` (valfritt 0..1) = filens uppmätta topp för peakbudgeten (utelämnad
 *      = 0.94). Nivå, trim, EQ, lager och fades ligger kvar per vapen.
 * ────────────────────────────────────────────────────────────────────────────
 */
export type ShotCharacter = 'dry' | 'close-mic' | 'roomy';
export type ShotKey = 'shot:carbine' | 'shot:smg' | 'shot:marksman';

export interface ShotSource {
  /** Tagningar relativt `public/`; en fil = fast ljud varje skott, flera = slumpval. */
  readonly files: readonly string[];
  /** Hur källan spelas i närfält (se rutan ovan). */
  readonly character: ShotCharacter;
  /** Valfri inbakad tyst fördröjning före attacken (s); 0/utelämnad = från början.
   * Endast dry/close-mic: startoffset blir `leadIn`, sedan spelas attack→slut. */
  readonly leadIn?: number;
  /** Topp-tak (0..1) för peakbudgeten; utelämnad → 0.94. Nya SFX-tagningar
   * håller sig ≤ taket (0,909–0,940 mätt), gamla prov är peak-normaliserade. */
  readonly peak?: number;
}

export const SHOT_SOURCES: Readonly<Record<ShotKey, ShotSource>> = {
  // En fast tagning per vapen: VK-72 och RX-7 stannar på `-01`; M9 blev
  // `smg-dry-02.wav` (mest lågkropp/punch av SMG-tagningarna, se HANDOFF.md).
  // Övriga `-02`/`-03` ligger kvar på disk som parkerade reserver
  // (dokumenterade i CREDITS.md) men laddas inte förrän de läggs till i `files`.
  //
  // Tagningarna är torra ElevenLabs-tagningar (`tools/fetch-elevenlabs.mjs`,
  // eleven_text_to_sound_v3, wav_44100). Toolen trimmar bort tystnad, RMS-matchar
  // till -16/-14/-15 dBFS (samma som de gamla proven) med mjuk peak-limiter och
  // låter varje fil börja vid attacken → `character: 'dry'`, `leadIn: 0`.
  // De gamla CC0-reserverna är borttagna och inga syntetiska skottlager blandas
  // in (se docs/credits-audio.md). Ljudvariationen sker i `variation.ts`
  // (mjuk detune/gain), inte genom att byta tagning.
  'shot:carbine': {
    files: ['audio/weapons/carbine-dry-01.wav'],
    character: 'dry', leadIn: 0, peak: 0.92,
  },
  'shot:smg': {
    files: ['audio/weapons/smg-dry-02.wav'],
    character: 'dry', leadIn: 0, peak: 0.92,
  },
  'shot:marksman': {
    files: ['audio/weapons/marksman-dry-01.wav'],
    character: 'dry', leadIn: 0, peak: 0.94,
  },
};

/** 'carbine' | 'shot:carbine' | okänt → giltig skottnyckel (okänt → carbine). */
export function shotKey(weaponId: string): ShotKey {
  const id = weaponId.startsWith('shot:') ? weaponId.slice(5) : weaponId;
  return id === 'smg' || id === 'marksman' ? `shot:${id}` : 'shot:carbine';
}

/** Shot-konfigurationen för ett vapen-id eller en provnyckel. */
export function shotSource(weaponId: string): ShotSource {
  return SHOT_SOURCES[shotKey(weaponId)];
}

/** Character för en provnyckel; undefined för grupper som inte är skott. */
export function sampleCharacter(key: string): ShotCharacter | undefined {
  return (SHOT_SOURCES as Readonly<Record<string, ShotSource | undefined>>)[key]?.character;
}

export interface SamplePlayOptions {
  /** Extra nivåfaktor ovanpå gruppens grundnivå (1 = normal). */
  gain?: number;
  /** Tonhöjdsfaktor (1 = original). */
  rate?: number;
  /** ± slumpmässig spridning på sluthastigheten; 0 = av. Default 0.025 (legacy);
   * combat skickar 0 eftersom gatens detune redan ligger i `rate`. */
  rateJitter?: number;
  /** Om satt: sträck/komprimera provet så att det ryms inom `fitTo` sekunder. */
  fitTo?: number;
  /** Källoffset i sekunder (0 = filens början). */
  startAt?: number;
  /** Källa i sekunder från `startAt`; utelämnad → till filens slut (hela filen). */
  playFor?: number;
  /** Utgångsklockans fade-in/fade-out i sekunder (0 = ingen); roomy-fönster och
   * mjuka anti-klick-fades för hela close-mic-filer. */
  fadeIn?: number;
  fadeOut?: number;
  /** 0..1 distansdämpning: sänker diskanten för fientliga skott på håll. */
  muffle?: number;
  /** Reverbsändning relativt torrsignalen. */
  wet?: number;
  /**
   * Enkel stereoposition -1..1 (vänster..höger) för icke-positionella röster.
   * Utelämnad/0 = centrerat utan panner; botarnas skott skickar en fast pan per
   * bot. Spelarens närfältsröst är alltid centrerad.
   */
  pan?: number;
}

/** Filnamn relativt `public/`. Flera filer i en grupp väljs slumpmässigt. */
export const SAMPLE_FILES: Readonly<Record<string, readonly string[]>> = {
  'shot:carbine': SHOT_SOURCES['shot:carbine'].files,
  'shot:smg': SHOT_SOURCES['shot:smg'].files,
  'shot:marksman': SHOT_SOURCES['shot:marksman'].files,
  'reload:carbine': ['audio/reload/carbine-reload.wav'],
  'reload:smg': ['audio/reload/smg-reload.wav'],
  'reload:marksman': ['audio/reload/marksman-reload.ogg'],
  'reload-end': ['audio/reload/reload-end.wav'],
  empty: ['audio/weapons/empty-click.wav'],
  hit: ['audio/feedback/hitmarker.ogg'],
  kill: ['audio/feedback/kill-confirm.ogg'],
  'step:concrete': ['audio/footsteps/concrete-01.ogg', 'audio/footsteps/concrete-02.ogg', 'audio/footsteps/concrete-03.ogg', 'audio/footsteps/concrete-04.ogg', 'audio/footsteps/concrete-05.ogg'],
  'step:dark': ['audio/footsteps/wood-01.ogg', 'audio/footsteps/wood-02.ogg', 'audio/footsteps/wood-03.ogg', 'audio/footsteps/wood-04.ogg', 'audio/footsteps/wood-05.ogg'],
  'step:metal': ['audio/footsteps/metal-01.wav', 'audio/footsteps/metal-02.wav', 'audio/footsteps/metal-03.wav', 'audio/footsteps/metal-04.wav', 'audio/footsteps/metal-05.wav'],
  'step:grate': ['audio/footsteps/metal-01.wav', 'audio/footsteps/metal-02.wav', 'audio/footsteps/metal-03.wav', 'audio/footsteps/metal-04.wav', 'audio/footsteps/metal-05.wav'],
  // Fjärran fiskmåsar över hamnen (Rango Mango, CC0); sällan och lågt ovanpå vind-/havsbädden.
  'ambient:gull': [
    'audio/ambient/gull-01.wav', 'audio/ambient/gull-02.wav', 'audio/ambient/gull-03.wav', 'audio/ambient/gull-04.wav',
  ],
};

/** Kalibrerad grundnivå per grupp. De nya skottagningarna är RMS-matchade till
 * samma nivå som de gamla proven (topp ≤ 0,92/0,94); övriga prov är peak-
 * normaliserade till ~0,9. */
export const SAMPLE_LEVELS: Readonly<Record<string, number>> = {
  'shot:carbine': 0.78,
  'shot:smg': 0.7,
  'shot:marksman': 0.86,
  'reload:carbine': 0.62,
  'reload:smg': 0.62,
  'reload:marksman': 0.7,
  'reload-end': 0.68,
  empty: 0.82,
  // ×2,78 (+8,87 dB): hit-sampeln ska tränga igenom den torra attacken. Fallbacken
  // i `CombatAudio.hit` skalas med samma faktor (2,78); ljudet i sig är oförändrat.
  hit: 2,
  kill: 0.82,
  'step:concrete': 0.58,
  'step:dark': 0.56,
  'step:metal': 0.52,
  'step:grate': 0.5,
  'ambient:gull': 0.34,
};

const DEFAULT_SHOT_PEAK = 0.94;

/** Topp-tak i skottproven (SHOT_SOURCES.peak; för gainbudget och tester). */
export const SAMPLE_PEAKS: Readonly<Record<string, number>> = {
  'shot:carbine': SHOT_SOURCES['shot:carbine'].peak ?? DEFAULT_SHOT_PEAK,
  'shot:smg': SHOT_SOURCES['shot:smg'].peak ?? DEFAULT_SHOT_PEAK,
  'shot:marksman': SHOT_SOURCES['shot:marksman'].peak ?? DEFAULT_SHOT_PEAK,
};
const ALL_FILES: readonly string[] = [...new Set(Object.values(SAMPLE_FILES).flat())];

/** Legacy random rate spread for ordinary callers (footsteps, gulls, reloads). */
export const DEFAULT_RATE_JITTER = 0.025;

/** Final playback rate: explicit `rate`, optional `fitTo` stretch and a ±
 * `rateJitter` spread around `roll` (0..1). Combat passes `rateJitter: 0`. */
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
      if (response.ok) return await response.arrayBuffer();
    } catch { /* fall through to the failure path */ }
    this.failedFiles.push(file);
    return null;
  }

  /** Börja dekoda när riggen har en levande AudioContext (efter CTA-klicket).
   * Idempotent; misslyckat försök (t.ex. stängd kontext) försöker igen nästa gång. */
  prepare(ctx: AudioContext): void {
    if (this.disposed || this.decoding || this.buffers.size > 0) return;
    this.decoding = true;
    void this.decodeAll(ctx).finally(() => { this.decoding = false; });
  }

  private async decodeAll(ctx: AudioContext): Promise<void> {
    let decodedNow = 0;
    let failedNow = 0;
    const decodedFiles = new Map<string, AudioBuffer>();
    for (const [key, files] of Object.entries(SAMPLE_FILES)) {
      const list: AudioBuffer[] = [];
      for (const file of files) {
        const cached = decodedFiles.get(file);
        if (cached) { list.push(cached); continue; }
        const raw = await this.raw.get(file);
        if (!raw) { failedNow += 1; continue; }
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
    for (const key of Object.keys(SAMPLE_FILES)) assetStatus.set(`audio:${key}`, this.buffers.has(key) ? 'ready' : 'failed');
  }

  has(key: string): boolean {
    return (this.buffers.get(key)?.length ?? 0) > 0;
  }

  /** Spela ett prov ur gruppen; false om gruppen saknas (→ tystnad för skott). */
  play(bus: VoiceBus, key: string, options: SamplePlayOptions = {}): boolean {
    if (this.disposed) return false;
    const list = this.buffers.get(key);
    if (!list || list.length === 0) return false;
    const ctx = bus.ctx;
    try {
      // Flera tagningar: välj en slumpmässigt. Skottgrupperna har en fil, så
      // index blir alltid 0. Utelämnad/NaN playFor = hela filen.
      const buffer = list[Math.min(list.length - 1, Math.floor(Math.random() * list.length))];
      if (!buffer) return false;
      const clip = sampleWindow(buffer.duration, options);
      if (!(clip.duration > 0)) return false;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const rate = sampleRate(buffer.duration, options, Math.random());
      source.playbackRate.value = rate;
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
      const level = clamp((options.gain ?? 1) * (SAMPLE_LEVELS[key] ?? 0.7), 0, 3);
      const gain = ctx.createGain();
      const startAt = ctx.currentTime + 0.002;
      const outDuration = clip.duration / Math.max(0.65, rate);
      if (clip.fadeIn > 0 || clip.fadeOut > 0) {
        // Real envelope: soft fade-in against a click (full files too), then a
        // linear fade-out to zero so a cut/full tail never snaps shut.
        const fadeIn = Math.min(clip.fadeIn, outDuration);
        const fadeOut = Math.min(clip.fadeOut, outDuration);
        gain.gain.setValueAtTime(fadeIn > 0 ? 0 : level, startAt);
        if (fadeIn > 0) gain.gain.linearRampToValueAtTime(level, startAt + fadeIn);
        if (fadeOut > 0) {
          const fadeStart = Math.max(startAt + fadeIn, startAt + outDuration - fadeOut);
          gain.gain.setValueAtTime(level, fadeStart);
          gain.gain.linearRampToValueAtTime(0, startAt + outDuration);
        }
      } else {
        gain.gain.value = level;
      }
      tail.connect(gain);
      // Bots get a simple stereo spread via a StereoPanner; the player's
      // near-field voice passes no pan, so its signal still reaches master
      // directly and stays centered/dry.
      const pan = Number.isFinite(options.pan) ? clamp(options.pan ?? 0, -1, 1) : 0;
      let out: AudioNode = gain;
      if (Math.abs(pan) > 0.001 && typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        gain.connect(panner);
        out = panner;
      }
      out.connect(bus.master);
      const wet = clamp(options.wet ?? 0.35, 0, 3);
      if (wet > 0.001) {
        const send = ctx.createGain();
        send.gain.value = wet;
        out.connect(send);
        send.connect(bus.reverb);
      }
      source.start(startAt, clip.offset, clip.duration);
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
