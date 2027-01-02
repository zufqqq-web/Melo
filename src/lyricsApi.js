import { parse } from "yaml";
import { timedLines, parseLrc } from "./music.js";
export function parseRecord(record) {
  if (record?.lyricsfile) {
    try {
      const doc = parse(record.lyricsfile, { maxAliasCount: 0 });
      const lines = [];
      for (const row of doc.lines || []) {
        const words = row.words
          ?.filter(
            (w) => Number.isFinite(w.start_ms) && typeof w.text === "string",
          )
          .map((w) => ({
            text: w.text,
            time: w.start_ms / 1000,
            end: Number.isFinite(w.end_ms) ? w.end_ms / 1000 : undefined,
          }));
        const time = Number.isFinite(row.start_ms)
          ? row.start_ms / 1000
          : words?.[0]?.time;
        const text = row.text || words?.map((w) => w.text).join("");
        if (Number.isFinite(time) && typeof text === "string" && text.trim()) {
          if (words?.length && words.map((w) => w.text).join("") !== text) {
            // Some providers omit whitespace and punctuation from word tokens.
            let cursor = 0;
            for (const word of words) {
              const at = text.indexOf(word.text, cursor);
              if (at < 0) {
                words.length = 0;
                break;
              }
              const end = at + word.text.length;
              word.text = text.slice(cursor, end);
              cursor = end;
            }
            if (words.length) words.at(-1).text += text.slice(cursor);
          }
          lines.push({
            time,
            text,
            words,
            end: Number.isFinite(row.end_ms) ? row.end_ms / 1000 : undefined,
          });
        }
      }
      if (lines.length) return timedLines(lines);
    } catch {
      // Older records can still provide a usable LRC string.
    }
  }
  return parseLrc(record?.syncedLyrics || "");
}

async function request(endpoint, data, signal) {
  const res = await fetch(
    "https://lrclib.net/api/" +
      endpoint +
      (data ? "?" + new URLSearchParams(data) : ""),
    {
      signal,
      headers: {
        "Lrclib-Client":
          "Melo v1.0 (" +
          (globalThis.location?.origin || "http://localhost:5173") +
          ")",
      },
    },
  );
  if (res.status === 404) return null;
  if (res.status === 429) throw Error("rate-limit");
  if (!res.ok) throw Error("LRCLIB");
  return res.json();
}

export async function searchLyrics(title, artist, signal) {
  const params = { track_name: title.trim() };
  if (artist.trim()) params.artist_name = artist.trim();
  const hits = await request("search", params, signal);
  return lyricMatches(hits);
}

export function lyricId(value) {
  const id = String(value).trim().replace(/^#/, "");
  return /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) && Number(id) > 0
    ? Number(id)
    : null;
}

export async function searchLyricsById(value, signal) {
  const id = lyricId(value);
  if (!id) throw Error("invalid-id");
  const record = await request("get/" + id, null, signal);
  if (!record) return [];
  const matches = lyricMatches([record]);
  if (!matches.length) throw Error("no-lyrics");
  return matches;
}

function lyricMatches(hits) {
  return (hits || []).flatMap((r) => {
    if (r.instrumental) return [];
    const lines = parseRecord(r);
    const plain = r.plainLyrics?.trim();
    if (!lines.length && !plain) return [];
    const type = lines.some((line) => line.words?.length)
      ? "words"
      : lines.length
        ? "lines"
        : "plain";
    return [
      {
        id: r.id,
        title: r.trackName,
        artist: r.artistName,
        album: r.albumName,
        duration: r.duration,
        type,
        lyrics: lines.length ? { lines } : { plain },
      },
    ];
  });
}

export async function lookup(track, signal) {
  const params = { track_name: track.title };
  if (track.artist) params.artist_name = track.artist;
  if (track.album && track.artist && track.duration) {
    const exact = await request(
      "get",
      {
        ...params,
        album_name: track.album,
        duration: Math.round(track.duration),
      },
      signal,
    );
    if (exact?.hasWordSync || exact?.syncedLyrics || exact?.instrumental)
      return exact;
    if (exact?.plainLyrics) return exact;
  }
  const hits = await request("search", params, signal);
  const delta = (t) =>
    track.duration ? Math.abs(t.duration - track.duration) : 0;
  return hits
    ?.filter(
      (t) =>
        delta(t) <= 3 &&
        t.trackName.toLowerCase() === track.title.toLowerCase(),
    )
    .sort(
      (a, b) =>
        Number(!!b.hasWordSync) - Number(!!a.hasWordSync) ||
        Number(!!b.syncedLyrics) - Number(!!a.syncedLyrics) ||
        delta(a) - delta(b),
    )[0];
}
