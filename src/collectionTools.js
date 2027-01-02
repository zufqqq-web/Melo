const clean = (s) =>
  s?.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase() || "";
export function duplicates(tracks) {
  const groups = new Map();
  for (const t of tracks) {
    if (!t.title) continue;
    const k = JSON.stringify([
      clean(t.artist),
      clean(t.title),
      Math.round(t.duration || 0),
    ]);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  return [...groups.values()].filter((g) => g.length > 1).flat();
}
export function albumCovers(tracks) {
  const covers = new Map();
  const key = (t) => JSON.stringify([clean(t.artist), clean(t.album)]);
  for (const t of tracks)
    if (t.cover && t.album?.trim() && t.artist?.trim())
      covers.set(key(t), t.cover);
  return tracks
    .filter((t) => !t.cover && !t.edited && covers.has(key(t)))
    .map((t) => ({ ...t, cover: covers.get(key(t)) }));
}
const path = (t) =>
  t.file?.path || t.file?.webkitRelativePath || t.file?.name || "";
const normalize = (s) =>
  s.trim().replaceAll("\\", "/").replace(/^\.\//, "").toLowerCase();
export function playlistFile(tracks) {
  return [
    "#EXTM3U",
    ...tracks.flatMap((t) => [
      "#EXTINF:" +
        Math.round(t.duration || -1) +
        "," +
        [t.artist, t.title]
          .filter(Boolean)
          .join(" - ")
          .replace(/[\r\n]/g, " "),
      path(t).replace(/[\r\n]/g, ""),
    ]),
    "",
  ].join("\r\n");
}
export function matchPlaylist(source, tracks) {
  const full = new Map(),
    names = new Map(),
    ids = new Set();
  function index(map, k, t) {
    map.set(k, map.has(k) ? null : t);
  }
  for (const t of tracks) {
    const f = normalize(path(t));
    if (!f) continue;
    index(full, f, t);
    index(names, f.split("/").at(-1), t);
  }
  let skipped = 0;
  for (const row of source.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const file = normalize(row);
    if (!file || file.startsWith("#")) continue;
    const item = /^[a-z]+:\/\//.test(file)
      ? null
      : full.has(file)
        ? full.get(file)
        : names.get(file.split("/").at(-1));
    if (!item || ids.has(item.id)) skipped++;
    else ids.add(item.id);
  }
  return { ids: [...ids], skipped };
}
export function dailyTotals(log) {
  const dates = new Map();
  for (const t of Object.values(log.totals)) {
    for (const [day, [plays, seconds]] of Object.entries(t.days || {})) {
      const d = dates.get(+day) || { plays: 0, seconds: 0 };
      d.plays += plays;
      d.seconds += seconds;
      dates.set(+day, d);
    }
  }
  return dates;
}
