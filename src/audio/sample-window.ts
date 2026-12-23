/**
 * GRÅBOX — playback windows for recorded samples.
 *
 * Pure helpers (no WebAudio/DOM) so the crop/fade numbers can be unit tested.
 * All positions and lengths are in seconds of decoded source time; `fadeIn`
 * and `fadeOut` are output-clock seconds, bounded here by the SOURCE window
 * length (the playback layer re-clamps them to duration/playbackRate, so at
 * rate > 1 a fade can never outlast the audible window). Invalid/negative
 * input never escapes: a broken window simply plays silence (duration 0) or
 * the safe minimum slice.
 */

export interface SampleWindowOptions {
  /** Seconds into the decoded buffer where playback starts (default 0). */
  startAt?: number;
  /** Source seconds to play from `startAt`; omitted/NaN → to the end. */
  playFor?: number;
  /** Output-clock fade-in at the window start; 0 disables it. */
  fadeIn?: number;
  /** Output-clock fade-out at the window end; 0 disables it. */
  fadeOut?: number;
}

export interface SampleWindow {
  /** Source offset in seconds. */
  offset: number;
  /** Source duration in seconds (0 means nothing to play). */
  duration: number;
  /** Fade-in in output seconds (≤ source duration; re-clamped against rate at playback). */
  fadeIn: number;
  /** Fade-out in output seconds (≤ source duration; re-clamped against rate at playback). */
  fadeOut: number;
}

/** Shortest window we are willing to schedule from a non-empty buffer. */
export const MIN_SAMPLE_WINDOW_S = 0.01;

const SILENT: SampleWindow = { offset: 0, duration: 0, fadeIn: 0, fadeOut: 0 };

function finiteOr(value: number | undefined, fallback: number): number {
  return Number.isFinite(value) ? (value as number) : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/**
 * Resolve a bounded playback window. A non-positive/unknown buffer duration
 * gives a silent window; a huge startAt is pulled back so at least a minimum
 * slice remains; an oversized playFor is cut at the buffer end. Every field is
 * finite and `fadeIn`/`fadeOut` never exceed the played duration.
 */
export function sampleWindow(bufferDuration: number, options: SampleWindowOptions = {}): SampleWindow {
  const total = Number.isFinite(bufferDuration) && bufferDuration > 0 ? bufferDuration : 0;
  if (total <= 0) return { ...SILENT };
  const minSlice = Math.min(MIN_SAMPLE_WINDOW_S, total);
  const maxOffset = Math.max(0, total - minSlice);
  const offset = clamp(finiteOr(options.startAt, 0), 0, maxOffset);
  const remaining = Math.max(0, total - offset);
  const wanted = options.playFor !== undefined && Number.isFinite(options.playFor) ? (options.playFor as number) : remaining;
  const duration = clamp(wanted, Math.min(minSlice, remaining), remaining);
  const fadeIn = clamp(finiteOr(options.fadeIn, 0), 0, duration);
  const fadeOut = clamp(finiteOr(options.fadeOut, 0), 0, duration);
  return { offset, duration, fadeIn, fadeOut };
}
