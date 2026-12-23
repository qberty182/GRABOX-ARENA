/**
 * GRÅBOX — ElevenLabs audio pack spec (shared by the fetch tool and its tests).
 *
 * This file is the single source of truth for WHAT is generated:
 *  - the nine English tactical announcer callouts (must match
 *    `ANNOUNCER_LINES[...].text` in `src/audio/announcer-lines.ts` and the
 *    copyable blocks in `docs/voice-lines.md`; a unit test enforces it),
 *  - the dry near-field weapon SFX prompts and their target file names.
 *
 * No secrets here. The API key is read from `.env` at run time by
 * `tools/fetch-elevenlabs.mjs`; nothing in this file or in the web app ever
 * holds a key.
 */

/** Voice requested for the pack: Jacob L. — Military & Tactical Commander. */
export const REQUESTED_VOICE_ID = 'qQ6yw8h6WDUGtFoZPHRq';

/**
 * Free-plan fallback used only when the requested Voice Library voice is
 * rejected with 402 `paid_plan_required` AND the caller passes it explicitly
 * (`--fallback-voice`). Adam — Dominant, Firm is a premade, American, deep
 * male voice that is usable through the API on the free tier.
 */
export const FALLBACK_VOICE_ID = 'pNInz6obpgDQGcFmaJgB';

/** Allowed TTS models for clean English (the two requested in the brief). */
export const TTS_MODELS = Object.freeze(['eleven_multilingual_v2', 'eleven_flash_v2_5']);
export const DEFAULT_TTS_MODEL = 'eleven_multilingual_v2';
export const TTS_OUTPUT_FORMAT = 'mp3_44100_128';
export const TTS_VOICE_SETTINGS = Object.freeze({
  stability: 0.55,
  similarityBoost: 0.75,
  style: 0.2,
  useSpeakerBoost: true,
});

/** Dry, close, controlled delivery — no music, no reverb, no radio effect baked in. */
export const TTS_TEXT_NORMALIZATION = 'on';

/**
 * The nine English callouts, in announcer order. `file` is the basename in
 * `public/audio/voice/`; the existing manifest maps `.mp3`, `.wav` or `.ogg`.
 */
export const ANNOUNCER_VOICE_LINES = Object.freeze([
  { id: 'match-start', file: 'match-start.mp3', text: 'Team Deathmatch. Weapons free.' },
  { id: 'lead-taken', file: 'lead-taken.mp3', text: 'Taking the lead.' },
  { id: 'lead-lost', file: 'lead-lost.mp3', text: 'Enemy in the lead.' },
  { id: 'killstreak-3', file: 'killstreak-3.mp3', text: 'Three in a row. Keep it up.' },
  { id: 'killstreak-5', file: 'killstreak-5.mp3', text: 'Five in a row. Unstoppable.' },
  { id: 'final-60', file: 'final-60.mp3', text: 'Sixty seconds left.' },
  { id: 'low-ammo', file: 'low-ammo.mp3', text: 'Low ammo. Reload.' },
  { id: 'victory', file: 'victory.mp3', text: 'Victory.' },
  { id: 'defeat', file: 'defeat.mp3', text: 'Defeat.' },
]);

export const SFX_MODEL_ID = 'eleven_text_to_sound_v3';
/** WAV keeps the transient tight (no MP3 encoder delay before the attack). */
export const SFX_OUTPUT_FORMAT = 'wav_44100';

/**
 * RMS target per weapon (dBFS, measured over the trimmed take) so the three
 * takes share one loudness. The soft limiter keeps peaks at/below targetPeak.
 * Targets mirror the earlier CC0 shot bank: carbine −16.3, SMG −14.1, marksman
 * −15.0 dBFS. Without this, peak-normalised AI takes differed by up to 13 dB.
 */
export const SFX_TARGET_RMS_DB = Object.freeze({ carbine: -16, smg: -14, marksman: -15 });

const DRY_RULE = 'Isolated, dry close-miked recording. No reverb, no room echo, no music, no voices.';

/**
 * Three dry takes per weapon. Files are peak-normalised by the fetch tool to
 * the same target peaks as the previous shot set, then listed in SHOT_SOURCES.
 */
export const SFX_TAKES = Object.freeze([
  {
    weapon: 'carbine',
    label: 'VK-72 Karbin',
    file: 'public/audio/weapons/carbine-dry-01.wav',
    targetPeak: 0.92,
    durationSeconds: 0.9,
    promptInfluence: 0.65,
    prompt: `Close-miked dry single gunshot from a compact assault carbine. Sharp muzzle crack, tight punchy low-mid thump, short natural decay. ${DRY_RULE}`,
  },
  {
    weapon: 'carbine',
    label: 'VK-72 Karbin',
    file: 'public/audio/weapons/carbine-dry-02.wav',
    targetPeak: 0.92,
    durationSeconds: 0.85,
    promptInfluence: 0.65,
    prompt: `Dry studio recording of one round fired from a 5.56mm carbine. Crisp hard crack, firm chest punch, quick tight tail. ${DRY_RULE}`,
  },
  {
    weapon: 'carbine',
    label: 'VK-72 Karbin',
    file: 'public/audio/weapons/carbine-dry-03.wav',
    targetPeak: 0.92,
    durationSeconds: 0.95,
    promptInfluence: 0.62,
    prompt: `Tight close-up gunshot, single shot from an automatic carbine. Loud mid-range report with a bright snap and short low-end body. ${DRY_RULE}`,
  },
  {
    weapon: 'smg',
    label: 'M9 Vessla',
    file: 'public/audio/weapons/smg-dry-01.wav',
    targetPeak: 0.92,
    durationSeconds: 0.75,
    promptInfluence: 0.68,
    prompt: `Close-miked dry single gunshot from a compact 9mm submachine gun. Bright sharp crack, snappy quick body, very short tight tail. ${DRY_RULE}`,
  },
  {
    weapon: 'smg',
    label: 'M9 Vessla',
    file: 'public/audio/weapons/smg-dry-02.wav',
    targetPeak: 0.92,
    durationSeconds: 0.7,
    promptInfluence: 0.68,
    prompt: `Dry studio recording of one round fired from a small submachine gun. Quick sharp pop with a light low-mid thump, fast decay. ${DRY_RULE}`,
  },
  {
    weapon: 'smg',
    label: 'M9 Vessla',
    file: 'public/audio/weapons/smg-dry-03.wav',
    targetPeak: 0.92,
    durationSeconds: 0.8,
    promptInfluence: 0.66,
    prompt: `Tight close-up gunshot, single shot from a 9mm SMG. Short bright report, snappy crack, tight punch, minimal tail. ${DRY_RULE}`,
  },
  {
    weapon: 'marksman',
    label: 'RX-7 Marksman',
    file: 'public/audio/weapons/marksman-dry-01.wav',
    targetPeak: 0.94,
    durationSeconds: 1.2,
    promptInfluence: 0.62,
    prompt: `Close-miked dry single gunshot from a heavy marksman rifle. Deep hard crack, powerful low-end boom, short controlled decay. ${DRY_RULE}`,
  },
  {
    weapon: 'marksman',
    label: 'RX-7 Marksman',
    file: 'public/audio/weapons/marksman-dry-02.wav',
    targetPeak: 0.94,
    durationSeconds: 1.1,
    promptInfluence: 0.62,
    prompt: `Dry studio recording of one round fired from a large-caliber marksman rifle. Chest-thumping boom, crisp bright crack, tight natural tail. ${DRY_RULE}`,
  },
  {
    weapon: 'marksman',
    label: 'RX-7 Marksman',
    file: 'public/audio/weapons/marksman-dry-03.wav',
    targetPeak: 0.94,
    durationSeconds: 1.3,
    promptInfluence: 0.6,
    prompt: `Tight close-up gunshot, single shot from a semi-automatic marksman rifle. Heavy punchy low-mid body, hard attack, short dry tail. ${DRY_RULE}`,
  },
]);

/** Characters billed for a TTS line (all lines are plain ASCII). */
export function ttsCharacterCount(text) {
  return Array.from(String(text)).length;
}

/** Total characters in the nine-line pack. */
export const TOTAL_TTS_CHARACTERS = ANNOUNCER_VOICE_LINES.reduce((sum, line) => sum + ttsCharacterCount(line.text), 0);

/** Files that make up the pack, relative to the repo root. */
export function voiceFilePaths() {
  return ANNOUNCER_VOICE_LINES.map((line) => `public/audio/voice/${line.file}`);
}

export function sfxFilePaths() {
  return SFX_TAKES.map((take) => take.file);
}
