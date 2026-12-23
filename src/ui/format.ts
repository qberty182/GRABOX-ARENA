/** Små, rena formateringshjälpare för HUD:en. Ingen DOM, ingen state. */

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Klockslag i formatet m:ss (10:00, 9:59, 0:42). Avrundas uppåt så klockan aldrig visar 0 för tidigt. */
export function formatClock(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.ceil(seconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/** Nedräkning till återuppståndelse: heltal sekunder, aldrig negativt. */
export function formatRespawn(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.ceil(seconds)) : 0;
  return String(safe);
}

/** Säker heltalssträng för räknare (kills, dödsfall, poäng). */
export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return String(Math.max(0, Math.round(value)));
}

/** Hexfärg från botarnas accentvärde; spelaren (null) får orange accent. */
export function accentCss(accent: number | null): string {
  if (accent === null || !Number.isFinite(accent)) return 'var(--accent)';
  const hex = Math.max(0, Math.min(0xffffff, Math.trunc(accent))).toString(16).padStart(6, '0');
  return `#${hex}`;
}
