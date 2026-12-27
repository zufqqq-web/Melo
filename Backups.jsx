import React, { useState, useEffect, useRef } from "react";
import { createStore, get, set, setMany } from "idb-keyval";
import { desktop, savePreferences } from "./desktop";
const archive = createStore("melo-recovery", "copies");
export function useBackups(ready, tracks, settings, lists, design, eq, notify) {
  const [date, stamp] = useState(0);
  const [busy, mark] = useState(false);
  const lock = useRef(false);
  async function snapshot() {
    if (lock.current || !ready || !tracks.length) return;
    lock.current = true;
    mark(true);
    try {
      const at = Date.now();
      await setMany(
        [
          ["latest", { tracks, settings, lists, design, eq, at }],
          ["date", at],
        ],
        archive,
      );
      stamp(at);
    } catch {
      notify("Копия не сохранена. Проверьте свободное место.");
    } finally {
      lock.current = false;
      mark(false);
    }
  }
  useEffect(() => {
    if (!ready) return;
    let live = true;
    get("date", archive)
      .then((at) => {
        if (live) stamp(at || -1);
      })
      .catch(() => notify("Не удалось открыть резервные копии"));
    return () => {
      live = false;
    };
  }, [ready, notify]);
  useEffect(() => {
    if (!date || !ready || !tracks.length) return;
    const timer = setTimeout(
      snapshot,
      Math.min(86400000, Math.max(0, date + 86400000 - Date.now())) + 2000,
    );
    return () => clearTimeout(timer);
  }, [date, ready, tracks, settings, lists, design, eq]);
  async function restore() {
    if (
      !ready ||
      lock.current ||
      !confirm(
        "Вернуть настройки, плейлисты и версии треков из копии? Новые треки останутся. Melo перезапустит интерфейс.",
      )
    )
      return;
    lock.current = true;
    mark(true);
    try {
      const copy = await get("latest", archive);
      if (!copy?.tracks?.length) throw Error();
      await setMany(copy.tracks.map((t) => [t.id, t]));
      const { settings, lists, design, eq } = copy;
      for (const [key, value] of Object.entries({
        preferences: settings,
        offsets: settings.offsets,
        playlists: lists,
        design,
        eq,
      }))
        localStorage.setItem("melo." + key, JSON.stringify(value));
      sessionStorage.setItem("melo.restoring", "1");
      if (desktop) await savePreferences(settings);
      location.reload();
    } catch {
      sessionStorage.removeItem("melo.restoring");
      notify("Не удалось завершить восстановление. Проверьте хранилище.");
      lock.current = false;
      mark(false);
    }
  }
  return {
    snapshot,
    restore,
    busy: busy || !ready,
    date,
    empty: !tracks.length,
  };
}
export function Backups({ state: { snapshot, restore, busy, date, empty } }) {
  return (
    <section className="backup">
      <h3>Резервная копия</h3>
      <p>
        Раз в сутки при работе Melo сохраняет медиатеку, плейлисты и настройки в
        этом профиле. Файлы с диска сохраняются как ссылки. После удаления трека
        может понадобиться снова выбрать файл.
      </p>
      <p>
        {date > 0
          ? "Последняя копия · " + new Date(date).toLocaleString("ru-RU")
          : "Копий пока нет"}
      </p>
      <div className="chips">
        <button className="pill" disabled={busy || empty} onClick={snapshot}>
          Сохранить сейчас
        </button>
        <button className="pill" disabled={busy || date <= 0} onClick={restore}>
          Восстановить
        </button>
      </div>
    </section>
  );
}
