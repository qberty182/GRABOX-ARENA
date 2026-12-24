import type { AnnouncerLineId } from './announcer-lines';

/**
 * GRÅBOX — publika typer och tidskonstanter för announcern.
 *
 * Allt här är re-exportat från `announcer.ts`, som är modulens publika ingång.
 * Inga DOM- eller WebAudio-beroenden: typerna delas av state-maskinen,
 * röstkanalen (`announcer-audio.ts`) och testerna.
 */

export interface AnnouncerHudState {
  readonly timeRemaining: number;
  readonly durationSeconds: number;
  readonly playerKills: number;
  readonly standings: readonly { readonly isPlayer: boolean; readonly kills: number }[];
}

export interface AnnouncerOptions {
  /** Initial volym 0..1, default 0.8. 0 = av (tyst, ingen duck, stoppar pågående). */
  volume?: number;
  /** Fallback när en replikfil saknas: diskret radiosquelch (standard) eller tyst. */
  fallback?: 'radio' | 'silent';
  /** Kallas när announcern ska ducka/avducka övriga ljud (ej silent fallback). */
  onDuck?: (ducked: boolean) => void;
  /** Kallas för att hålla ljudgrafen vid liv (repliklängd + marginal, samt 7000 vid matchslut). */
  onHold?: (ms: number) => void;
  // Testbara beroenden (valfria):
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  fetchImpl?: typeof fetch;
  resolveUrl?: (path: string) => string;
}

export type AnnouncerFallback = 'radio' | 'silent';
export type AnnouncerPhase = 'idle' | 'active' | 'ended';
export type AnnouncerPlaybackState = 'idle' | 'playing' | 'fading' | 'gap';
export type AnnouncerLineStatus = 'unlisted' | 'pending' | 'ready' | 'failed';
export type AnnouncerManifestState = 'idle' | 'loading' | 'ready' | 'missing';
export type AnnouncerFinalSixty = 'inactive' | 'armed' | 'fired';

export interface AnnouncerDebug {
  readonly volume: number;
  /** Sant medan en röst (fil eller radio-cue) pågår, inklusive pågående fade. */
  readonly speaking: boolean;
  readonly current: AnnouncerLineId | null;
  /** Väntande lineIds i prioritetsordning (högst först, därefter FIFO). */
  readonly pending: readonly AnnouncerLineId[];
  readonly lastLine: AnnouncerLineId | null;
  /** lineIds vars fil är dekodad och spelbar i nuvarande AudioContext. */
  readonly available: readonly AnnouncerLineId[];
  readonly fallback: AnnouncerFallback;
  /** Startade lineIds i ordning (fil eller radio; ej tysta). */
  readonly played: readonly AnnouncerLineId[];
  readonly prepared: boolean;
  /** Speglar senaste onDuck-anropet; false efter cancel/volym 0/slut. */
  readonly ducked: boolean;
  readonly fading: boolean;
  readonly phase: AnnouncerPhase;
  readonly state: AnnouncerPlaybackState;
  readonly manifest: AnnouncerManifestState;
  readonly lines: Readonly<Record<AnnouncerLineId, AnnouncerLineStatus>>;
  /** lineIds som konsumerats tyst (fallback 'silent' eller om spelstart misslyckats). */
  readonly silent: readonly AnnouncerLineId[];
  readonly streak: number;
  /** null = ingen HUD-baslinje ännu; annars senaste ledarstatus. */
  readonly leader: boolean | null;
  readonly finalSixty: AnnouncerFinalSixty;
}

export const ANNOUNCER_DEFAULT_VOLUME = 0.8;
export const ANNOUNCER_MAX_PENDING = 6;
/** Säkerhetsgap mellan två repliker (efter naturligt slut eller fade). */
export const ANNOUNCER_GAP_MS = 350;
/** Uttoning innan en högre prioriterad replik tar över. */
export const ANNOUNCER_FADE_MS = 80;
/** Liten marginal efter filens längd innan nästa steg i maskinen. */
export const ANNOUNCER_END_PAD_MS = 40;
export const ANNOUNCER_HOLD_MARGIN_MS = 500;
/** onHold vid matchslut så att victory/defeat hinner spelas trots ended-grace. */
export const ANNOUNCER_END_HOLD_MS = 7000;
/** Fast nivå för röstfiler (kanalens gain äger den globala volymen). */
export const ANNOUNCER_FILE_GAIN = 0.9;
/** Längd på den syntetiska radioknappen/squelchen. */
export const ANNOUNCER_RADIO_CUE_MS = 200;

// ---- interna gränssnitt mellan announcer-playback.ts och announcer-audio.ts

export type AnnouncerAssetKind = 'file' | 'fallback' | 'wait';

export interface AnnouncerVoice {
  readonly lineId: AnnouncerLineId;
  readonly priority: number;
  readonly durationMs: number;
  readonly kind: 'file' | 'radio';
  readonly gain: GainNode | null;
  readonly source: AudioBufferSourceNode | null;
  /** Squelch-/klickkällor som hör till en filröst (stoppas tillsammans med den). */
  readonly extras?: readonly AudioBufferSourceNode[];
}

export interface AnnouncerDeckDeps {
  readonly fetchFn: typeof fetch | null;
  readonly resolveFn: (path: string) => string;
  /** Anropas när manifest/dekodstatus ändras (eller en fil blivit klar). */
  readonly onUpdate: () => void;
}
