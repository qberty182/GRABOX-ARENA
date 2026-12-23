/* GRÅBOX — slutskärmens DOM: vinnare, siffror, anledning och resultattabell. */

import { el, setTestId } from './dom-util';

export interface EndedRefs {
  view: HTMLElement;
  actions: HTMLElement;
  title: HTMLElement;
  kicker: HTMLElement;
  winner: HTMLElement;
  reason: HTMLElement;
  kills: HTMLElement;
  deaths: HTMLElement;
  rank: HTMLElement;
  body: HTMLTableSectionElement;
}

export function buildEnded(doc: Document): EndedRefs {
  const view = setTestId(el(doc, 'div', 'view view--ended'), 'end-panel');
  view.hidden = true;
  view.dataset.outcome = 'win';
  const end = el(doc, 'div', 'end');

  const hero = el(doc, 'header', 'end__hero');
  const kicker = el(doc, 'p', 'end__kicker');
  const kickerBar = el(doc, 'span', 'end__kicker-bar');
  kickerBar.setAttribute('aria-hidden', 'true');
  const kickerText = setTestId(el(doc, 'span', undefined, 'MATCHEN ÄR ÖVER'), 'end-kicker');
  kicker.append(kickerBar, kickerText);
  const title = setTestId(el(doc, 'h1', 'end__title', 'DU VANN'), 'end-title');
  title.id = 'gb-end-title';
  const meta = el(doc, 'p', 'end__meta');
  const winner = el(doc, 'span', 'end__winner');
  winner.append(el(doc, 'span', 'end__meta-label', 'VINNARE'), ' ');
  const winnerName = setTestId(el(doc, 'strong', 'end__winner-name', '–'), 'end-winner');
  winner.append(winnerName);
  const reason = setTestId(el(doc, 'span', 'end__reason', 'Poänggräns · först till 25 kills'), 'end-reason');
  reason.id = 'gb-end-reason';
  meta.append(winner, reason);
  hero.append(kicker, title, meta);

  const summary = el(doc, 'div', 'end__summary');
  const stats = el(doc, 'dl', 'end__stats');
  const stat = (
    label: string,
    testId: string,
    initial: string,
  ): { wrap: HTMLElement; value: HTMLElement } => {
    const wrap = el(doc, 'div', 'end-stat');
    const value = setTestId(el(doc, 'dd', 'end-stat__value', initial), testId);
    wrap.append(el(doc, 'dt', 'end-stat__label', label), value);
    return { wrap, value };
  };
  const killStat = stat('KILLS', 'end-kills', '0');
  const deathStat = stat('DÖDSFALL', 'end-deaths', '0');
  const rankStat = stat('PLACERING', 'end-rank', '#1');
  stats.append(killStat.wrap, deathStat.wrap, rankStat.wrap);
  const actions = el(doc, 'div', 'view__actions end__actions');
  summary.append(stats, actions);

  const board = el(doc, 'section', 'end__board');
  board.setAttribute('aria-label', 'Slutresultat');
  const boardHead = el(doc, 'header', 'end__board-head');
  boardHead.append(
    el(doc, 'h2', 'end__board-title', 'SLUTRESULTAT'),
    el(doc, 'span', 'end__board-sub', 'DEATHMATCH · HAMNFRONT 01'),
  );
  const tableWrap = el(doc, 'div', 'end__table-wrap');
  const table = setTestId(el(doc, 'table', 'standings standings--end'), 'end-standings');
  const thead = el(doc, 'thead');
  const headRow = el(doc, 'tr');
  const headings: ReadonlyArray<readonly [string, string]> = [
    ['#', 'standings__col-rank'],
    ['SPELARE', 'standings__col-player'],
    ['KILLS', 'standings__col-num'],
    ['DÖDSFALL', 'standings__col-num'],
    ['POÄNG', 'standings__col-num'],
  ];
  for (const [label, className] of headings) {
    const th = el(doc, 'th', className, label);
    th.scope = 'col';
    headRow.append(th);
  }
  thead.append(headRow);
  const body = setTestId(doc.createElement('tbody'), 'end-standings-rows');
  table.append(thead, body);
  tableWrap.append(table);
  board.append(boardHead, tableWrap);

  end.append(hero, summary, board);
  view.append(end);
  return {
    view,
    actions,
    title,
    kicker: kickerText,
    winner: winnerName,
    reason,
    kills: killStat.value,
    deaths: deathStat.value,
    rank: rankStat.value,
    body,
  };
}
