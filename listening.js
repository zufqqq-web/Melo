import { safePeq, defaultPeq } from "./experience.js";
import { localDay, trackingStart } from "./insights.js";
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
  const parametric = defaultPeq.map((b) => {
    const node = context.createBiquadFilter();
    node.type = "peaking";
    node.frequency.value = b.hz;
    node.Q.value = b.q;
    return node;
  });
  [...filters, ...parametric]
    .reduce((node, filter) => node.connect(filter), trim)
    .connect(context.destination);
  const inputs = new Map();
  for (const element of [media].flat()) {
    const input = context.createGain();
    context.createMediaElementSource(element).connect(input);
    input.connect(trim);
    inputs.set(element, input);
  }
  return {
    context,
    input: (element) => inputs.get(element),
    resume: () => context.resume(),
    spectrum() {
      const analyser = context.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0.72;
      analyser.minDecibels = -88;
      analyser.maxDecibels = -22;
      const output = parametric.at(-1);
      output.connect(analyser);
      return { analyser, disconnect: () => output.disconnect(analyser) };
    },
    set(values, custom) {
      const peq = safePeq(custom);
      // Leave headroom for boosted bands. Smooth changes to avoid clicks.
      const now = context.currentTime;
      trim.gain.setTargetAtTime(
        10 **
          (-(
            Math.max(0, ...values) +
            peq.reduce((v, b) => v + Math.max(0, b.db), 0)
          ) /
            20),
        now,
        0.025,
      );
      parametric.forEach((node, i) => {
        const { hz, q, db } = peq[i];
        node.frequency.setTargetAtTime(hz, now, 0.02);
        node.Q.setTargetAtTime(q, now, 0.02);
        node.gain.setTargetAtTime(db, now, 0.02);
      });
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
  if (!Number.isFinite(seconds) || seconds <= 0) return log;
  // Carry dated 1.7 plays into the same per-track summaries before the
  // recent-history ring evicts them. Their durations remain unknown.
  if (log.legacyCutoff == null && log.history.length) {
    const totals = { ...log.totals };
    const history = log.history.map((event) => {
      const prior = totals[event.id];
      if (event.timed || !prior) return event;
      const day = localDay(event.at);
      const days = { ...prior.days };
      const [plays, time] = days[day] ?? [0, 0];
      days[day] = [plays + 1, time, true];
      totals[event.id] = {
        ...prior,
        days,
        lastAt: Math.max(prior.lastAt ?? 0, event.at),
      };
      return { ...event, timed: true };
    });
    log = { ...log, totals, history };
  }
  const old = log.totals[track.id];
  const entry = {
    id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
  };
  const today = localDay(at);
  const days = { ...old?.days };
  const [plays, time, incomplete] = days[today] ?? [0, 0];
  if (!days[today])
    for (const key in days) if (+key < today - 364) delete days[key];
  days[today] = [plays + Number(first), time + seconds];
  if (incomplete) days[today].push(true);
  return {
    durationStartDay: trackingStart(log) ?? today,
    legacyCutoff:
      log.legacyCutoff ??
      (log.history.length >= 500 ? log.history.at(-1).at : 0),
    history: first
      ? [{ ...entry, at, timed: true }, ...log.history].slice(0, 500)
      : log.history,
    totals: {
      ...log.totals,
      [track.id]: {
        ...entry,
        days,
        lastAt: at,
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
