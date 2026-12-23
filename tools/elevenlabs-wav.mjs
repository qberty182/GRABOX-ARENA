/**
 * GRÅBOX — tiny, dependency-free PCM16 WAV toolkit for the ElevenLabs SFX.
 *
 * ElevenLabs' `wav_44100` sound effects are stereo 16-bit PCM with a variable
 * lead-in/lead-out and a low peak. The browser wants a tight, dry take that
 * starts at the attack and is peak-normalised like the rest of the shot bank,
 * so the fetch tool runs every download through `processShotWav`:
 *
 *   find the first/last frame above the noise floor (2 % of peak)
 *   → trim the leading noise and the long silent tail
 *   → hit the weapon's RMS target, with a soft peak limiter as the ceiling
 *     (keeps the three takes of one weapon at the same loudness; optional —
 *     without `targetRmsDb` the take is peak-normalised like the old bank)
 *   → short linear anti-click fades (0.5 ms in, 20 ms out)
 *   → write a canonical 44-byte-header WAV (fmt + data only).
 *
 * Exports are pure Buffer functions so Node tests can exercise them without
 * network, DOM or AudioContext.
 */

const HEADER_BYTES = 44;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/**
 * Parse the RIFF container and return the PCM format + data range.
 * Only uncompressed 16-bit PCM is accepted (what `wav_44100` returns).
 */
export function inspectWav(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (buffer.length < HEADER_BYTES) throw new Error('WAV: filen är för kort');
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('WAV: saknar RIFF/WAVE-header');
  }
  let fmt = null;
  let dataOffset = -1;
  let dataLength = 0;
  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === 'fmt ' && body + 16 <= buffer.length) {
      fmt = {
        format: buffer.readUInt16LE(body),
        channels: buffer.readUInt16LE(body + 2),
        sampleRate: buffer.readUInt32LE(body + 4),
        byteRate: buffer.readUInt32LE(body + 8),
        blockAlign: buffer.readUInt16LE(body + 12),
        bitsPerSample: buffer.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      dataOffset = body;
      dataLength = Math.min(size, buffer.length - body);
    }
    offset = body + size + (size % 2);
  }
  if (!fmt) throw new Error('WAV: fmt-chunken saknas');
  if (fmt.format !== 1) throw new Error(`WAV: okomprimerat PCM väntades (format ${fmt.format})`);
  if (fmt.bitsPerSample !== 16) throw new Error(`WAV: 16-bit PCM väntades (${fmt.bitsPerSample} bit)`);
  if (fmt.channels < 1 || fmt.channels > 2) throw new Error(`WAV: 1–2 kanaler väntades (${fmt.channels})`);
  if (fmt.sampleRate < 8000 || fmt.sampleRate > 96000) throw new Error(`WAV: oväntad samplingsfrekvens ${fmt.sampleRate}`);
  if (dataOffset < 0 || dataLength < 2) throw new Error('WAV: data-chunken saknas');
  const frameBytes = fmt.channels * 2;
  const frames = Math.floor(dataLength / frameBytes);
  if (frames < 1) throw new Error('WAV: inga samples');
  return { ...fmt, dataOffset, dataLength: frames * frameBytes, frames, durationSeconds: frames / fmt.sampleRate };
}

function sampleAt(buffer, dataOffset, channels, frame, channel) {
  return buffer.readInt16LE(dataOffset + (frame * channels + channel) * 2) / 32768;
}

function frameAbs(buffer, dataOffset, channels, frame) {
  let abs = 0;
  for (let channel = 0; channel < channels; channel += 1) {
    const value = Math.abs(sampleAt(buffer, dataOffset, channels, frame, channel));
    if (value > abs) abs = value;
  }
  return abs;
}

function measure(buffer, info) {
  let peak = 0;
  let peakFrame = 0;
  let sumSquares = 0;
  for (let frame = 0; frame < info.frames; frame += 1) {
    const abs = frameAbs(buffer, info.dataOffset, info.channels, frame);
    if (abs > peak) {
      peak = abs;
      peakFrame = frame;
    }
    for (let channel = 0; channel < info.channels; channel += 1) {
      const value = sampleAt(buffer, info.dataOffset, info.channels, frame, channel);
      sumSquares += value * value;
    }
  }
  const rms = Math.sqrt(sumSquares / (info.frames * info.channels));
  return { peak, peakFrame, rmsDbfs: 20 * Math.log10(Math.max(rms, 1e-9)) };
}

/**
 * First/last frame that clears the noise threshold. The signal may dip between
 * the initial crack and the body (a hollow "pop"), so both ends are measured
 * over the whole file instead of walking outward from the single peak frame.
 */
function loudRange(buffer, info, threshold) {
  let onset = 0;
  while (onset < info.frames && frameAbs(buffer, info.dataOffset, info.channels, onset) < threshold) onset += 1;
  let last = info.frames - 1;
  while (last > onset && frameAbs(buffer, info.dataOffset, info.channels, last) < threshold) last -= 1;
  return { onset: Math.min(onset, info.frames - 1), last: Math.max(last, onset) };
}

/** Read-only description of a PCM16 WAV (for verification, metadata and tests). */
export function inspectWavLevels(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const info = inspectWav(buffer);
  const { peak, rmsDbfs } = measure(buffer, info);
  return { ...info, peak, rmsDbfs };
}

/**
 * Trim to the main attack, level-match (RMS target + soft limiter, or plain
 * peak normalisation when `targetRmsDb` is omitted), apply tiny anti-click
 * fades and return a canonical WAV plus all measured metadata.
 *
 * @param {Uint8Array|Buffer} input WAV bytes from ElevenLabs (`wav_44100`).
 * @param {{ targetPeak?: number, thresholdRatio?: number, tailSeconds?: number,
 *           fadeInMs?: number, fadeOutMs?: number, targetRmsDb?: number,
 *           limiterKneeRatio?: number }} [options]
 * @returns {{ wav: Buffer, meta: object }}
 */
export function processShotWav(input, options = {}) {
  const sourceBuffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const info = inspectWav(sourceBuffer);
  const targetPeak = clamp(Number.isFinite(options.targetPeak) ? options.targetPeak : 0.92, 0.05, 1);
  const thresholdRatio = clamp(Number.isFinite(options.thresholdRatio) ? options.thresholdRatio : 0.02, 0.001, 0.2);
  const tailSeconds = clamp(Number.isFinite(options.tailSeconds) ? options.tailSeconds : 0.08, 0, 2);
  const fadeInMs = clamp(Number.isFinite(options.fadeInMs) ? options.fadeInMs : 0.5, 0, 20);
  const fadeOutMs = clamp(Number.isFinite(options.fadeOutMs) ? options.fadeOutMs : 20, 0, 200);
  const targetRmsDb = Number.isFinite(options.targetRmsDb) ? clamp(options.targetRmsDb, -60, -3) : null;
  const limiterKneeRatio = clamp(Number.isFinite(options.limiterKneeRatio) ? options.limiterKneeRatio : 0.8, 0.1, 1);
  const { channels, sampleRate, frames: sourceFrames } = info;
  const { peak: sourcePeak, rmsDbfs: sourceRmsDbfs } = measure(sourceBuffer, info);
  if (!(sourcePeak > 0.0001)) throw new Error('WAV: tyst fil kan inte normaliseras');

  // Trim the quiet lead-in and the long decaying room tail: keep everything
  // from the first to the last frame above the noise floor, plus a short tail.
  const threshold = Math.max(sourcePeak * thresholdRatio, 0.0005);
  const { onset, last } = loudRange(sourceBuffer, info, threshold);
  const tailFrames = Math.round(tailSeconds * sampleRate);
  let end = Math.min(sourceFrames, last + 1 + tailFrames);
  // Keep at least a quarter of a second when the file is long enough to offer it.
  const minFrames = Math.min(sourceFrames, Math.round(0.25 * sampleRate));
  if (end - onset < minFrames) end = Math.min(sourceFrames, onset + minFrames);

  const outputFrames = end - onset;
  let trimmedPeak = 0;
  let trimmedSquares = 0;
  for (let i = 0; i < outputFrames; i += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const value = sampleAt(sourceBuffer, info.dataOffset, channels, onset + i, channel);
      const abs = Math.abs(value);
      if (abs > trimmedPeak) trimmedPeak = abs;
      trimmedSquares += value * value;
    }
  }
  if (!(trimmedPeak > 0.0001)) throw new Error('WAV: tyst fil kan inte normaliseras');
  const trimmedRmsDb = 20 * Math.log10(Math.max(Math.sqrt(trimmedSquares / (outputFrames * channels)), 1e-9));
  // RMS target: equal loudness across takes, with a soft ceiling for peaks.
  // No target: classic peak normalisation (used by the unit tests / old bank).
  const gain = targetRmsDb === null ? targetPeak / trimmedPeak : 10 ** ((targetRmsDb - trimmedRmsDb) / 20);
  const knee = targetPeak * limiterKneeRatio;
  const span = Math.max(targetPeak - knee, 1e-6);
  const fadeInFrames = Math.max(1, Math.round((fadeInMs / 1000) * sampleRate));
  const fadeOutFrames = Math.max(1, Math.round((fadeOutMs / 1000) * sampleRate));
  const pcm = Buffer.alloc(outputFrames * channels * 2);
  let peakOut = 0;
  let sumSquares = 0;
  let limitedSamples = 0;
  for (let i = 0; i < outputFrames; i += 1) {
    let envelope = 1;
    if (i < fadeInFrames) envelope *= i / fadeInFrames;
    const remaining = outputFrames - 1 - i;
    if (remaining < fadeOutFrames) envelope *= remaining / fadeOutFrames;
    for (let channel = 0; channel < channels; channel += 1) {
      let sample = sampleAt(sourceBuffer, info.dataOffset, channels, onset + i, channel) * gain;
      if (targetRmsDb !== null) {
        const abs = Math.abs(sample);
        if (abs > knee) {
          limitedSamples += 1;
          sample = Math.sign(sample) * (knee + span * Math.tanh((abs - knee) / span));
        }
      }
      sample *= envelope;
      const rounded = clamp(Math.round(sample * 32768), -32768, 32767);
      pcm.writeInt16LE(rounded, (i * channels + channel) * 2);
      const value = Math.abs(rounded / 32768);
      if (value > peakOut) peakOut = value;
      sumSquares += (rounded / 32768) ** 2;
    }
  }

  const dataLength = pcm.length;
  const wav = Buffer.alloc(HEADER_BYTES + dataLength);
  wav.write('RIFF', 0, 'ascii');
  wav.writeUInt32LE(36 + dataLength, 4);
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
  wav.writeUInt32LE(dataLength, 40);
  pcm.copy(wav, HEADER_BYTES);

  const durationSeconds = outputFrames / sampleRate;
  return {
    wav,
    meta: {
      sampleRate,
      channels,
      bitsPerSample: 16,
      sourceDurationSeconds: sourceFrames / sampleRate,
      sourcePeak,
      sourceRmsDbfs,
      trimmedPeak,
      trimmedRmsDb,
      targetRmsDb,
      appliedGainDb: 20 * Math.log10(Math.max(gain, 1e-9)),
      limitedRatio: limitedSamples / (outputFrames * channels),
      durationSeconds,
      peak: peakOut,
      rmsDbfs: 20 * Math.log10(Math.max(Math.sqrt(sumSquares / (outputFrames * channels)), 1e-9)),
      onsetSeconds: onset / sampleRate,
      trimStartSeconds: onset / sampleRate,
      trimEndSeconds: (sourceFrames - end) / sampleRate,
      keptFrames: outputFrames,
      bytes: wav.length,
    },
  };
}
