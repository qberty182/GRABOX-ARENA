#!/usr/bin/env node
/**
 * fetch-elevenlabs — generate the English announcer pack + dry weapon SFX.
 *
 *   node tools/fetch-elevenlabs.mjs                 # generate what is missing
 *   node tools/fetch-elevenlabs.mjs --force         # regenerate everything
 *   node tools/fetch-elevenlabs.mjs --dry-run       # plan + character budget only
 *   node tools/fetch-elevenlabs.mjs --only tts      # voice lines only
 *   node tools/fetch-elevenlabs.mjs --only sfx      # weapon SFX only
 *
 * The API key is read from the project's `.env` (`ELEVENLABS_API_KEY`) at run
 * time — it is never hardcoded here, never echoed and never bundled into the
 * web app. Only the Node-side tool needs it. `public/` audio is generated once
 * and committed; the game itself never talks to ElevenLabs.
 *
 * Existing target files are skipped unless `--force`. The tool logs the number
 * of TTS characters generated (and the total in the pack), refreshes the voice
 * manifest and can write a JSON report (`--report <path>`).
 *
 * If the requested Voice Library voice is rejected with 402
 * `paid_plan_required` (the free API tier cannot use library voices), pass
 * `--fallback-voice <premade id>` to generate with an available voice instead.
 * The report records both IDs. After upgrading, rerun with `--force` (no
 * fallback flag) to regenerate with the requested voice.
 */
import { existsSync, realpathSync } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ANNOUNCER_VOICE_LINES, DEFAULT_TTS_MODEL, FALLBACK_VOICE_ID, REQUESTED_VOICE_ID,
  SFX_MODEL_ID, SFX_OUTPUT_FORMAT, SFX_TAKES, SFX_TARGET_RMS_DB, TOTAL_TTS_CHARACTERS, TTS_MODELS,
  TTS_OUTPUT_FORMAT, TTS_TEXT_NORMALIZATION, TTS_VOICE_SETTINGS, ttsCharacterCount,
} from './elevenlabs-spec.mjs';
import { processShotWav } from './elevenlabs-wav.mjs';
import { formatManifest, MANIFEST_PATH, scanVoiceFiles } from './voice-manifest.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(SCRIPT_DIR, '..');
const VOICE_DIR = path.join(ROOT, 'public', 'audio', 'voice');
const MAX_VARIATIONS = 3;

/** Minimal `.env` reader (KEY=value, optional quotes/`export`, ignores comments). */
export function parseDotEnv(text) {
  const out = {};
  for (const raw of String(text).replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    out[match[1]] = value;
  }
  return out;
}

/** First `variations` takes per weapon (spec order: carbine, smg, marksman). */
export function selectSfxTakes(variations) {
  const seen = new Map();
  return SFX_TAKES.filter((take) => {
    const index = seen.get(take.weapon) ?? 0;
    seen.set(take.weapon, index + 1);
    return index < variations;
  });
}

export function parseArgs(argv) {
  const opts = {
    force: false, dryRun: false, help: false, only: 'all',
    voice: REQUESTED_VOICE_ID, fallbackVoice: null, model: DEFAULT_TTS_MODEL,
    variations: MAX_VARIATIONS, envPath: path.join(ROOT, '.env'), report: null,
  };
  const takeValue = (i, name) => {
    const value = argv[i];
    if (value === undefined || value.startsWith('--')) throw new Error(`Värdet för ${name} saknas`);
    return value;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const eq = arg.startsWith('--') ? arg.indexOf('=') : -1;
    const name = eq > 0 ? arg.slice(0, eq) : arg;
    const inline = eq > 0 ? arg.slice(eq + 1) : null;
    const value = (label) => (inline !== null ? inline : takeValue(++i, label));
    switch (name) {
      case '--force': opts.force = true; break;
      case '--dry-run': opts.dryRun = true; break;
      case '--help': case '-h': opts.help = true; break;
      case '--voice': opts.voice = value('--voice'); break;
      case '--fallback-voice': opts.fallbackVoice = value('--fallback-voice'); break;
      case '--model': opts.model = value('--model'); break;
      case '--only': opts.only = value('--only'); break;
      case '--variations': opts.variations = Number(value('--variations')); break;
      case '--env': opts.envPath = path.resolve(process.cwd(), value('--env')); break;
      case '--report': opts.report = path.resolve(process.cwd(), value('--report')); break;
      default: throw new Error(`Okänt argument: ${arg}`);
    }
  }
  if (!['all', 'tts', 'sfx'].includes(opts.only)) throw new Error('--only måste vara all, tts eller sfx');
  if (!TTS_MODELS.includes(opts.model)) throw new Error(`--model måste vara en av: ${TTS_MODELS.join(', ')}`);
  if (!Number.isInteger(opts.variations) || opts.variations < 1 || opts.variations > MAX_VARIATIONS) {
    throw new Error(`--variations måste vara ett heltal 1–${MAX_VARIATIONS}`);
  }
  if (!opts.voice.trim()) throw new Error('--voice får inte vara tomt');
  return opts;
}

function printHelp() {
  console.log(`ElevenLabs audio pack — GRÅBOX

Användning: node tools/fetch-elevenlabs.mjs [flaggor]

  --force               skriv över befintliga filer (annars hoppas de över)
  --only all|tts|sfx    välj vad som ska genereras (standard: all)
  --voice <id>          TTS-röst (standard: ${REQUESTED_VOICE_ID})
  --fallback-voice <id> premade-röst att använda om den begärda nekas med 402
                        (gratisplan kan inte använda Voice Library-röster via API;
                        exempel: ${FALLBACK_VOICE_ID} = Adam)
  --model <id>          ${TTS_MODELS.join(' | ')} (standard: ${DEFAULT_TTS_MODEL})
  --variations <1-${MAX_VARIATIONS}>   antal SFX-tagningar per vapen (standard: ${MAX_VARIATIONS})
  --env <path>          sökväg till .env (standard: reporotens .env)
  --dry-run             visa plan och teckenåtgång utan API-anrop
  --report <path>       skriv en JSON-rapport (status, byte, mätvärden)
  --help                visa denna hjälp

Nyckeln läses från .env (ELEVENLABS_API_KEY) och skrivs aldrig ut.`);
}

async function readStream(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

async function sizeOf(file) {
  try { return (await stat(file)).size; } catch { return 0; }
}

function isPaidPlanError(error) {
  // Duck-typed so `--dry-run`/`--help` never need to load the SDK.
  return Boolean(error) && typeof error === 'object' && (error.statusCode === 402 || error.status === 402);
}

function planBlockedMessage(voiceId, hasFallback) {
  return `ElevenLabs avvisade rösten ${voiceId} med 402 paid_plan_required: Voice Library-röster kräver betalplan via API.\n` +
    (hasFallback
      ? '  Fallback-rösten avvisades också; kontrollera att den är en premade-röst på kontot.'
      : `  Kör om med --fallback-voice ${FALLBACK_VOICE_ID} (Adam) för en premade-röst, eller uppgradera kontot.\n` +
        '  Efter uppgradering: kör samma kommando med --force för att generera med den begärda rösten.');
}

async function generateVoice(client, line, voiceId, opts) {
  const stream = await client.textToSpeech.convert(voiceId, {
    text: line.text,
    modelId: opts.model,
    outputFormat: TTS_OUTPUT_FORMAT,
    voiceSettings: TTS_VOICE_SETTINGS,
    applyTextNormalization: TTS_TEXT_NORMALIZATION,
  });
  const bytes = await readStream(stream);
  if (bytes.length < 1000) throw new Error(`TTS gav bara ${bytes.length} byte för ${line.file}`);
  const magic = bytes.subarray(0, 3).toString('ascii');
  const frame = bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0;
  if (magic !== 'ID3' && !frame) throw new Error(`TTS-svaret för ${line.file} ser inte ut som MP3`);
  const target = path.join(VOICE_DIR, line.file);
  await mkdir(VOICE_DIR, { recursive: true });
  await writeFile(target, bytes);
  return { bytes: bytes.length, target };
}

async function generateSfx(client, take, opts) {
  const stream = await client.textToSoundEffects.convert({
    text: take.prompt,
    modelId: SFX_MODEL_ID,
    durationSeconds: take.durationSeconds,
    promptInfluence: take.promptInfluence,
    loop: false,
    outputFormat: SFX_OUTPUT_FORMAT,
  });
  const raw = await readStream(stream);
  if (raw.length < 1000 || raw.toString('ascii', 0, 4) !== 'RIFF') {
    throw new Error(`SFX-svaret för ${take.file} är inte en WAV (${raw.length} byte)`);
  }
  const { wav, meta } = processShotWav(raw, {
    targetPeak: take.targetPeak,
    targetRmsDb: SFX_TARGET_RMS_DB[take.weapon],
  });
  const target = path.join(ROOT, take.file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, wav);
  return { bytes: wav.length, target, meta };
}

async function syncVoiceManifest() {
  const files = await scanVoiceFiles();
  const next = formatManifest(files);
  let current = null;
  try { current = await readFile(MANIFEST_PATH, 'utf8'); } catch { /* skrivs nedan */ }
  if (current === next) return { changed: false, files };
  await mkdir(VOICE_DIR, { recursive: true });
  await writeFile(MANIFEST_PATH, next, 'utf8');
  return { changed: true, files };
}

/** Best-effort account usage, used only for logging (never required). */
async function readUsage(client) {
  try {
    const sub = await client.user.subscription.get();
    const used = Number(sub?.characterCount);
    const limit = Number(sub?.characterLimit);
    if (Number.isFinite(used) && Number.isFinite(limit)) return { used, limit, tier: typeof sub?.tier === 'string' ? sub.tier : null };
  } catch { /* an API-key without user read is still fine for generation */ }
  return null;
}

async function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (error) {
    console.error(`fetch-elevenlabs: ${error.message}`);
    return 2;
  }
  if (opts.help) { printHelp(); return 0; }

  const wantTts = opts.only === 'all' || opts.only === 'tts';
  const wantSfx = opts.only === 'all' || opts.only === 'sfx';
  const takes = selectSfxTakes(opts.variations);
  const voiceTasks = ANNOUNCER_VOICE_LINES.map((line) => ({ ...line, chars: ttsCharacterCount(line.text), path: path.join(VOICE_DIR, line.file) }));
  const selectedTts = wantTts ? voiceTasks : [];
  const selectedSfx = wantSfx ? takes : [];
  const pendingTts = selectedTts.filter((task) => opts.force || !existsSync(task.path));
  const pendingSfx = selectedSfx.filter((task) => opts.force || !existsSync(path.join(ROOT, task.file)));
  const pendingCharacters = pendingTts.reduce((sum, task) => sum + task.chars, 0);

  console.log('ElevenLabs audio pack — GRÅBOX');
  console.log(`  TTS: ${selectedTts.length} repliker, ${selectedTts.reduce((sum, task) => sum + task.chars, 0)} tecken i paketet; ${pendingTts.length} att generera (${pendingCharacters} tecken).`);
  console.log(`  SFX: ${selectedSfx.length} tagningar (${opts.variations} per vapen); ${pendingSfx.length} att generera.`);

  if (opts.dryRun) {
    for (const task of pendingTts) console.log(`  [skulle generera] voice/${task.file}  "${task.text}"  (${task.chars} tecken)`);
    for (const task of pendingSfx) {
      console.log(`  [skulle generera] ${task.file}  (${task.durationSeconds} s, topp ${task.targetPeak}, RMS ${SFX_TARGET_RMS_DB[task.weapon]} dBFS)`);
    }
    console.log(`Total teckenåtgång (TTS, planerad): ${pendingCharacters} tecken.`);
    return 0;
  }

  // Only the actual generation path needs the key.
  let key = '';
  try {
    key = (parseDotEnv(await readFile(opts.envPath, 'utf8')).ELEVENLABS_API_KEY ?? '').trim();
  } catch (error) {
    console.error(`fetch-elevenlabs: kunde inte läsa ${opts.envPath}: ${error.message}`);
    return 1;
  }
  if (!key) {
    console.error(`fetch-elevenlabs: ELEVENLABS_API_KEY saknas i ${opts.envPath}. Kör inte med nyckeln i kommandoraden — lägg den i .env (gitignorerad).`);
    return 1;
  }
  if (pendingTts.length === 0 && pendingSfx.length === 0) {
    console.log('Inget att generera: alla valda filer finns redan (använd --force för att skriva över).');
    const manifest = await syncVoiceManifest();
    console.log(`Röstmanifest: ${manifest.files.length} filer${manifest.changed ? ' (uppdaterat)' : ' (oförändrat)'}.`);
    console.log(`Total teckenåtgång (TTS, denna körning): 0 tecken; paketet innehåller ${TOTAL_TTS_CHARACTERS} tecken.`);
    return 0;
  }

  // Lazy import: --help/--dry-run and the pure helpers stay fast and work even
  // before `npm install`; only real generation needs the official SDK.
  const { ElevenLabsClient } = await import('@elevenlabs/elevenlabs-js');
  const client = new ElevenLabsClient({ apiKey: key });
  const usageBefore = await readUsage(client);
  if (usageBefore) console.log(`\nKonto: ${usageBefore.tier ?? 'okänd plan'}, API-tecken före: ${usageBefore.used}/${usageBefore.limit}`);
  let usedVoiceId = opts.voice;
  let fallbackReason = null;
  let ttsGenerated = 0;
  let ttsCharactersGenerated = 0;
  const ttsReport = [];
  const sfxReport = [];

  if (selectedTts.length > 0) {
    console.log(`\nTTS — röst ${opts.voice}${opts.voice === REQUESTED_VOICE_ID ? ' (begärd)' : ''}, modell ${opts.model}`);
    for (const task of selectedTts) {
      if (!pendingTts.includes(task)) {
        console.log(`  = hoppar över (finns): ${task.file}`);
        ttsReport.push({ file: task.file, text: task.text, chars: task.chars, status: 'existing', bytes: await sizeOf(task.path) });
        continue;
      }
      for (;;) {
        try {
          const { bytes } = await generateVoice(client, task, usedVoiceId, opts);
          ttsGenerated += 1;
          ttsCharactersGenerated += task.chars;
          console.log(`  + ${task.file}  ${task.chars} tecken  ${(bytes / 1024).toFixed(1)} kB`);
          ttsReport.push({ file: task.file, text: task.text, chars: task.chars, status: 'generated', bytes });
          break;
        } catch (error) {
          if (isPaidPlanError(error) && opts.fallbackVoice && usedVoiceId !== opts.fallbackVoice) {
            console.warn(`  ! ${planBlockedMessage(usedVoiceId, false).split('\n')[0]}`);
            fallbackReason = 'paid_plan_required';
            usedVoiceId = opts.fallbackVoice;
            console.log(`  → fortsätter med fallback-rösten ${usedVoiceId}`);
            continue;
          }
          if (isPaidPlanError(error)) throw new Error(planBlockedMessage(usedVoiceId, Boolean(opts.fallbackVoice)));
          throw error;
        }
      }
    }
  }

  if (selectedSfx.length > 0) {
    console.log(`\nSFX — ${SFX_MODEL_ID}, ${takes.length} tagningar, ${SFX_OUTPUT_FORMAT}`);
    for (const task of selectedSfx) {
      const target = path.join(ROOT, task.file);
      if (!pendingSfx.includes(task)) {
        console.log(`  = hoppar över (finns): ${task.file}`);
        sfxReport.push({ file: task.file.replace(/^public\//, ''), weapon: task.weapon, status: 'existing', bytes: await sizeOf(target) });
        continue;
      }
      try {
        const { bytes, meta } = await generateSfx(client, task, opts);
        console.log(`  + ${path.basename(task.file)}  ${meta.durationSeconds.toFixed(2)} s  topp ${meta.peak.toFixed(3)}  RMS ${meta.rmsDbfs.toFixed(1)} dBFS  ${(bytes / 1024).toFixed(1)} kB` +
          `  (källa ${meta.sourceDurationSeconds.toFixed(2)} s, trim ${meta.trimStartSeconds.toFixed(3)}/${meta.trimEndSeconds.toFixed(3)} s, gain ${meta.appliedGainDb >= 0 ? '+' : ''}${meta.appliedGainDb.toFixed(1)} dB, limiter ${(meta.limitedRatio * 100).toFixed(1)} %)`);
        sfxReport.push({ file: task.file.replace(/^public\//, ''), weapon: task.weapon, status: 'generated', bytes, ...meta });
      } catch (error) {
        if (isPaidPlanError(error)) throw new Error('ElevenLabs avvisade SFX-anropet med 402 paid_plan_required (kontot saknar tillgång).');
        throw error;
      }
    }
  }

  const manifest = await syncVoiceManifest();
  const usageAfter = await readUsage(client);
  console.log(`\nRöstmanifest: ${manifest.files.length} filer${manifest.changed ? ' (uppdaterat)' : ' (oförändrat)'}.`);
  console.log(`Total teckenåtgång (TTS, denna körning): ${ttsCharactersGenerated} tecken (${ttsGenerated} genererade repliker).`);
  console.log(`TTS-paketet: ${TOTAL_TTS_CHARACTERS} tecken över ${ANNOUNCER_VOICE_LINES.length} repliker. SFX: ${pendingSfx.length} nya tagningar (debiteras per generering, inte per tecken).`);
  if (usageBefore && usageAfter) {
    console.log(`Kontots API-tecken: ${usageBefore.used} → ${usageAfter.used} av ${usageAfter.limit} (ElevenLabs kan uppdatera räknaren fördröjt; TTS-tecknen ovan är körningens faktiska textmängd).`);
  }
  if (usedVoiceId !== opts.voice) {
    console.log(`Röst: BEGÄRD ${opts.voice} kunde inte användas (402) — filerna är genererade med fallback ${usedVoiceId}.`);
    console.log('Kör om med --force efter uppgradering för att generera med den begärda rösten.');
  }
  if (opts.report) {
    const report = {
      generatedAt: new Date().toISOString(), requestedVoiceId: opts.voice, usedVoiceId, voiceFallback: usedVoiceId !== opts.voice,
      fallbackReason, ttsModel: opts.model, sfxModel: SFX_MODEL_ID,
      ttsCharactersGenerated, ttsCharactersInPack: TOTAL_TTS_CHARACTERS, sfxGenerations: pendingSfx.length,
      accountUsage: usageBefore && usageAfter ? { before: usageBefore, after: usageAfter } : null,
      tts: ttsReport, sfx: sfxReport,
    };
    await mkdir(path.dirname(opts.report), { recursive: true });
    await writeFile(opts.report, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    console.log(`Rapport: ${path.relative(ROOT, opts.report)}`);
  }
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
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(`fetch-elevenlabs: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
