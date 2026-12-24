import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANNOUNCER_LINE_IDS, ANNOUNCER_LINES } from '../src/audio/announcer-lines.ts';
import { SAMPLE_FILES, SHOT_SOURCES } from '../src/audio/sample-bank.ts';
import {
  ANNOUNCER_VOICE_LINES, FALLBACK_VOICE_ID, REQUESTED_VOICE_ID, SFX_TAKES, SFX_TARGET_RMS_DB,
  TOTAL_TTS_CHARACTERS, TTS_MODELS, ttsCharacterCount,
} from '../tools/elevenlabs-spec.mjs';
import { inspectWav, inspectWavLevels, processShotWav } from '../tools/elevenlabs-wav.mjs';
import { parseArgs, parseDotEnv, selectSfxTakes } from '../tools/fetch-elevenlabs.mjs';

/**
 * GRÅBOX — the ElevenLabs audio pack: English announcer spec ↔ runtime table,
 * generated files on disk (voice + dry weapon SFX), WAV trim/RMS processing and
 * the fetch tool's side-effect-free CLI helpers. No network or API key needed.
 */

const ROOT = resolve(process.cwd());
const PUBLIC = join(ROOT, 'public');
const VOICE_DIR = join(PUBLIC, 'audio', 'voice');
const read = (path) => readFileSync(path);
const text = (path) => readFileSync(path, 'utf8');

function makePcm16Wav(samples, { sampleRate = 44100, channels = 1 } = {}) {
  const frames = Math.floor(samples.length / channels);
  const data = Buffer.alloc(frames * channels * 2);
  for (let i = 0; i < frames * channels; i += 1) {
    const value = Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32768)));
    data.writeInt16LE(value, i * 2);
  }
  const wav = Buffer.alloc(44 + data.length);
  wav.write('RIFF', 0, 'ascii');
  wav.writeUInt32LE(36 + data.length, 4);
  wav.write('WAVE', 8, 'ascii');
  wav.write('fmt ', 12, 'ascii');
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(channels, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * channels * 2, 28);
  wav.writeUInt16LE(channels * 2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36, 'ascii');
  wav.writeUInt32LE(data.length, 40);
  data.copy(wav, 44);
  return wav;
}

function tone({ seconds, amplitude, frequency = 440, sampleRate = 48000 }) {
  return Array.from({ length: Math.round(seconds * sampleRate) }, (_, i) => amplitude * Math.sin((2 * Math.PI * frequency * i) / sampleRate));
}

describe('ElevenLabs-spec ↔ announcer', () => {
  it('har nio engelska callouts som är identiska med ANNOUNCER_LINES och announcer-ordningen', () => {
    expect(ANNOUNCER_VOICE_LINES).toHaveLength(9);
    expect(ANNOUNCER_VOICE_LINES.map((line) => line.id)).toEqual([...ANNOUNCER_LINE_IDS]);
    for (const line of ANNOUNCER_VOICE_LINES) {
      expect(line.text).toMatch(/^[\x20-\x7e]+$/);
      expect(line.text.length).toBeGreaterThan(3);
      expect(line.file).toBe(`${line.id}.mp3`);
      expect(ANNOUNCER_LINES[line.id].text).toBe(line.text);
      expect(ANNOUNCER_LINES[line.id].file).toBe(line.file);
      expect(ttsCharacterCount(line.text)).toBe(line.text.length);
    }
    expect(TOTAL_TTS_CHARACTERS).toBe(ANNOUNCER_VOICE_LINES.reduce((sum, line) => sum + line.text.length, 0));
    expect(TOTAL_TTS_CHARACTERS).toBe(169);
    // Begärd röst + en annan, uttryckligen premade, fallback-röst.
    expect(REQUESTED_VOICE_ID).toBe('qQ6yw8h6WDUGtFoZPHRq');
    expect(FALLBACK_VOICE_ID).not.toBe(REQUESTED_VOICE_ID);
    expect(TTS_MODELS).toEqual(expect.arrayContaining(['eleven_multilingual_v2', 'eleven_flash_v2_5']));
  });

  it('dokumenterar engelska repliker och röst-läget i docs och credits', () => {
    const docs = text(join(ROOT, 'docs', 'voice-lines.md'));
    for (const line of ANNOUNCER_VOICE_LINES) expect(docs).toContain(line.text);
    expect(docs).toContain(REQUESTED_VOICE_ID);
    expect(docs).toContain('402');
    const credits = text(join(PUBLIC, 'CREDITS.md'));
    expect(credits).toContain('ElevenLabs');
    expect(credits).toContain(REQUESTED_VOICE_ID);
    expect(credits).toContain('inte CC0');
    for (const line of ANNOUNCER_VOICE_LINES) expect(credits).toContain(`audio/voice/${line.file}`);
  });
});

describe('torra vapen-SFX: spec, filer och mätvärden', () => {
  const weapons = ['carbine', 'smg', 'marksman'];

  it('har tre tagningar per vapen i specen men låser VK-72/RX-7 till -01 och M9 till -02', () => {
    const lockedTake = { carbine: 1, smg: 2, marksman: 1 };
    expect(SFX_TAKES).toHaveLength(9);
    for (const weapon of weapons) {
      const takes = SFX_TAKES.filter((take) => take.weapon === weapon);
      expect(takes).toHaveLength(3);
      const source = SHOT_SOURCES[`shot:${weapon}`];
      // En fast tagning per vapen: M9 byttes till -02 (kropp/punch), övriga
      // stannar på -01. Alla tre tagningarna finns kvar i specen/på disk.
      expect(source.files).toEqual([takes[lockedTake[weapon] - 1].file.replace(/^public\//, '')]);
      expect(source.files).toEqual([`audio/weapons/${weapon}-dry-0${lockedTake[weapon]}.wav`]);
      expect(source.character).toBe('dry');
      expect(source.leadIn).toBe(0);
      expect(source.peak).toBe(SHOT_SOURCES[`shot:${weapon}`].peak);
      expect(SFX_TARGET_RMS_DB[weapon]).toBeLessThan(-10);
    }
    expect(Object.keys(SFX_TARGET_RMS_DB).sort()).toEqual([...weapons].sort());
    expect([...new Set(Object.values(SAMPLE_FILES).flat())]).toHaveLength(29);
    for (const take of SFX_TAKES) {
      expect(take.prompt).toMatch(/dry/i);
      expect(take.prompt).toMatch(/no reverb/i);
      expect(take.prompt).toMatch(/no music/i);
      expect(take.durationSeconds).toBeGreaterThanOrEqual(0.5);
      expect(take.durationSeconds).toBeLessThanOrEqual(30);
      expect(take.promptInfluence).toBeGreaterThanOrEqual(0);
      expect(take.promptInfluence).toBeLessThanOrEqual(1);
    }
  });

  it('har nio ljudfiler på disk med rätt format, längd, RMS och peak-tak', () => {
    for (const take of SFX_TAKES) {
      const file = join(ROOT, take.file);
      expect(existsSync(file), take.file).toBe(true);
      const bytes = read(file);
      expect(bytes.length).toBeGreaterThan(20_000);
      const info = inspectWavLevels(bytes);
      expect(info.sampleRate).toBe(44100);
      expect(info.channels).toBe(2);
      expect(info.bitsPerSample).toBe(16);
      expect(info.dataOffset).toBe(44); // canonical fmt+data WAV from the tool
      expect(info.durationSeconds).toBeGreaterThan(0.3);
      expect(info.durationSeconds).toBeLessThan(2);
      // Peak ceiling (SAMPLE_PEAKS) and the RMS target per weapon.
      expect(info.peak).toBeLessThanOrEqual(take.targetPeak + 0.002);
      expect(info.peak).toBeGreaterThan(0.5);
      expect(Math.abs(info.rmsDbfs - SFX_TARGET_RMS_DB[take.weapon])).toBeLessThanOrEqual(1.5);
      // The file must be complete: no mp3 trailer or extra bytes after data.
      expect(44 + info.dataLength).toBe(bytes.length);
    }
    // The target peaks are the ceilings the near-field gain budget assumes.
    expect(SHOT_SOURCES['shot:carbine'].peak).toBe(0.92);
    expect(SHOT_SOURCES['shot:smg'].peak).toBe(0.92);
    expect(SHOT_SOURCES['shot:marksman'].peak).toBe(0.94);
  });
});

describe('WAV-verktyget: trim, fade, RMS-matchning och felhantering', () => {
  it('trimmmar inledande och avslutande tystnad och peak-normaliserar (utan RMS-läge)', () => {
    const silence = new Array(Math.round(0.05 * 48000)).fill(0);
    const after = new Array(Math.round(0.4 * 48000)).fill(0);
    const source = makePcm16Wav([...silence, ...tone({ seconds: 0.25, amplitude: 0.1 }), ...after], { sampleRate: 48000 });
    const { wav, meta } = processShotWav(source, { targetPeak: 0.8 });
    expect(meta.trimStartSeconds).toBeGreaterThan(0.045);
    expect(meta.trimStartSeconds).toBeLessThan(0.06);
    expect(meta.trimEndSeconds).toBeGreaterThan(0.25);
    expect(meta.durationSeconds).toBeGreaterThan(0.25);
    expect(meta.durationSeconds).toBeLessThan(0.5);
    expect(meta.sourceDurationSeconds).toBeCloseTo(0.7, 2);
    expect(meta.peak).toBeCloseTo(0.8, 2);
    expect(meta.targetRmsDb).toBeNull();
    const after2 = inspectWavLevels(wav);
    expect(after2.sampleRate).toBe(48000);
    expect(after2.channels).toBe(1);
    expect(after2.dataOffset).toBe(44);
    expect(after2.peak).toBeCloseTo(0.8, 2);
    // The very first output sample is faded in (0.5 ms) → no click.
    expect(wav.readInt16LE(44)).toBe(0);
  });

  it('RMS-matchar med mjuk peak-limiter och håller både nivå och tak', () => {
    const samples = tone({ seconds: 0.3, amplitude: 0.05 });
    samples[Math.round(0.05 * 44100)] = 0.9; // one hard transient
    const source = makePcm16Wav(samples, { sampleRate: 44100 });
    const { wav, meta } = processShotWav(source, { targetPeak: 0.9, targetRmsDb: -16 });
    expect(meta.targetRmsDb).toBe(-16);
    expect(meta.appliedGainDb).toBeGreaterThan(0);
    expect(meta.limitedRatio).toBeGreaterThan(0);
    expect(meta.peak).toBeLessThanOrEqual(0.9005);
    expect(meta.peak).toBeGreaterThan(0.8);
    expect(Math.abs(meta.rmsDbfs - -16)).toBeLessThanOrEqual(0.6);
    const after = inspectWavLevels(wav);
    expect(after.peak).toBeLessThanOrEqual(0.9005);
    expect(after.dataOffset).toBe(44);
    expect(44 + after.dataLength).toBe(wav.length);
  });

  it('kastar tydliga fel för skräp och tystnad', () => {
    expect(() => inspectWav(Buffer.from('not a wav file at all, really not one'))).toThrow(/WAV/);
    expect(() => processShotWav(makePcm16Wav(new Array(4410).fill(0)))).toThrow(/tyst/i);
  });
});

describe('fetch-elevenlabs: .env-läsning, flaggor och dry-run', () => {
  it('läser .env utan att förväxla citattecken, kommentarer eller export', () => {
    const env = parseDotEnv([
      '# comment',
      'ELEVENLABS_API_KEY="fake-key-value"',
      "OTHER='single quoted value'",
      'export THIRD=plain # trailing comment',
      'EMPTY=',
      'not an assignment',
    ].join('\n'));
    expect(env.ELEVENLABS_API_KEY).toBe('fake-key-value');
    expect(env.OTHER).toBe('single quoted value');
    expect(env.THIRD).toBe('plain');
    expect(env.EMPTY).toBe('');
    expect(env['# comment']).toBeUndefined();
  });

  it('har rätt standardvärden och validerar flaggor', () => {
    const defaults = parseArgs([]);
    expect(defaults).toMatchObject({
      force: false, dryRun: false, only: 'all', voice: REQUESTED_VOICE_ID,
      fallbackVoice: null, model: 'eleven_multilingual_v2', variations: 3,
    });
    const parsed = parseArgs(['--force', '--only', 'tts', '--voice', 'abc', '--fallback-voice', FALLBACK_VOICE_ID, '--model', 'eleven_flash_v2_5', '--variations', '2', '--dry-run']);
    expect(parsed).toMatchObject({ force: true, only: 'tts', voice: 'abc', fallbackVoice: FALLBACK_VOICE_ID, model: 'eleven_flash_v2_5', variations: 2, dryRun: true });
    expect(parseArgs(['--only=sfx', '--variations=1', '--model=eleven_multilingual_v2'])).toMatchObject({ only: 'sfx', variations: 1 });
    expect(() => parseArgs(['--only', 'nope'])).toThrow(/--only/);
    expect(() => parseArgs(['--variations', '4'])).toThrow(/--variations/);
    expect(() => parseArgs(['--variations', '0'])).toThrow(/--variations/);
    expect(() => parseArgs(['--model', 'eleven_v4'])).toThrow(/--model/);
    expect(() => parseArgs(['--voice'])).toThrow(/saknas/);
    expect(() => parseArgs(['--peng'])).toThrow(/Okänt argument/);
    // 2 variationer per vapen = 6 tagningar (3 vapen × 2), 1 = 3.
    expect(selectSfxTakes(1)).toHaveLength(3);
    expect(selectSfxTakes(2)).toHaveLength(6);
    expect(selectSfxTakes(3)).toHaveLength(9);
    expect(selectSfxTakes(2).map((take) => take.file)).toEqual([
      'public/audio/weapons/carbine-dry-01.wav', 'public/audio/weapons/carbine-dry-02.wav',
      'public/audio/weapons/smg-dry-01.wav', 'public/audio/weapons/smg-dry-02.wav',
      'public/audio/weapons/marksman-dry-01.wav', 'public/audio/weapons/marksman-dry-02.wav',
    ]);
  });

  it('--dry-run listar planen och teckenåtgången utan API-anrop', () => {
    const out = execFileSync(process.execPath, [join(ROOT, 'tools', 'fetch-elevenlabs.mjs'), '--dry-run'], { cwd: ROOT, encoding: 'utf8' });
    expect(out).toContain('TTS: 9 repliker, 169 tecken i paketet');
    expect(out).toContain('SFX: 9 tagningar');
    expect(out).toMatch(/Total teckenåtgång \(TTS, planerad\): \d+ tecken/);
    const help = execFileSync(process.execPath, [join(ROOT, 'tools', 'fetch-elevenlabs.mjs'), '--help'], { cwd: ROOT, encoding: 'utf8' });
    expect(help).toContain('--fallback-voice');
    expect(help).toContain('--force');
    expect(help).toContain('.env');
  }, 20000);
});

describe('röstfiler och manifest på disk', () => {
  it('har alla nio engelska MP3-filer, ett manifest som listar dem och korrekta credits', () => {
    const manifest = JSON.parse(text(join(VOICE_DIR, 'manifest.json')));
    expect(manifest.version).toBe(1);
    // Manifestet är alfabetiskt sorterat (voice-manifest.mjs); innehållet är alla nio.
    expect([...manifest.files].sort()).toEqual(ANNOUNCER_VOICE_LINES.map((line) => line.file).sort());
    const onDisk = readdirSync(VOICE_DIR).filter((name) => /\.(mp3|wav|ogg)$/i.test(name)).sort();
    expect([...manifest.files].sort()).toEqual(onDisk);
    for (const line of ANNOUNCER_VOICE_LINES) {
      const bytes = read(join(VOICE_DIR, line.file));
      expect(bytes.length).toBeGreaterThan(5000);
      const magic = bytes.subarray(0, 3).toString('ascii');
      const frame = bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0;
      expect(magic === 'ID3' || frame, line.file).toBe(true);
    }
    // Inga svenska röstfiler eller gamla dubbletter kvar i mappen.
    expect(onDisk).toHaveLength(9);
    const credits = text(join(ROOT, 'docs', 'credits-audio.md'));
    for (const line of ANNOUNCER_VOICE_LINES) expect(credits).toContain(line.file);
    for (const take of SFX_TAKES) expect(credits).toContain(take.file.split('/').pop());
    expect(credits).toContain('ElevenLabs');
    expect(credits).toContain('inte CC0');
  });
});
