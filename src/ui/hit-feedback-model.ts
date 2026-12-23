/**
 * Rena beslut för stridsfeedback (hitmarker, kill-confirm, killflöde).
 * Inga DOM-, timer- eller CSS-anrop här: modulen är enkel att enhetstesta och
 * används av både CombatFeedback och DOM-byggaren.
 */

export type HitFeedbackVariant = 'body' | 'headshot' | 'kill' | 'headshot-kill';
export type KillConfirmVariant = 'kill' | 'headshot-kill';

export interface HitFeedbackInput {
  readonly headshot: boolean;
  readonly killed: boolean;
}

export interface HitFeedbackState {
  readonly variant: HitFeedbackVariant;
  /** Ska X:et vara guld och HUVUD-markören visas? */
  readonly headshot: boolean;
  /** Var träffen dödande (kill- eller headshot-kill-variant)? */
  readonly kill: boolean;
  /** Hur länge hitmarkern är synlig innan timern döljer den. */
  readonly durationMs: number;
}

/**
 * Varaktighet per hitmarker-variant (ms). Kropp är kort och krispig, huvudskott
 * något längre, kill längre ändå och huvudskott-kill starkast/längst.
 */
export const HIT_DURATIONS_MS: Readonly<Record<HitFeedbackVariant, number>> = {
  body: 180,
  headshot: 240,
  kill: 340,
  'headshot-kill': 380,
};

/** Kill-confirm (ELIMINERAD + ev. HUVUDSKYTT) tonar ut och döljs efter denna tid. */
export const KILL_CONFIRM_MS = 1100;

/** Killflödet: nya rader överst, max 4 rader, auto-bort efter 4 s. */
export const FEED_MAX_ROWS = 4;
export const FEED_LIFETIME_MS = 4000;
/** Sista delen av livstiden är en ren opacity-fade i CSS – timern äger borttagningen. */
export const FEED_FADE_MS = 360;

/** Kropp → body, huvudskott → headshot, dödande → kill / headshot-kill. */
export function hitFeedbackVariant(hit: HitFeedbackInput): HitFeedbackVariant {
  if (hit.killed === true) return hit.headshot === true ? 'headshot-kill' : 'kill';
  return hit.headshot === true ? 'headshot' : 'body';
}

/** Härleder allt UI-lagret behöver för en träff: variant, flaggor och varaktighet. */
export function hitFeedbackState(hit: HitFeedbackInput): HitFeedbackState {
  const variant = hitFeedbackVariant(hit);
  return {
    variant,
    headshot: hit.headshot === true,
    kill: hit.killed === true,
    durationMs: HIT_DURATIONS_MS[variant],
  };
}

/** Kill-confirm har en egen guldvariant för huvudskott. */
export function killConfirmVariant(headshot: boolean): KillConfirmVariant {
  return headshot ? 'headshot-kill' : 'kill';
}

/**
 * Antal äldsta rader som ska vräkas när flödet efter tillägg har `rowCount` rader.
 * 0–4 rader → 0, 5 rader → 1 osv. så taket FEED_MAX_ROWS alltid hålls.
 */
export function feedOverflow(rowCount: number): number {
  return Math.max(0, Math.floor(rowCount) - FEED_MAX_ROWS);
}

/** När fade-out ska börja (ms efter att raden lades till) så den hinner klart före timern. */
export function feedFadeDelayMs(): number {
  return Math.max(0, FEED_LIFETIME_MS - FEED_FADE_MS);
}
