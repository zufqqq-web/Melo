import { useState, useEffect } from "react";
import { tr } from "./i18n.js";
import { readLocal } from "./preferences";
import { loadLibrary, usePreferences } from "./useLibrary";
import { makeQueue, reconcile } from "./queueState";
export function useSettings({
  tracks,
  store,
  track,
  id,
  notify,
  q,
  setQ,
  resume,
}) {
  const [localPrefs] = useState(() => readLocal("melo.preferences", {}));
  const preferences = localPrefs.value;
  const [localOffsets] = useState(() => readLocal("melo.offsets", {}));
  const [writable, setWritable] = useState(false);
  const [restored, markRestored] = useState(false);
  const [folders, setFolders] = useState([]);
  const [volume, level] = useState(preferences.volume ?? 0.72),
    [repeat, loop] = useState(preferences.repeat ?? 0),
    random = q.random;
  useEffect(() => {
    if (!writable || sessionStorage.getItem("melo.restoring")) return;
    try {
      localStorage.setItem(
        "melo.preferences",
        JSON.stringify({
          volume,
          repeat,
          random,
          current: track.file ? track.id : preferences.current,
        }),
      );
    } catch {}
  }, [writable, volume, repeat, random, track.id]);

  const [offsets, setOffsets] = useState(localOffsets.value);
  const offset = offsets[track.id] ?? track.offsetMs ?? 0;
  function changeOffset(ms, key = track.id) {
    setOffsets((old) => ({ ...old, [key]: ms }));
  }
  useEffect(() => {
    if (!writable || sessionStorage.getItem("melo.restoring")) return;
    try {
      localStorage.setItem("melo.offsets", JSON.stringify(offsets));
    } catch {
      notify(tr("Смещение действует до перезагрузки"));
    }
  }, [writable, offsets]);

  const settings = usePreferences(
    writable,
    tracks,
    volume,
    repeat,
    random,
    id,
    offsets,
    notify,
  );
  useEffect(() => {
    loadLibrary(notify)
      .then(({ settings, saved, roots, writable }) => {
        setWritable(writable && localPrefs.writable && localOffsets.writable);
        if (settings) {
          level(settings.volume);
          loop(settings.repeat);

          setOffsets(settings.offsets);
        }
        setFolders(roots);
        store.replace(saved);
        const ids = saved.map((t) => t.id);
        const session = readLocal("melo.queue", null);
        const position = readLocal("melo.position", null);
        if (!session.writable || !position.writable) setWritable(false);
        const restoredQueue = session.value?.order?.length
          ? reconcile(session.value, ids)
          : makeQueue(
              ids,
              settings?.current ?? preferences.current,
              settings?.random ?? preferences.random,
            );
        if (
          position.value?.id === restoredQueue.current &&
          Number.isFinite(position.value.time)
        )
          resume.current = position.value;
        setQ(restoredQueue);
        markRestored(true);
      })
      .catch(() => notify(tr("Хранилище браузера недоступно")));
  }, []);
  return {
    volume,
    level,
    repeat,
    loop,
    random,
    writable,
    restored,
    folders,
    setFolders,
    offsets,
    setOffsets,
    offset,
    changeOffset,
    settings,
  };
}
