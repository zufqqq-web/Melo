import { trackIndex } from "./libraryState.js";
import { tr, language } from "./i18n.js";
export const bands = [60, 150, 400, 1000, 2400, 6000, 12000];
export const presets = {
  Ровный: [0, 0, 0, 0, 0, 0, 0],
  Бас: [6, 4, 1, 0, 0, 1, 1],
  Вокал: [-3, -2, 0, 3, 4, 2, 0],
  Рок: [4, 2, -1, -2, 2, 4, 3],
  Электроника: [5, 3, 0, -1, 1, 3, 5],
  Акустика: [1, 2, 1, 0, 2, 3, 2],
};
export const flat = presets["Ровный"];
export function equalizer(media) {
  const context = new AudioContext();
  const trim = context.createGain();
  const filters = bands.map((hz) => {
    const filter = context.createBiquadFilter();
    filter.type =
      hz === 60 ? "lowshelf" : hz === 12000 ? "highshelf" : "peaking";
    filter.frequency.value = hz;
    filter.Q.value = 1;
    return filter;
  });
  filters
    .reduce((node, filter) => node.connect(filter), trim)
    .connect(context.destination);
  for (const element of [media].flat())
    context.createMediaElementSource(element).connect(trim);
  return {
    resume: () => context.resume(),
    spectrum() {
      const analyser = context.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0.72;
      analyser.minDecibels = -88;
      analyser.maxDecibels = -22;
      const output = filters.at(-1);
      output.connect(analyser);
      return { analyser, disconnect: () => output.disconnect(analyser) };
    },
    set(values) {
      // Leave headroom for boosted bands. Smooth changes to avoid clicks.
      const now = context.currentTime;
      trim.gain.setTargetAtTime(
        10 ** (-Math.max(0, ...values) / 20),
        now,
        0.025,
      );
      filters.forEach((filter, i) =>
        filter.gain.setTargetAtTime(values[i], now, 0.025),
      );
    },
  };
}
export function groupTracks(tracks, kind) {
  const groups = new Map();
  for (const t of tracks) {
    const artist = t.artist?.trim() || tr("Неизвестный исполнитель");
    const title =
      kind === "artists" ? artist : t.album?.trim() || tr("Без альбома");
    const subtitle = kind === "artists" ? "" : artist;
    const key = JSON.stringify([title, subtitle]).toLowerCase();
    if (!groups.has(key)) groups.set(key, { key, title, subtitle, items: [] });
    groups.get(key).items.push(t);
  }
  return [...groups.values()].sort((a, b) =>
    a.title.localeCompare(b.title, language()),
  );
}
export const emptyLog = { history: [], totals: {} };
export function recordListen(log, track, seconds, first, at = Date.now()) {
  const old = log.totals[track.id];
  const entry = { id: track.id, title: track.title, artist: track.artist };
  return {
    history: first
      ? [{ ...entry, at }, ...log.history].slice(0, 500)
      : log.history,
    totals: {
      ...log.totals,
      [track.id]: {
        ...entry,
        count: (old?.count || 0) + Number(first),
        seconds: (old?.seconds || 0) + seconds,
      },
    },
  };
}
export function toggleTrack(ids, id) {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}
export function queueFor(tracks, ids) {
  if (!ids) return tracks;
  const byId = trackIndex(tracks);
  const result = ids.map((id) => byId.get(id)).filter(Boolean);
  return result.length ? result : tracks;
}
