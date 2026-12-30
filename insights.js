import { language, tr } from "./i18n.js";
export const periods = { week: 7, month: 30, year: 365, all: Infinity };
export function periodName(p) {
  return {
    week: tr("Неделя"),
    month: tr("Месяц"),
    year: tr("Год"),
    all: tr("Всё время"),
  }[p];
}
// Local calendar days, including today. Day numbers avoid DST and time-zone offsets.
export function localDay(at) {
  const date = new Date(at);
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
}
// Early 1.8 previews have measured days but no explicit start date.
// Neither legacy playback dates nor lifetime totals date a measured duration.
export function trackingStart(log) {
  if (Number.isInteger(log.durationStartDay)) return log.durationStartDay;
  if (log.legacyCutoff == null) return null;
  let first = Infinity;
  for (const track of Object.values(log.totals)) {
    for (const [day, [, seconds]] of Object.entries(track.days ?? {})) {
      if (seconds > 0 && Number.isInteger(+day)) first = Math.min(first, +day);
    }
  }
  return Number.isFinite(first) ? first : null;
}

export function trackingLabel(day) {
  if (day == null) return tr("Учёт времени по дням ещё не начался");
  const date = new Intl.DateTimeFormat(language(), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(day * 86400000);
  return tr("Учёт времени по дням с ") + date;
}

function rank(a, b) {
  return b.count - a.count || b.seconds - a.seconds;
}
export function insights(log, byId, period, now = Date.now()) {
  const durationStartDay = trackingStart(log);
  const today = localDay(now),
    from = today - periods[period] + 1;
  const rows = new Map(),
    artists = new Map(),
    albums = new Map();
  let missing = false;
  function add(id, source, count, seconds) {
    const song = byId.get(id) ?? source;
    const row = rows.get(id) ?? {
      id,
      title: song.title,
      artist: song.artist,
      album: song.album,
      count: 0,
      seconds: 0,
    };
    row.count += count;
    row.seconds += seconds;
    rows.set(id, row);
  }
  for (const t of Object.values(log.totals)) {
    if (period === "all") add(t.id, t, t.count, t.seconds);
    else
      for (const [day, [count, seconds, incomplete]] of Object.entries(
        t.days ?? {},
      )) {
        if (+day >= from && +day <= today) {
          const measured = durationStartDay != null && +day >= durationStartDay;
          add(t.id, t, count, measured ? seconds : 0);
          if (incomplete) missing = true;
        }
      }
  }
  // Legacy history has dates but no durations. Never infer seconds from lifetime totals.
  if (period !== "all") {
    for (const event of log.history) {
      if (!event.timed && localDay(event.at) >= from && event.at <= now) {
        add(event.id, event, 1, 0);
        missing = true;
      }
    }
  }
  function group(map, title, artist, t) {
    if (!title?.trim()) return;
    const key = JSON.stringify([
      title.trim(),
      artist?.trim() || "",
    ]).toLowerCase();
    const entry = map.get(key) ?? { title, artist, count: 0, seconds: 0 };
    entry.count += t.count;
    entry.seconds += t.seconds;
    map.set(key, entry);
  }
  let seconds = 0,
    count = 0;
  for (const t of rows.values()) {
    seconds += t.seconds;
    count += t.count;
    group(artists, t.artist, null, t);
    group(albums, t.album, t.artist, t);
  }
  const partial =
    period !== "all" &&
    (missing ||
      ((log.legacyCutoff ??
        (log.history.length >= 500 ? log.history.at(-1).at : 0)) > 0 &&
        localDay(log.legacyCutoff ?? log.history.at(-1).at) >= from));
  return {
    durationStartDay,
    seconds,
    count,
    partial,
    tracks: [...rows.values()].sort(rank),
    artists: [...artists.values()].sort(rank),
    albums: [...albums.values()].sort(rank),
  };
}
export function smartGroups(tracks, byId, log, period, now = Date.now()) {
  const last = new Map();
  for (const entry of log.history)
    if (!last.has(entry.id)) last.set(entry.id, entry.at);
  const played = (t) => log.totals[t.id]?.lastAt ?? last.get(t.id);
  const popular = Object.values(log.totals)
    .filter((t) => t.count > 0)
    .sort(rank)
    .map((t) => byId.get(t.id))
    .filter(Boolean);
  const favorites = insights(log, byId, period, now)
    .tracks.map((t) => byId.get(t.id))
    .filter((t) => t?.favorite);
  return [
    { key: "smart:most", title: tr("Самые прослушиваемые"), items: popular },
    {
      key: "smart:new",
      title: tr("Недавно добавленные"),
      items: tracks
        .slice()
        .sort((a, b) => b.order - a.order)
        .slice(0, 50),
    },
    {
      key: "smart:old",
      title: tr("Давно не слушали"),
      subtitle: tr("От 30 дней"),
      items: tracks
        .filter((t) => played(t) != null && now - played(t) >= 30 * 86400000)
        .sort((a, b) => played(a) - played(b)),
    },
    {
      key: "smart:fav",
      title: tr("Любимые треки"),
      subtitle: periodName(period),
      items: favorites,
    },
  ].map((g) => ({ ...g, smart: true }));
}
