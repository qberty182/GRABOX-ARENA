import { el, setTestId } from './dom-util';

export interface ScoreboardRefs {
  scoreboard: HTMLElement;
  scoreboardRows: HTMLTableSectionElement;
  scoreboardTimer: HTMLElement;
  scoreboardLimit: HTMLElement;
  scoreboardKills: HTMLElement;
}

/**
 * TAB-tavlan: en central, ren resultattavla ovanpå spelet. Den är alltid
 * pointer-events:none och rör aldrig fokus eller pointer lock.
 */
export function buildScoreboard(doc: Document): ScoreboardRefs {
  const scoreboard = setTestId(el(doc, 'section', 'scoreboard'), 'scoreboard');
  scoreboard.hidden = true;
  scoreboard.setAttribute('role', 'region');
  scoreboard.setAttribute('aria-label', 'Poängtavla');
  scoreboard.setAttribute('aria-live', 'off');

  const head = el(doc, 'header', 'sb__head');
  const titles = el(doc, 'div', 'sb__titles');
  titles.append(
    el(doc, 'p', 'sb__kicker', 'POÄNGTAVLA'),
    el(doc, 'h2', 'sb__title', 'DEATHMATCH · HAMNFRONT 01'),
  );

  const meta = el(doc, 'div', 'sb__meta');
  const metaItem = (
    label: string,
    testId: string,
    initial: string,
  ): { item: HTMLElement; value: HTMLElement } => {
    const item = el(doc, 'div', 'sb__meta-item');
    const value = setTestId(el(doc, 'strong', 'sb__meta-value', initial), testId);
    item.append(el(doc, 'span', 'sb__meta-label', label), value);
    return { item, value };
  };
  const timer = metaItem('TID', 'scoreboard-timer', '10:00');
  const limit = metaItem('POÄNGRÄNS', 'scoreboard-limit', '25 kills');
  const kills = metaItem('DINA KILLS', 'scoreboard-kills', '0 / 25');
  meta.append(timer.item, limit.item, kills.item);
  head.append(titles, meta);

  const tableWrap = el(doc, 'div', 'sb__table-wrap');
  const table = el(doc, 'table', 'standings standings--board');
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
  const rows = setTestId(doc.createElement('tbody'), 'scoreboard-rows');
  table.append(thead, rows);
  tableWrap.append(table);

  const foot = el(doc, 'footer', 'sb__foot');
  foot.append(
    el(doc, 'span', 'sb__foot-hint', 'SLÄPP TAB FÖR ATT ÅTERGÅ TILL STRIDEN'),
    el(doc, 'span', 'sb__foot-mode', 'FÖRST TILL POÄNGRÄNSEN VINNER'),
  );

  scoreboard.append(head, tableWrap, foot);
  return {
    scoreboard,
    scoreboardRows: rows,
    scoreboardTimer: timer.value,
    scoreboardLimit: limit.value,
    scoreboardKills: kills.value,
  };
}
