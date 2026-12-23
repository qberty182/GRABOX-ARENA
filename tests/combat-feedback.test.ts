import { describe, expect, it } from 'vitest';
import {
  FEED_FADE_MS,
  FEED_LIFETIME_MS,
  FEED_MAX_ROWS,
  HIT_DURATIONS_MS,
  KILL_CONFIRM_MS,
  feedFadeDelayMs,
  feedOverflow,
  hitFeedbackState,
  hitFeedbackVariant,
  killConfirmVariant,
} from '../src/ui/hit-feedback-model';

describe('hitmarker: variantmappning', () => {
  it('skiljer kropp, huvudskott, kill och huvudskott-kill', () => {
    expect(hitFeedbackVariant({ headshot: false, killed: false })).toBe('body');
    expect(hitFeedbackVariant({ headshot: true, killed: false })).toBe('headshot');
    expect(hitFeedbackVariant({ headshot: false, killed: true })).toBe('kill');
    expect(hitFeedbackVariant({ headshot: true, killed: true })).toBe('headshot-kill');
  });

  it('härleder data-headshot/data-kill-flaggor och varaktighet ur varianten', () => {
    expect(hitFeedbackState({ headshot: false, killed: false })).toEqual({
      variant: 'body',
      headshot: false,
      kill: false,
      durationMs: HIT_DURATIONS_MS.body,
    });
    expect(hitFeedbackState({ headshot: true, killed: false })).toEqual({
      variant: 'headshot',
      headshot: true,
      kill: false,
      durationMs: HIT_DURATIONS_MS.headshot,
    });
    expect(hitFeedbackState({ headshot: false, killed: true })).toEqual({
      variant: 'kill',
      headshot: false,
      kill: true,
      durationMs: HIT_DURATIONS_MS.kill,
    });
    expect(hitFeedbackState({ headshot: true, killed: true })).toEqual({
      variant: 'headshot-kill',
      headshot: true,
      kill: true,
      durationMs: HIT_DURATIONS_MS['headshot-kill'],
    });
  });

  it('huvudskott är alltid guld och kill är alltid dödande – även när båda gäller', () => {
    const hsKill = hitFeedbackState({ headshot: true, killed: true });
    expect(hsKill.headshot && hsKill.kill).toBe(true);
    expect(hsKill.variant).toBe('headshot-kill');
    const body = hitFeedbackState({ headshot: false, killed: false });
    expect(body.headshot || body.kill).toBe(false);
  });
});

describe('hitmarker: varaktigheter', () => {
  it('kropp ~180 ms, huvudskott ~240 ms, kill 320–380 ms', () => {
    expect(HIT_DURATIONS_MS.body).toBe(180);
    expect(HIT_DURATIONS_MS.headshot).toBe(240);
    expect(HIT_DURATIONS_MS.kill).toBeGreaterThanOrEqual(320);
    expect(HIT_DURATIONS_MS.kill).toBeLessThanOrEqual(380);
  });

  it('huvudskott-kill är starkast och längst men fortfarande kortvarig', () => {
    expect(HIT_DURATIONS_MS['headshot-kill']).toBeGreaterThanOrEqual(HIT_DURATIONS_MS.kill);
    expect(HIT_DURATIONS_MS['headshot-kill']).toBeLessThanOrEqual(400);
    const durations = Object.values(HIT_DURATIONS_MS);
    expect(Math.max(...durations)).toBe(HIT_DURATIONS_MS['headshot-kill']);
    expect(Math.min(...durations)).toBe(HIT_DURATIONS_MS.body);
  });

  it('varje träffvariant har en positiv, ändlig varaktighet', () => {
    for (const ms of Object.values(HIT_DURATIONS_MS)) {
      expect(Number.isFinite(ms)).toBe(true);
      expect(ms).toBeGreaterThan(0);
    }
  });
});

describe('kill-confirm', () => {
  it('ger en egen guldvariant för huvudskott', () => {
    expect(killConfirmVariant(false)).toBe('kill');
    expect(killConfirmVariant(true)).toBe('headshot-kill');
  });

  it('syns i 1,0–1,2 s innan timern döljer den', () => {
    expect(KILL_CONFIRM_MS).toBeGreaterThanOrEqual(1000);
    expect(KILL_CONFIRM_MS).toBeLessThanOrEqual(1200);
  });
});

describe('killflödet', () => {
  it('max 4 rader, 4 s livstid och en fade som hinner klart före borttagning', () => {
    expect(FEED_MAX_ROWS).toBe(4);
    expect(FEED_LIFETIME_MS).toBe(4000);
    expect(FEED_FADE_MS).toBeGreaterThan(0);
    expect(FEED_FADE_MS).toBeLessThan(FEED_LIFETIME_MS);
    expect(feedFadeDelayMs()).toBe(FEED_LIFETIME_MS - FEED_FADE_MS);
    expect(feedFadeDelayMs() + FEED_FADE_MS).toBe(FEED_LIFETIME_MS);
  });

  it('räknar ut hur många äldsta rader som ska vräkas', () => {
    expect(feedOverflow(0)).toBe(0);
    expect(feedOverflow(FEED_MAX_ROWS)).toBe(0);
    expect(feedOverflow(FEED_MAX_ROWS + 1)).toBe(1);
    expect(feedOverflow(FEED_MAX_ROWS + 3)).toBe(3);
  });

  it('håller alltid taket när rader läggs till en i taget', () => {
    let rows = 0;
    for (let i = 0; i < 12; i += 1) {
      rows = rows + 1 - feedOverflow(rows + 1);
      expect(rows).toBeGreaterThanOrEqual(1);
      expect(rows).toBeLessThanOrEqual(FEED_MAX_ROWS);
    }
    expect(rows).toBe(FEED_MAX_ROWS);
  });

  it('nya rader läggs överst och de äldsta vräks först (rena indexregler)', () => {
    // Simulerar killfeed.prepend + eviction: nyast först, äldst sist.
    let rows: number[] = [];
    for (let i = 1; i <= 6; i += 1) {
      rows = [i, ...rows];
      rows = rows.slice(0, rows.length - feedOverflow(rows.length));
    }
    expect(rows).toEqual([6, 5, 4, 3]);
  });
});
