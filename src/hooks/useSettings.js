import { useState, useEffect } from "react";
import { tr } from "../i18n.js";
import { readSessionKey } from "../preferences";
import { loadLibrary, usePreferences } from "./useLibrary";
import { makeQueue, reconcile } from "../queueState";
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
  const [localPrefs] = useState(() =>
    readSessionKey(
      "melo.preferences",
      {},
      (v) =>
        v &&
        typeof v === "object" &&
        !Array.isArray(v) &&
        (v.volume == null ||
          (Number.isFinite(v.volume) && v.volume >= 0 && v.volume <= 1)) &&
        (v.repeat == null || [0, 1, 2].includes(v.repeat)) &&
        (v.random == null || typeof v.random === "boolean"),
    ),
  );
  const preferences = localPrefs.value;
  const [localOffsets] = useState(() =>
    readSessionKey(
      "melo.offsets",
      {},
      (v) =>
        v &&
        typeof v === "object" &&
        !Array.isArray(v) &&
        Object.values(v).every(Number.isFinite),
    ),
  );
  const [sessionAccess, setAccess] = useState(null);
  const [writable, setWritable] = useState(false);
  const [restored, markRestored] = useState(false);
  const [folders, setFolders] = useState([]);
  const [volume, level] = useState(preferences.volume ?? 0.72),
    [repeat, loop] = useState(preferences.repeat ?? 0),
    random = q.random;
  useEffect(() => {
    if (
      !restored ||
      !localPrefs.writable ||
      sessionStorage.getItem("melo.restoring")
    )
      return;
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
    } catch {
      notify(tr("Не удалось сохранить настройки Melo"));
    }
  }, [restored, volume, repeat, random, track.id]);

  const [offsets, setOffsets] = useState(localOffsets.value);
  const offset = offsets[track.id] ?? track.offsetMs ?? 0;
  function changeOffset(ms, key = track.id) {
    setOffsets((old) => ({ ...old, [key]: ms }));
  }
  useEffect(() => {
    if (
      !restored ||
      !localOffsets.writable ||
      sessionStorage.getItem("melo.restoring")
    )
      return;
    try {
      localStorage.setItem("melo.offsets", JSON.stringify(offsets));
    } catch {
      notify(tr("Смещение действует до перезагрузки"));
    }
  }, [restored, offsets]);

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
        setWritable(
          writable &&
            (!!settings || (localPrefs.writable && localOffsets.writable)),
        );
        if (settings) {
          level(settings.volume);
          loop(settings.repeat);

          setOffsets(settings.offsets);
        }
        setFolders(roots);
        store.replace(saved);
        const ids = saved.map((t) => t.id);
        const session = readSessionKey(
          "melo.queue",
          null,
          (v) =>
            v &&
            [v.order, v.base, v.past, v.future].every(Array.isArray) &&
            (v.title == null || typeof v.title === "string") &&
            (v.random == null || typeof v.random === "boolean"),
        );
        const position = readSessionKey(
          "melo.position",
          null,
          (v) =>
            v &&
            typeof v.id === "string" &&
            Number.isFinite(v.time) &&
            v.time >= 0,
        );
        setAccess({ queue: session.writable, position: position.writable });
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
    sessionAccess,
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
