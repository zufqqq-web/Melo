export function qualityInfo(track) {
  const q = track.quality || {};
  const ext = track.file?.name?.split(".").at(-1)?.toUpperCase() || "";
  const format =
    q.codec && ext && !q.codec.toUpperCase().includes(ext)
      ? ext + " / " + q.codec
      : q.codec || ext;
  // A container alone (notably MP4 or WAV) cannot establish losslessness.
  const lossless =
    q.lossless === true ||
    (q.lossless !== false &&
      (ext === "FLAC" || /FLAC|ALAC|^PCM\b/i.test(q.codec || "")));
  const badge = lossless
    ? q.bits >= 24 && q.sampleRate >= 88200
      ? "Hi-Res"
      : "Lossless"
    : "";
  const detail = [
    format,
    q.sampleRate > 0 && q.sampleRate / 1000 + " kHz",
    q.bits > 0 && q.bits + " bit",
    q.bitrate > 0 && q.bitrate + " kbps",
    q.channels > 0 && q.channels + " ch",
  ]
    .filter(Boolean)
    .join(" · ");
  return { format, badge, detail };
}
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export function lineFill(line, next, now, duration) {
  if (!line || now < line.time) return 0;
  const words = line.words;
  const end =
    [line.end, words?.at(-1)?.end, next?.time, duration].find(
      (v) => Number.isFinite(v) && v > line.time,
    ) ?? line.time + 4;
  if (now >= end) return 1;
  if (!words?.length) return clamp01((now - line.time) / (end - line.time));
  let done = 0,
    total = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i],
      n = w.text.length;
    const until = w.end ?? words[i + 1]?.time ?? end;
    done += n * clamp01((now - w.time) / Math.max(0.001, until - w.time));
    total += n;
  }
  return total ? done / total : 0;
}
export function peaks(buffer, count = 160) {
  const result = new Float32Array(count);
  let max = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let b = 0; b < count; b++) {
      const end = Math.floor(((b + 1) * data.length) / count);
      let v = result[b];
      for (let i = Math.floor((b * data.length) / count); i < end; i++)
        v = Math.max(v, Math.abs(data[i]));
      result[b] = v;
      max = Math.max(v, max);
    }
  }
  return Array.from(result, (v) => (max ? v / max : 0));
}
export const defaultPeq = [
  { hz: 90, db: 0, q: 1 },
  { hz: 1000, db: 0, q: 1 },
  { hz: 8000, db: 0, q: 1 },
];
export function safePeq(value) {
  return Array.isArray(value) &&
    value.length === 3 &&
    value.every(
      (b) =>
        b &&
        Number.isFinite(b.hz) &&
        b.hz >= 20 &&
        b.hz <= 20000 &&
        Number.isFinite(b.db) &&
        Math.abs(b.db) <= 12 &&
        Number.isFinite(b.q) &&
        b.q >= 0.1 &&
        b.q <= 16,
    )
    ? value
    : defaultPeq;
}
export function rateFor(value) {
  return typeof value === "number" && value >= 0.5 && value <= 2 ? value : 1;
}
export function sleepLevel(ms) {
  return clamp01(ms / 15000);
}
export function markRange(range, t) {
  if (!range || range.b != null) return { a: t };
  return t - range.a >= 0.25 ? { ...range, b: t } : range;
}
