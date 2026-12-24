import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ARENA_01, HARBOR_01 } from '../src/data/maps';
import { BOT_ROSTER, MATCH_RULES, ruleSummary } from '../src/data/match';
import {
  RETICLE_PALETTE,
  formatSettingValue,
} from '../src/data/settings';
import { WEAPON_ORDER, WEAPONS } from '../src/data/weapons';
import { LOCK_ERROR_MESSAGE } from '../src/core/input';
import {
  SETTINGS_FALLBACK_NOTE,
  SETTINGS_PANEL_META,
  SETTINGS_PERSISTED_NOTE,
  SETTING_SLIDERS,
} from '../src/ui/settings-panel';

/**
 * English-copy guard: every player-facing string is English. The brand GRÅBOX
 * is a proper noun and stays. Developer comments and docs are not scanned.
 * Swedish source comments are allowed; comments are stripped before scanning.
 */
const ROOT = fileURLToPath(new URL('..', import.meta.url));

const COPY_SCOPES = [
  'src/ui',
  'src/data',
  'src/core/input.ts',
  'src/sim/match.ts',
  'src/main.ts',
  'src/audio/announcer-lines.ts',
  'src/render/bot-health.ts',
  'src/render/details.ts',
  'src/render/floor-art.ts',
  'src/render/harbor-floor.ts',
  'src/render/harbor-floor-dressing.ts',
  'src/render/harbor-floor-markings.ts',
  'src/render/world-flag-paint.ts',
  'src/render/renderer.ts',
  'src/render/paint-kit.ts',
  'src/render/viewmodel-sights.ts',
  // Mulen nordisk hamn: nya skyltar, bakgrundstext, vatten- och ljuskällor.
  'src/render/sky-shader.ts',
  'src/render/overcast-lamps.ts',
  'src/render/overcast-lamp-fixtures.ts',
  'src/render/overcast-lamp-glow.ts',
  'src/render/overcast-rain.ts',
  'src/render/overcast-props.ts',
  'src/render/overcast-props-fixtures.ts',
  'src/render/overcast-props-quay.ts',
  'src/render/overcast-props-signs.ts',
  'src/render/overcast-props-textures.ts',
  'src/render/overcast-water.ts',
  'src/render/overcast-trees.ts',
  'src/render/overcast-backdrop.ts',
  'src/render/overcast-backdrop-structures.ts',
  'src/render/overcast-backdrop-shipyard.ts',
  'src/render/world-glints.ts',
  'src/render/world-smoke.ts',
] as const;

interface CopyLiteral {
  readonly file: string;
  readonly line: number;
  readonly text: string;
}

function walk(pathFromRoot: string, out: string[]): void {
  const full = join(ROOT, pathFromRoot);
  if (statSync(full).isDirectory()) {
    for (const entry of readdirSync(full, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(pathFromRoot, entry.name), out);
      else out.push(join(pathFromRoot, entry.name));
    }
  } else {
    out.push(pathFromRoot);
  }
}

const allSourceFiles: string[] = [];
walk('src', allSourceFiles);

const COPY_FILES = COPY_SCOPES.flatMap((scope) => {
  const found: string[] = [];
  walk(scope, found);
  return found.filter((file) => file.endsWith('.ts'));
}).sort();
const CSS_FILES = allSourceFiles.filter((file) => file.endsWith('.css')).sort();

const BRAND = /gråbox/giu;
const BARE_BRAND = /GRÅ/g;

/** Strip JS/TS comments and collect every quoted or template string. */
function collectStrings(source: string, file: string): CopyLiteral[] {
  const out: CopyLiteral[] = [];
  let i = 0;
  let line = 1;
  while (i < source.length) {
    const ch = source[i]!;
    if (ch === '/' && source[i + 1] === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') line += 1;
        i += 1;
      }
      i += 2;
      continue;
    }
    if (ch === '/' && source[i + 1] === '/') {
      i += 2;
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      const startLine = line;
      i += 1;
      let text = '';
      while (i < source.length) {
        const c = source[i]!;
        if (c === '\\') {
          const next = source[i + 1] ?? '';
          if (next === '\n') line += 1;
          text += next;
          i += 2;
          continue;
        }
        if (c === quote) {
          i += 1;
          break;
        }
        if (c === '\n') line += 1;
        text += c;
        i += 1;
      }
      out.push({ file, line: startLine, text });
      continue;
    }
    if (ch === '\n') line += 1;
    i += 1;
  }
  return out;
}

function looksSwedish(text: string): boolean {
  const brandless = text.replace(BRAND, '').replace(BARE_BRAND, '');
  if (/[åäöÅÄÖ]/u.test(brandless)) return true;
  return SWEDISH_WORDS.test(text);
}

/** Common Swedish game-copy words that ASCII/non-diacritic text would miss. */
const SWEDISH_WORDS = /\b(?:Spela|Spelar|Spelare|Fortsätt|Paus|Pausad|Inställning(?:ar)?|Rörelse|Sikta|Skjut|Ladda|Hopp|Hoppa|Hälsa|Vapen|Vapenplatser|Poängtavla|Poänggräns|Poäng|Dödsfall|Vinnare|Slutresultat|Matchen|Omladdning|Huvud|Huvudskott|Eliminerad|Tagen|Okänd|Först|Hamnfront|botar|Byt|Vänster|Höger|Klassisk|Grön|Bärnsten|Prickskyttegevär|Automatkarbin|Kulsprutepistol|HELAUTO|ENKELSKOTT|Nere|Stabil|Kritisk|Skadad|Regenererar|Tomt|Laddar|Klar|Dina|Placering|Vinst|Kontroll|Säkerhet|Utgång|Förråd|Kraftcell|Träningsområde|Träningsfacilitet|Parkering|Lastzon|Utrustning|Kajen|Hamnen|Kajhotellet|Varvsverkstaden|Strandpaviljongen|Lotsutkiken|Norra|Södra|Västgatan|Östgatan|Mål|Fiende|Återuppstår|Passet|Snabbtips|Kontroller|Tangentbord|Återställ|Tillbaka|Startskärmen)\b/iu;

function copyViolations(): string[] {
  const violations: string[] = [];
  for (const file of COPY_FILES) {
    const source = readFileSync(join(ROOT, file), 'utf8');
    for (const literal of collectStrings(source, file)) {
      if (looksSwedish(literal.text)) {
        violations.push(`${literal.file}:${literal.line} ${JSON.stringify(literal.text)}`);
      }
    }
  }

  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const brandlessHtml = html.replace(BRAND, '').replace(BARE_BRAND, '');
  if (/[åäöÅÄÖ]/u.test(brandlessHtml)) violations.push('index.html contains Swedish letters');
  for (const [index, line] of html.split(/\r?\n/).entries()) {
    if (SWEDISH_WORDS.test(line)) violations.push(`index.html:${index + 1} ${line.trim()}`);
  }

  for (const file of CSS_FILES) {
    const css = readFileSync(join(ROOT, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    if (/[åäöÅÄÖ]/u.test(css)) violations.push(`${file} contains Swedish letters in CSS`);
  }
  return violations;
}

describe('English-only player copy', () => {
  it('detects Swedish copy while allowing the GRÅBOX brand', () => {
    expect(looksSwedish('Först till 25 kills')).toBe(true);
    expect(looksSwedish('Spela')).toBe(true);
    expect(looksSwedish('Grön')).toBe(true);
    expect(looksSwedish('GRÅBOX')).toBe(false);
    expect(looksSwedish('GRÅ')).toBe(false);
    expect(looksSwedish('First to 25 kills')).toBe(false);
  });

  it('keeps the document shell, title and metadata in English', () => {
    const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('<html lang="en">');
    expect(html).not.toContain('lang="sv"');
    expect(html).toContain('<title>GRÅBOX — Deathmatch · Harborfront 01</title>');
    expect(html).toContain('tactical deathmatch on Harborfront 01');
    expect(html).toContain('3D view of the Harborfront 01 map');
    expect(html).toContain('This game requires JavaScript to run.');
  });

  it('keeps weapon, bot, settings and reticle data in English', () => {
    expect(WEAPON_ORDER.map((id) => WEAPONS[id].name)).toEqual([
      'VK-72 Carbine',
      'M9 Weasel',
      'RX-7 Marksman',
    ]);
    expect(WEAPON_ORDER.map((id) => WEAPONS[id].role)).toEqual([
      'Assault Rifle',
      'Submachine Gun',
      'Marksman Rifle',
    ]);
    expect(WEAPON_ORDER.map((id) => WEAPONS[id].fireModeLabel)).toEqual([
      'FULL AUTO',
      'FULL AUTO',
      'SEMI-AUTO',
    ]);
    expect(Object.fromEntries(BOT_ROSTER.map((bot) => [bot.id, bot.name]))).toEqual({
      'bot-korpen': 'RAVEN',
      'bot-blixten': 'BOLT',
      'bot-skuggan': 'SHADOW',
      'bot-vargen': 'WOLF',
      'bot-raven': 'FOX',
      'bot-orren': 'GROUSE',
    });
    expect(MATCH_RULES.playerName).toBe('YOU');
    expect(ruleSummary(MATCH_RULES)).toBe('First to 25 kills · 10:00');
    expect(RETICLE_PALETTE.map((entry) => entry.label)).toEqual([
      'Classic',
      'Green',
      'Amber',
      'Cyan',
      'Magenta',
    ]);
    expect(formatSettingValue(0)).toBe('Off');
    expect(formatSettingValue(0.8)).toBe('80%');
    expect(SETTING_SLIDERS.map((slider) => slider.label)).toEqual([
      'Hipfire sensitivity',
      'ADS sensitivity',
      'Scope multiplier',
      'Announcer volume',
    ]);
    expect(SETTING_SLIDERS.find((slider) => slider.key === 'announcerVolume')?.hint).toBe(
      'Tactical voice callouts. 0% = Off.',
    );
    expect(SETTINGS_PANEL_META).toBe('Mouse, audio & reticle');
    expect(SETTINGS_PERSISTED_NOTE).toBe('Settings are saved locally in this browser.');
    expect(SETTINGS_FALLBACK_NOTE).toBe(
      'Local storage is unavailable — settings apply only for this session.',
    );
    expect(LOCK_ERROR_MESSAGE).toBe(
      'The mouse could not be locked. Click again and allow mouse lock for this page.',
    );
  });

  it('keeps map names and painted signage in English', () => {
    expect(HARBOR_01.name).toBe('Harborfront 01');
    expect(HARBOR_01.subtitle).toBe('GRÅBOX · north sea harbor in November overcast');
    expect(ARENA_01.name).toBe('Arena 01');
    expect(ARENA_01.subtitle).toBe('GRÅBOX · Swedish industrial training ground at dusk');
    const harborSigns = HARBOR_01.signs ?? [];
    for (const text of [
      'HARBORFRONT 01',
      'QUAY HOTEL',
      'SHIPYARD WORKSHOP',
      'BEACH PAVILION',
      'PILOT LOOKOUT',
      'NORTH QUAY',
      'WEST STREET',
      'EAST STREET',
    ]) {
      expect(harborSigns.some((sign) => sign.text === text), `missing sign: ${text}`).toBe(true);
    }
    expect(harborSigns.find((sign) => sign.id === 'sign-harbor-gate')?.subtext).toBe(
      'GRÅBOX · DEATHMATCH · HARBOR',
    );
    expect(harborSigns.find((sign) => sign.id === 'sign-pavilion')?.subtext).toBe(
      'COFFEE · ICE CREAM · VIEW',
    );
    const arenaSigns = ARENA_01.signs ?? [];
    for (const text of ['TRAINING AREA', 'EXIT', 'KEEP CLEAR', 'TRAINING USE ONLY', 'POWER CELL 01']) {
      expect(arenaSigns.some((sign) => sign.text === text), `missing sign: ${text}`).toBe(true);
    }
  });

  it('contains no Swedish player-facing string literals in guarded sources', () => {
    expect(copyViolations()).toEqual([]);
  });

  it('keeps the English-only rule binding for future changes', () => {
    const agents = readFileSync(join(ROOT, 'AGENTS.md'), 'utf8');
    expect(agents).toContain('All text som spelaren ser är på engelska');
    expect(agents).toContain('tests/english-copy.test.ts');
  });
});
