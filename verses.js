import { parseLrc } from "./music.js";
export function duet(line) {
  const tag = line.text.match(/^([AB12]):\s*/i);
  if (!tag) return line;
  let skip = tag[0].length;
  const words = line.words?.map((w) => {
    const text = w.text.slice(skip);
    skip = Math.max(0, skip - w.text.length);
    return { ...w, text };
  });
  return {
    ...line,
    text: line.text.slice(tag[0].length),
    words,
    side: /[B2]/i.test(tag[1]) ? "right" : "left",
  };
}
export function translations(source, lines) {
  if (!source) return [];
  const timed = parseLrc(source);
  if (!timed.length) return source.split(/\r?\n/);
  const table = new Map(timed.map((l) => [Math.round(l.time * 1000), l.text]));
  return lines?.map((l) => table.get(Math.round(l.time * 1000))) || [];
}
export function interlude(lines, index, now) {
  const line = lines[index],
    next = lines[index + 1];
  if (!next) return false;
  const end = line ? (line.end ?? line.words?.at(-1)?.end ?? line.time + 5) : 0;
  return next.time - end >= 3 && now >= end && now < next.time;
}

// Count a lyric, its translation and its pronunciation as one row.
export function lyricWindow(total, active, limit) {
  if (!limit || limit >= total) return [0, total];
  const start = Math.max(
    0,
    Math.min(total - limit, active - Math.floor((limit - 1) / 2)),
  );
  return [start, start + limit];
}
