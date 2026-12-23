#!/usr/bin/env node
/**
 * voice-manifest — uppdaterar public/audio/voice/manifest.json med de röstfiler
 * som faktiskt finns i mappen (.mp3, .wav, .ogg). Announcern läser bara filer som
 * står i manifestet, så saknade repliker efterfrågas aldrig och ger inga 404:or.
 *
 * Kör från reporoten:
 *   npm run voices:manifest
 *   node tools/voice-manifest.mjs
 *
 * Skriptet läser bara filnamn (aldrig ljudinnehåll), hoppar över dolda/tempfiler
 * och underkataloger och skriver bara om manifestet när innehållet ändrats.
 */

import { readdir, mkdir, readFile, writeFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

/** Röstmappen och manifestet räknas från skriptets placering, inte från cwd. */
export const VOICE_DIR = path.resolve(SCRIPT_DIR, '..', 'public', 'audio', 'voice');
export const MANIFEST_PATH = path.join(VOICE_DIR, 'manifest.json');

const AUDIO_EXTENSION = /\.(?:mp3|wav|ogg)$/i;
const IGNORED_NAME =
  /^(?:\.|~|#)|~$|\.(?:tmp|temp|part|partial|swp|swo|bak|crdownload|download)$|\.(?:tmp|temp|part|partial)\.(?:mp3|wav|ogg)$/i;

/** Sant för ett filnamn som är en röstfil och inte en dold/tillfällig fil. */
export function isVoiceFileName(name) {
  return AUDIO_EXTENSION.test(name) && !IGNORED_NAME.test(name);
}

/**
 * Returnerar sorterade filnamn (utan sökväg) för vanliga röstfiler i `dir`.
 * Saknad eller oläsbar katalog ger en tom lista; enstaka trasiga poster hoppas över.
 */
export async function scanVoiceFiles(dir = VOICE_DIR) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') {
      console.warn(
        `voice-manifest: kunde inte läsa ${dir} (${error?.code ?? error?.message}); använder tom lista.`,
      );
    }
    return [];
  }

  const files = [];
  for (const entry of entries) {
    try {
      // Endast vanliga filer: underkataloger och symboliska länkar hoppas över.
      if (entry.isFile() && isVoiceFileName(entry.name)) files.push(entry.name);
    } catch {
      /* En trasig post får aldrig stoppa resten av listan. */
    }
  }
  return files.sort();
}

/** Manifestets textinnehåll: 2-space JSON och avslutande newline. */
export function formatManifest(files) {
  return `${JSON.stringify({ version: 1, files: [...files] }, null, 2)}\n`;
}

async function main() {
  const files = await scanVoiceFiles();
  const next = formatManifest(files);

  let current = null;
  try {
    current = await readFile(MANIFEST_PATH, 'utf8');
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      console.warn(
        `voice-manifest: kunde inte läsa befintligt manifest (${error?.code ?? error?.message}); försöker skriva om det.`,
      );
    }
  }

  // Redan identiskt innehåll: rör inte filen och var tyst.
  if (current === next) return 0;

  try {
    await mkdir(VOICE_DIR, { recursive: true });
    await writeFile(MANIFEST_PATH, next, 'utf8');
  } catch (error) {
    console.error(
      `voice-manifest: kunde inte skriva ${MANIFEST_PATH}: ${error?.message ?? error}`,
    );
    return 1;
  }

  console.log(`voice-manifest: ${files.length} filer`);
  return 0;
}

function isDirectRun() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isDirectRun()) {
  process.exitCode = await main();
}
