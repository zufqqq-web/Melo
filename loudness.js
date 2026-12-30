// Gains are dB, peaks are linear amplitudes. Avoid treating null as 0 dB.
export function levelFor(tags, mode, measured) {
  if (!["track", "album", "auto"].includes(mode)) return 1;
  const album = mode === "album" && Number.isFinite(tags?.albumGain);
  let db = album ? tags.albumGain : tags?.trackGain;
  if (!Number.isFinite(db) && mode === "auto") db = measured?.db;
  if (!Number.isFinite(db)) return 1;
  const peaks = [
    album && tags.albumPeak,
    tags?.trackPeak,
    measured?.peak,
  ].filter((x) => Number.isFinite(x) && x > 0);
  // No unverified amplification if the file has no peak tag or measurement.
  return Math.min(
    10 ** (Math.min(12, Math.max(-40, db)) / 20),
    peaks.length ? 1 / Math.max(...peaks) : 1,
  );
}

// Linear PCM RMS, not an integrated LUFS measurement. Keep silence silent.
export function measure(buffer) {
  let sum = 0,
    peak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      const x = data[i];
      sum += x * x;
      peak = Math.max(peak, Math.abs(x));
    }
  }
  const power = sum / (buffer.numberOfChannels * buffer.length);
  return { peak, db: power > 1e-8 ? -18 - 10 * Math.log10(power) : 0 };
}
export function canDecode(track, rate) {
  const { file, duration } = track || {};
  return (
    !!file &&
    file.size > 0 &&
    file.size <= 64 * 1024 ** 2 &&
    duration > 0 &&
    duration * rate * 2 * 4 <= 144 * 1024 ** 2
  );
}
