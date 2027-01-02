import { readPreferences } from "../preferences";
import { tr } from "../i18n.js";
import { useMemo, useState, useEffect } from "react";
import { del, setMany, values } from "idb-keyval";
import { createLibrary } from "../libraryState";
import {
  desktop,
  savePreferences,
  restoreSources,
  loadPreferences,
} from "../desktop";

export function useLibrary() {
  const [tracks, publish] = useState([]);
  const store = useMemo(() => createLibrary(setMany, del, publish), []);
  return [tracks, store];
}
export async function loadLibrary(notify) {
  sessionStorage.removeItem("melo.restoring");
  const [items, { settings, writable }, roots] = await Promise.all([
    values(),
    readPreferences(loadPreferences, () => {
      notify(tr("Не удалось прочитать настройки Melo"));
    }),
    restoreSources().catch(() => {
      notify(tr("Не удалось восстановить доступ к папкам"));
      return [];
    }),
  ]);
  const saved = items.filter((t) => t?.file).sort((a, b) => a.order - b.order);
  if (settings) {
    const favorites = new Set(settings.favorites);
    for (const t of saved)
      if (t.favorite == null) t.favorite = favorites.has(t.id);
  }
  return { saved, settings, roots, writable };
}
export function usePreferences(
  restored,
  tracks,
  volume,
  repeat,
  random,
  current,
  offsets,
  notify,
) {
  const favorites = useMemo(
    () => tracks.filter((t) => t.favorite).map((t) => t.id),
    [tracks],
  );
  const settings = useMemo(
    () => ({ volume, repeat, random, current, offsets, favorites }),
    [volume, repeat, random, current, offsets, favorites],
  );
  useEffect(() => {
    if (!restored || !desktop) return;
    const save = () =>
      !sessionStorage.getItem("melo.restoring") &&
      savePreferences(settings).catch(() =>
        notify(tr("Не удалось сохранить настройки Melo")),
      );
    const timer = setTimeout(save, 150);
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [restored, settings, notify]);
  return settings;
}
