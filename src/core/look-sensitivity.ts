import type { GameSettings } from '../data/settings';

/** Den del av inställningarna som mus-känsligheten behöver (ren och enkel att testa). */
export type LookSensitivitySettings = Pick<
  GameSettings,
  'hipSensitivity' | 'adsSensitivity' | 'scopeMultiplier'
>;

/**
 * Räknar ut musens känslighetsfaktor för ett skott/ett tillstånd.
 *
 * - Hipfire: `hipSensitivity` (standard 1.0 = nuvarande känsla).
 * - ADS: `adsSensitivity` (standard 0.72 = nuvarande känsla).
 * - Kikarsikte (RX-7) i ADS: `adsSensitivity * scopeMultiplier`.
 *
 * `scoped` får bara påverka när spelaren faktiskt är i ADS; skicka
 * `ads && aktivtVapen === 'marksman'` från inputlagret. Ren matematik – ingen DOM.
 */
export function lookScaleFor(
  settings: LookSensitivitySettings,
  ads: boolean,
  scoped: boolean,
): number {
  if (!ads) return settings.hipSensitivity;
  return settings.adsSensitivity * (scoped ? settings.scopeMultiplier : 1);
}
