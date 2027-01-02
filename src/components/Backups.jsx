import { tr, language } from "../i18n.js";
import React, { useState, useEffect, useRef } from "react";
import { createStore, get, setMany } from "idb-keyval";
import { rotate } from "../recovery";
import { restoreBackup } from "../restore";
const archive = createStore("melo-recovery", "copies");
export function useBackups(ready, tracks, settings, lists, design, eq, notify) {
  const [copies, update] = useState(null);
  const [selected, select] = useState("");
  const date = copies ? (copies[0]?.at ?? -1) : 0;
  const [busy, mark] = useState(false);
  const lock = useRef(false);
  async function snapshot() {
    if (!copies || lock.current || !ready || !tracks.length) return;
    lock.current = true;
    mark(true);
    try {
      const at = Date.now();
      const next = rotate(copies, at);
      await setMany(
        [
          [
            next[0].slot,
            { tracks, settings, lists, design, eq, at, language: language() },
          ],
          ["date", at],
          ["index", next],
        ],
        archive,
      );
      update(next);
      select("");
    } catch {
      notify(tr("Копия не сохранена. Проверьте свободное место."));
    } finally {
      lock.current = false;
      mark(false);
    }
  }
  useEffect(() => {
    if (!ready) return;
    let live = true;
    Promise.all([get("index", archive), get("date", archive)])
      .then(([index, at]) => {
        if (live) update(index ?? (at ? [{ slot: "latest", at }] : []));
      })
      .catch(() => notify(tr("Не удалось открыть резервные копии")));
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
        tr(
          "Вернуть настройки, плейлисты и версии треков из копии? Новые треки останутся. Melo перезапустит интерфейс.",
        ),
      )
    )
      return;
    lock.current = true;
    mark(true);
    try {
      const copy = await get(selected || copies[0].slot, archive);
      sessionStorage.setItem("melo.restoring", "1");
      await restoreBackup(copy, settings);
      location.reload();
    } catch {
      sessionStorage.removeItem("melo.restoring");
      notify(tr("Не удалось завершить восстановление. Проверьте хранилище."));
      lock.current = false;
      mark(false);
    }
  }
  return {
    snapshot,
    restore,
    busy: busy || !ready,
    unavailable: !copies,
    copies,
    selected,
    select,
    date,
    empty: !tracks.length,
  };
}
export function Backups({
  state: {
    snapshot,
    restore,
    busy,
    date,
    empty,
    unavailable,
    copies,
    selected,
    select,
  },
}) {
  return (
    <section className="backup">
      <h3>{tr("Резервная копия")}</h3>
      <p>
        {tr(
          "Раз в сутки при работе Melo сохраняет медиатеку, плейлисты и настройки в этом профиле. Файлы с диска сохраняются как ссылки. После удаления трека может понадобиться снова выбрать файл. ",
        )}
      </p>
      <p>
        {date > 0
          ? tr("Последняя копия · ") + new Date(date).toLocaleString(language())
          : tr("Копий пока нет")}
      </p>
      {copies?.length > 0 && (
        <label>
          {tr("Копия для восстановления · до трёх сохранений")}
          <select
            disabled={busy}
            value={selected || copies[0].slot}
            onChange={(e) => select(e.target.value)}
          >
            {copies.map(({ at, slot }, i) => (
              <option key={slot} value={slot}>
                {i + 1} · {new Date(at).toLocaleString(language())}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="chips">
        <button
          className="pill"
          disabled={busy || empty || unavailable}
          onClick={snapshot}
        >
          {tr("Сохранить сейчас ")}
        </button>
        <button className="pill" disabled={busy || date <= 0} onClick={restore}>
          {tr("Восстановить ")}
        </button>
      </div>
    </section>
  );
}
