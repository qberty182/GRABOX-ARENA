import type { GameEventMap } from '../core/events';
import type { UiRefs } from './dom';
import { formatClock } from './format';
import { fillStandings } from './standings';

export type MatchEnd = GameEventMap['match:ended'];

function safeInt(value: number, min: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.round(value));
}

/**
 * Fyller slutskärmen från `match:ended`: vinnare, "YOU WON"/placering,
 * dina siffror, anledning och hela den sorterade resultattabellen.
 */
export function renderEnd(doc: Document, refs: UiRefs, end: MatchEnd): void {
  const won = end.playerWon === true;
  const rank = safeInt(end.playerRank, 1, 1);
  const winnerName = typeof end.winnerName === 'string' ? end.winnerName.trim() : '';
  const limit = safeInt(end.killLimit, 1, 25);

  refs.endedView.dataset.outcome = won ? 'win' : 'loss';
  refs.endKicker.textContent = won ? 'VICTORY · MATCH OVER' : 'MATCH OVER';
  refs.endTitle.textContent = won ? 'YOU WON' : `RANK #${rank}`;
  refs.endTitle.classList.toggle('is-win', won);
  refs.endTitle.classList.toggle('is-loss', !won);
  refs.endWinner.textContent = winnerName.length > 0 ? winnerName : won ? 'YOU' : 'UNKNOWN';
  refs.endReason.textContent =
    end.reason === 'time'
      ? `Time's up · ${formatClock(end.durationSeconds)}`
      : `Score limit · first to ${limit} kills`;
  refs.endKills.textContent = String(safeInt(end.playerKills, 0, 0));
  refs.endDeaths.textContent = String(safeInt(end.playerDeaths, 0, 0));
  refs.endRank.textContent = `#${rank}`;

  const standings = Array.isArray(end.standings) ? end.standings : [];
  fillStandings(doc, refs.endStandingsBody, standings, { variant: 'end', winnerId: end.winnerId });
}
