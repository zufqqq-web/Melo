import { tr } from "./i18n.js";

export function timedLines(lines) {
  lines.sort((a, b) => a.time - b.time);
  lines.forEach((line, i) => {
    line.words?.forEach((word, j) => {
      if (!(word.end > word.time))
        word.end = line.words[j + 1]?.time ?? line.end ?? lines[i + 1]?.time;
    });
  });
  return lines;
}

// Lines are ordered by time. Equal timestamps select the last matching line.
export function lyricIndex(lines, now) {
  let low = 0,
    high = lines.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (lines[mid].time <= now) low = mid + 1;
    else high = mid;
  }
  return low - 1;
}

export function parseLrc(raw) {
  const offset = Number(raw.match(/\[offset:([+-]?\d+)\]/i)?.[1] || 0) / 1000;
  const stamp = (m) =>
    60 * Number(m[1]) + Number(m[2].replace(",", ".")) - offset;
  const lines = [];
  for (const row of raw.split(/\r?\n/)) {
    const tag = /\[(\d+):(\d+(?:[.,]\d+)?)\]/g;
    const inline = /<(\d+):(\d+(?:[.,]\d+)?)>/g;
    const content = row.replace(tag, "").trim();
    const text = content.replace(inline, "").trim();
    if (!text) continue;
    const stamps = [...row.matchAll(tag)].map(stamp);
    const marks = [...content.matchAll(inline)];
    for (const time of stamps) {
      const line = { time, text };
      if (marks.length) {
        const shift = time - stamps[0];
        const words = [];
        const prefix = content.slice(0, marks[0].index);
        if (prefix.trim()) words.push({ text: prefix, time });
        marks.forEach((m, i) => {
          const part = content.slice(
            m.index + m[0].length,
            marks[i + 1]?.index,
          );
          if (part.trim()) words.push({ text: part, time: stamp(m) + shift });
          else if (words.length) words.at(-1).end = stamp(m) + shift;
        });
        if (words.length) line.words = words;
      }
      lines.push(line);
    }
  }
  return timedLines(lines);
}

export function trackId(file) {
  return (
    (file.webkitRelativePath || file.name) +
    "-" +
    file.size +
    "-" +
    file.lastModified
  );
}
export async function readTrack(file) {
  const { parseBlob } = await import("music-metadata");
  const { common = {}, format = {} } = await parseBlob(file, {
    duration: true,
  }).catch(() => ({}));
  const parts = file.name.replace(/\.[^.]+$/, "").split(/\s+[-–—]\s+/);
  const artist = parts.length > 1 ? parts.shift() : "";
  const pic = common.picture?.[0];
  return {
    id: trackId(file),
    file,
    title: common.title || parts.join(" - "),
    artist: common.artist || artist,
    album: common.album,
    duration: format.duration || 0,
    quality: {
      bitrate: format.bitrate ? Math.round(format.bitrate / 1000) : undefined,
      sampleRate: format.sampleRate,
      bits: format.bitsPerSample,
      channels: format.numberOfChannels,
      codec: format.codec,
      lossless: format.lossless,
    },
    replayGain: {
      trackGain: common.replayGainTrackGain?.dB,
      trackPeak: common.replayGainTrackPeak?.ratio,
      albumGain: common.replayGainAlbumGain?.dB,
      albumPeak: common.replayGainAlbumPeak?.ratio,
    },
    cover: pic && new Blob([pic.data], { type: pic.format }),
  };
}
export function coverLookup(files, folder) {
  const images = files.filter((f) =>
    /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(f.name),
  );
  const base = (name) => name.toLowerCase().replace(/\.[^.]+$/, "");
  const path = (f) => (folder ? f.webkitRelativePath : f.name);
  const exact = new Map(),
    unique = new Map();
  for (const image of images) {
    exact.set(base(path(image)), image);
    const name = base(image.name);
    unique.set(name, unique.has(name) ? null : image);
  }
  return (file) => {
    const dir = path(file).slice(0, -file.name.length).toLowerCase();
    return (
      exact.get(base(path(file))) ||
      exact.get(dir + "cover") ||
      exact.get(dir + "folder") ||
      unique.get(base(file.name))
    );
  };
}

export async function droppedFiles(entries) {
  const files = [];
  async function visit(entry) {
    if (entry.isFile) {
      const file = await new Promise((resolve, reject) =>
        entry.file(resolve, reject),
      );
      Object.defineProperty(file, "webkitRelativePath", {
        value: entry.fullPath.slice(1),
      });
      files.push(file);
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      while (true) {
        const batch = await new Promise((resolve, reject) =>
          reader.readEntries(resolve, reject),
        );
        if (!batch.length) break;
        for (const child of batch) await visit(child);
      }
    }
  }
  for (const entry of entries) await visit(entry);
  return files;
}

export function lyricStamp(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  return (
    String(Math.floor(ms / 60000)).padStart(2, "0") +
    ":" +
    String(Math.floor(ms / 1000) % 60).padStart(2, "0") +
    "." +
    String(ms % 1000).padStart(3, "0")
  );
}

export function editableLyrics(track) {
  const source = track.selectedLyrics;
  if (!source) return track.lrc || "";
  if (source.plain) return source.plain;
  return source.lines
    .map((line) => {
      const body = line.words?.length
        ? line.words
            .map((word, i) => {
              const end =
                word.end != null && word.end !== line.words[i + 1]?.time
                  ? "<" + lyricStamp(word.end) + ">"
                  : "";
              return "<" + lyricStamp(word.time) + ">" + word.text + end;
            })
            .join("")
        : line.text;
      return "[" + lyricStamp(line.time) + "]" + body;
    })
    .join("\n");
}

export function editedLyrics(text) {
  const raw = text.trim();
  if (!raw) return { lrc: null, selectedLyrics: null };
  const synced = parseLrc(raw);
  if (synced.length) {
    const unmarked = raw
      .split(/\r?\n/)
      .some(
        (line) =>
          line.trim() &&
          !/\[\d+:\d+(?:[.,]\d+)?\]/.test(line) &&
          !/^\s*\[[a-z]+:.*\]\s*$/i.test(line),
      );
    if (unmarked)
      throw Error(
        tr(
          "Добавьте метки времени ко всем строкам или уберите их для обычного текста.",
        ),
      );
    return { lrc: raw, selectedLyrics: null };
  }
  return { lrc: null, selectedLyrics: { plain: raw } };
}
