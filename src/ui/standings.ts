import type { ScoreRow } from '../sim/types';
import { accentCss, formatCount } from './format';
import { el } from './dom-util';

export interface StandingsOptions {
  /** live = TAB-tavlan (LEADER), end = slutresultat (WINNER). */
  variant: 'live' | 'end';
  winnerId?: string | null;
}

/** Signatur som avgör om tabellraderna behöver byggas om (20 Hz-diffning). */
export function standingsSignature(rows: readonly ScoreRow[], opts: StandingsOptions): string {
  const winner = opts.winnerId ?? '';
  const body = rows
    .map(
      (row) =>
        `${row.id}:${row.name}:${row.isPlayer ? 1 : 0}:${row.kills}:${row.deaths}:${row.score}:${
          row.alive ? 1 : 0
        }:${row.accent ?? 'p'}`,
    )
    .join('|');
  return `${opts.variant}:${winner}:${body}`;
}

function tag(doc: Document, text: string, modifier: string): HTMLElement {
  return el(doc, 'span', `standings__tag standings__tag--${modifier}`, text);
}

function buildRow(
  doc: Document,
  row: ScoreRow,
  index: number,
  opts: StandingsOptions,
): HTMLTableRowElement {
  const isLeader = index === 0;
  const isWinner = opts.winnerId != null && row.id === opts.winnerId;
  const tr = el(doc, 'tr', 'standings__row');
  tr.dataset.id = row.id;
  tr.style.setProperty('--row-accent', accentCss(row.accent));
  if (row.isPlayer) {
    tr.classList.add('is-player');
    tr.dataset.player = 'true';
    tr.setAttribute('aria-current', 'true');
  }
  if (isLeader) {
    tr.classList.add('is-leader');
    tr.dataset.leader = 'true';
  }
  if (isWinner) {
    tr.classList.add('is-winner');
    tr.dataset.winner = 'true';
  }
  if (!row.alive && opts.variant === 'live') tr.classList.add('is-down');

  const rank = el(doc, 'td', 'standings__rank');
  rank.append(el(doc, 'span', 'standings__pos', String(index + 1)));
  if (isLeader) {
    const mark = el(doc, 'span', 'standings__crown');
    mark.setAttribute('aria-hidden', 'true');
    rank.append(mark);
  }

  const player = el(doc, 'td', 'standings__player');
  const inner = el(doc, 'span', 'standings__player-inner');
  const dot = el(doc, 'span', 'standings__dot');
  dot.setAttribute('aria-hidden', 'true');
  const name = el(doc, 'span', 'standings__name', row.name.trim() || '–');
  name.title = row.name;
  inner.append(dot, name);

  const tags = el(doc, 'span', 'standings__tags');
  if (isLeader || isWinner) {
    tags.append(tag(doc, opts.variant === 'end' ? 'WINNER' : 'LEADER', 'leader'));
  }
  if (row.isPlayer && row.name.trim().toUpperCase() !== 'YOU') {
    tags.append(tag(doc, 'YOU', 'you'));
  }
  if (tags.childElementCount > 0) inner.append(tags);
  player.append(inner);

  const kills = el(doc, 'td', 'standings__num standings__kills', formatCount(row.kills));
  const deaths = el(doc, 'td', 'standings__num standings__deaths', formatCount(row.deaths));
  const score = el(doc, 'td', 'standings__num standings__score', formatCount(row.score));

  tr.append(rank, player, kills, deaths, score);
  return tr;
}

/** Fyller en tbody med sorterade rader. Spelaren och ledaren/vinnaren markeras. */
export function fillStandings(
  doc: Document,
  tbody: HTMLTableSectionElement,
  rows: readonly ScoreRow[],
  opts: StandingsOptions,
): void {
  const fragment = doc.createDocumentFragment();
  rows.forEach((row, index) => fragment.append(buildRow(doc, row, index, opts)));
  tbody.replaceChildren(fragment);
}
