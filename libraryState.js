import { albumCovers } from "./collectionTools.js";
export function mergeBatch(current, incoming, original, explicitLyrics) {
  const live = new Map(current.map((t) => [t.id, t]));
  const changed = incoming.flatMap((item) => {
    const before = original.get(item.id),
      now = live.get(item.id);
    if (!now) return before ? [] : [item];
    if (!before) return [now];
    // Preserve fields edited while metadata was being read.
    const next = { ...item };
    for (const key of Object.keys(now)) {
      if (
        now[key] !== before[key] ||
        (now.edited &&
          [
            "title",
            "artist",
            "album",
            "lrc",
            "cover",
            "selectedLyrics",
            "motionCover",
            "translation",
          ].includes(key))
      )
        next[key] = now[key];
    }
    // An explicitly supplied LRC takes precedence over an older studio edit.
    // Keep both fields together if the user changed lyrics during import.
    if (
      explicitLyrics?.has(item.id) &&
      now.lrc === before.lrc &&
      now.selectedLyrics === before.selectedLyrics
    ) {
      next.lrc = item.lrc;
      next.selectedLyrics = null;
    }
    return [next];
  });
  const updates = new Map(changed.map((t) => [t.id, t]));
  for (const t of albumCovers([
    ...current.filter((t) => !updates.has(t.id)),
    ...changed,
  ]))
    updates.set(t.id, t);
  return [...updates.values()];
}

export function createLibrary(write, erase, publish) {
  let current = [],
    tail = Promise.resolve();
  const enqueue = (fn) => {
    const result = tail.then(fn);
    tail = result.catch(() => {});
    return result;
  };
  function replace(items) {
    current = items;
    publish(items);
  }
  function commit(build) {
    return enqueue(async () => {
      const changes = build(current);
      if (!changes.length) return [];
      await write(changes.map((t) => [t.id, t]));
      const updates = new Map(changes.map((t) => [t.id, t]));
      const next = current.map((t) => {
        const replacement = updates.get(t.id);
        updates.delete(t.id);
        return replacement ?? t;
      });
      replace([...next, ...updates.values()]);
      return changes;
    });
  }
  return {
    items: () => current,
    replace,
    commit,
    edit: (id, patch) =>
      commit((items) => {
        const t = items.find((x) => x.id === id);
        if (!t) return [];
        return [{ ...t, ...patch }];
      }),
    remove: (id) =>
      enqueue(async () => {
        await erase(id);
        replace(current.filter((t) => t.id !== id));
        return current;
      }),
  };
}

export function windowRange(count, top, height, size = 72) {
  const start = Math.max(0, Math.min(count, Math.floor(top / size)) - 5);
  return [start, Math.min(count, Math.ceil((top + height) / size) + 5)];
}

// Tracks are immutable snapshots. A metadata edit automatically gets a new cache entry.
const searchable = new WeakMap();
export function filterTracks(tracks, query, favorites = false) {
  const needle = query.trim().toLowerCase();
  if (!needle && !favorites) return tracks;
  return tracks.filter((track) => {
    if (favorites && !track.favorite) return false;
    if (!needle) return true;
    let key = searchable.get(track);
    if (key === undefined) {
      key = [track.title, track.artist, track.album].join(" ").toLowerCase();
      searchable.set(track, key);
    }
    return key.includes(needle);
  });
}
const indices = new WeakMap();
export function trackIndex(tracks) {
  if (!indices.has(tracks))
    indices.set(tracks, new Map(tracks.map((t) => [t.id, t])));
  return indices.get(tracks);
}
