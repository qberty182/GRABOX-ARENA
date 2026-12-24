/**
 * GRÅBOX — militär komradio-effekt för announcer-rösten (Web Audio, inga filer).
 *
 * Kanalen är: channel (röstvolym) → högpass → lågpass → WaveShaper → kompressor
 * → bus.master. Högpasset tar bort brum och lågmid, lågpasset skär bort luft och
 * sibilans, den mjuka tanh-kurvan lägger till lite värme/edge och kompressorn
 * håller rösten jämn så den skär igenom skottlossningen. Inget distar hårt:
 * körningen är 1.45 och kurvan normaliseras till enhetsförstärkning vid ±1.
 *
 * Squelchen är en kort, determinstisk brusblip med inbakad envelope (ingen
 * GainNode, inga oscillatorer): en snabb öppningsklick i replikens början och
 * en lite längre stängnings-"kssht" precis innan repliken tar slut. Buffertarna
 * skapas en gång per AudioContext av röstavdelningen och spelas genom samma
 * radiofilter/kompressor, så de får samma komradio-karaktär som rösten.
 *
 * Allt är isolerat: saknas en nod eller kastar Web Audio returnerar vi null och
 * röstavdelningen kopplar kanalen torrt till mastern (rösten hörs ändå).
 */

/** Komradio-band: rösten ligger kvar i 450–3200 Hz. */
export const RADIO_HIGHPASS_HZ = 450;
export const RADIO_LOWPASS_HZ = 3200;
export const RADIO_FILTER_Q = 0.707;

/** Lätt saturation: tanh-kurva, normaliserad så ±1 in → ±1 ut. */
export const RADIO_SHAPER_DRIVE = 1.45;
export const RADIO_SHAPER_OVERSAMPLE: OverSampleType = '2x';

/** Subtil komprimering som håller rösten jämn utan att pumpa. */
export const RADIO_COMPRESSOR = {
  thresholdDb: -22,
  kneeDb: 18,
  ratio: 3,
  attackSeconds: 0.005,
  releaseSeconds: 0.16,
} as const;

/** Squelch-längder och nivåer (sekunder respektive linjär topp, före gain 0.9). */
export const RADIO_SQUELCH_START_S = 0.038;
export const RADIO_SQUELCH_END_S = 0.078;
/** Stängningsblipen startar så här långt innan filen tar slut (inte efter). */
export const RADIO_SQUELCH_END_LEAD_S = 0.085;
export const RADIO_SQUELCH_START_PEAK = 0.09;
export const RADIO_SQUELCH_END_PEAK = 0.07;

export interface RadioChain {
  /** Ingången är högpassfiltret; kanalens gain kopplas hit. */
  readonly input: AudioNode;
  /** Utgången är kompressorn; den kopplas till `bus.master`. */
  readonly output: AudioNode;
  /** Alla noder i kedjan, så röstavdelningen kan koppla loss dem. */
  readonly nodes: readonly AudioNode[];
  readonly highpass: BiquadFilterNode;
  readonly lowpass: BiquadFilterNode;
  readonly shaper: WaveShaperNode;
  readonly compressor: DynamicsCompressorNode;
}

/**
 * Symmetrisk tanh-kurva för WaveShaperNode. `drive` 1.45 ger en mjuk mättnad:
 * topparna trycks ihop en aning och övertonerna hålls långt under rösten.
 * Kurvan är ren och exporterad så testet kan verifiera mättnaden.
 */
export function radioShaperCurve(drive: number = RADIO_SHAPER_DRIVE, points = 2049): Float32Array<ArrayBuffer> {
  const count = Math.max(3, Math.min(16385, Math.floor(Number.isFinite(points) ? points : 2049)));
  const amount = Number.isFinite(drive) && drive > 0 ? Math.min(8, drive) : RADIO_SHAPER_DRIVE;
  const curve = new Float32Array(count);
  const norm = Math.tanh(amount);
  for (let i = 0; i < count; i += 1) {
    const x = (i / (count - 1)) * 2 - 1;
    curve[i] = Math.tanh(amount * x) / norm;
  }
  return curve;
}

function detachAll(nodes: readonly (AudioNode | null | undefined)[]): void {
  for (const node of nodes) {
    try {
      node?.disconnect();
    } catch {
      /* redan frånkopplad */
    }
  }
}

/**
 * Bygg radio-kedjan för en AudioContext. Returnerar null om Web Audio saknar
 * någon av noderna (eller om en konstruktion kastar) — då spelar rösten torrt.
 */
export function createRadioChain(ctx: AudioContext): RadioChain | null {
  if (!ctx) return null;
  if (
    typeof ctx.createBiquadFilter !== 'function'
    || typeof ctx.createWaveShaper !== 'function'
    || typeof ctx.createDynamicsCompressor !== 'function'
  ) return null;
  let highpass: BiquadFilterNode | null = null;
  let lowpass: BiquadFilterNode | null = null;
  let shaper: WaveShaperNode | null = null;
  let compressor: DynamicsCompressorNode | null = null;
  try {
    highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = RADIO_HIGHPASS_HZ;
    highpass.Q.value = RADIO_FILTER_Q;

    lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = RADIO_LOWPASS_HZ;
    lowpass.Q.value = RADIO_FILTER_Q;

    shaper = ctx.createWaveShaper();
    shaper.curve = radioShaperCurve();
    shaper.oversample = RADIO_SHAPER_OVERSAMPLE;

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = RADIO_COMPRESSOR.thresholdDb;
    compressor.knee.value = RADIO_COMPRESSOR.kneeDb;
    compressor.ratio.value = RADIO_COMPRESSOR.ratio;
    compressor.attack.value = RADIO_COMPRESSOR.attackSeconds;
    compressor.release.value = RADIO_COMPRESSOR.releaseSeconds;

    highpass.connect(lowpass);
    lowpass.connect(shaper);
    shaper.connect(compressor);
    return { input: highpass, output: compressor, nodes: [highpass, lowpass, shaper, compressor], highpass, lowpass, shaper, compressor };
  } catch {
    detachAll([highpass, lowpass, shaper, compressor]);
    return null;
  }
}

/** Liten deterministisk PRNG så squelchen låter lika varje gång (och i QA). */
function nextNoise(state: number): { state: number; value: number } {
  const next = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return { state: next, value: (next / 0x100000000) * 2 - 1 };
}

/**
 * Fyller en squelch-buffert: brus med snabb attack och exponentialsvans, sedan
 * normaliserad till `peak`. Slutet tonas till exakt noll så sista samplet inte
 * klickar. `start` är en kort öppningsklick, `end` en längre stängningsblip.
 */
export function fillSquelch(
  data: Float32Array,
  sampleRate: number,
  kind: 'start' | 'end',
): void {
  const rate = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 48000;
  const duration = data.length / rate;
  const start = kind === 'start';
  const attack = start ? 0.0008 : 0.0022;
  const tau = start ? 0.007 : 0.019;
  const peak = start ? RADIO_SQUELCH_START_PEAK : RADIO_SQUELCH_END_PEAK;
  const fadeStart = Math.max(attack, duration - Math.min(0.014, duration * 0.35));
  let state = start ? 0x9e3779b9 : 0x85ebca6b;
  let lowpassed = 0;
  let max = 0;
  for (let i = 0; i < data.length; i += 1) {
    const noise = nextNoise(state);
    state = noise.state;
    // Lätt en-poligt lågpass (~3,4 kHz vid 48 kHz) så bruset låter som radio-
    // squelch och inte som en ren hi-hat.
    lowpassed += 0.35 * (noise.value - lowpassed);
    const t = i / rate;
    let env = t < attack ? t / attack : Math.exp(-(t - attack) / tau);
    if (t > fadeStart) env *= Math.max(0, 1 - (t - fadeStart) / Math.max(1e-6, duration - fadeStart));
    const value = lowpassed * env;
    data[i] = value;
    if (Math.abs(value) > max) max = Math.abs(value);
  }
  const scale = max > 0 ? peak / max : 0;
  for (let i = 0; i < data.length; i += 1) data[i] = Math.max(-1, Math.min(1, data[i] * scale));
}

/**
 * Skapa en squelch-buffert för en AudioContext. Bufferten märks med
 * `__graboxSquelch` så tester och browser-QA kan skilja den från röstkällan.
 * Returnerar null om createBuffer saknas/kastar (då spelas ingen blip).
 */
export function radioSquelchBuffer(ctx: AudioContext, kind: 'start' | 'end'): AudioBuffer | null {
  if (!ctx || typeof ctx.createBuffer !== 'function') return null;
  try {
    const sampleRate = Number.isFinite(ctx.sampleRate) && ctx.sampleRate >= 8000 ? Math.min(96000, ctx.sampleRate) : 48000;
    const seconds = kind === 'start' ? RADIO_SQUELCH_START_S : RADIO_SQUELCH_END_S;
    const length = Math.max(1, Math.round(seconds * sampleRate));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const channel = buffer.getChannelData(0);
    fillSquelch(channel, sampleRate, kind);
    try {
      (buffer as AudioBuffer & { __graboxSquelch?: 'start' | 'end' }).__graboxSquelch = kind;
    } catch {
      /* metadata är bara diagnostik */
    }
    return buffer;
  } catch {
    return null;
  }
}
