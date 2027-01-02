import React, { useState, useMemo } from "react";
import { tr, language } from "../i18n";
import { localDay } from "../insights";
import {
  albumCovers,
  duplicates,
  matchPlaylist,
  playlistFile,
  dailyTotals,
} from "../collectionTools";
import { exportFile } from "../exportFile";
import { VirtualRows } from "./Queue";
export function Calendar({ log }) {
  const days = useMemo(() => dailyTotals(log), [log]);
  const today = localDay(Date.now());
  const [day, choose] = useState(today);
  const start = today - 364 - ((today + 3) % 7);
  const date = new Intl.DateTimeFormat(language(), {
    timeZone: "UTC",
    dateStyle: "medium",
  });
  function label(i) {
    const d = days.get(i);
    return (
      date.format(i * 86400000) +
      " · " +
      (d ? d.plays + " ♫ · " + Math.floor(d.seconds / 60) + tr(" мин") : "—")
    );
  }
  return (
    <details className="customize">
      <summary>{tr("Календарь прослушиваний")}</summary>
      <div className="calendar">
        {Array.from({ length: today - start + 1 }, (_, i) => {
          const n = start + i,
            d = days.get(n);
          return (
            <button
              key={n}
              title={label(n)}
              aria-label={label(n)}
              onFocus={() => choose(n)}
              onMouseEnter={() => choose(n)}
              onClick={() => choose(n)}
              style={{
                opacity:
                  d?.plays || d?.seconds
                    ? Math.min(
                        1,
                        0.32 + Math.log2(1 + d.plays + d.seconds / 180) / 7,
                      )
                    : 0.09,
              }}
            />
          );
        })}
      </div>
      <small>{label(day)}</small>
    </details>
  );
}
export function Bulk({ tracks, store, notify }) {
  const [ids, select] = useState(new Set()),
    [same, filter] = useState(false),
    [tags, edit] = useState({}),
    [open, show] = useState(false);
  const items = useMemo(
    () => (same && open ? duplicates(tracks) : tracks),
    [same, tracks, open],
  );
  const fields = Object.fromEntries(
    Object.entries(tags)
      .filter(([, v]) => v.trim())
      .map(([k, v]) => [k, v.trim()]),
  );
  async function save(covers) {
    try {
      const changed = await store.commit((current) =>
        covers
          ? albumCovers(current)
          : current
              .filter((t) => ids.has(t.id))
              .map((t) => ({ ...t, ...fields, edited: true })),
      );
      if (!covers) {
        select(new Set());
        edit({});
      }
      notify(tr("Обновлено") + " · " + changed.length);
    } catch {
      notify(tr("Не удалось сохранить изменения трека"));
    }
  }
  return (
    <details className="customize" onToggle={(e) => show(e.currentTarget.open)}>
      <summary>{tr("Дубликаты и теги")}</summary>
      {open && (
        <>
          <div className="chips">
            <button
              className="pill"
              aria-pressed={same}
              onClick={() => {
                filter(!same);
                select(new Set());
              }}
            >
              {tr("Только дубликаты")}
            </button>
            <button
              className="pill"
              onClick={() => select(new Set(items.map((t) => t.id)))}
            >
              {tr("Выбрать все")} · {items.length}
            </button>
            <button className="pill" onClick={() => select(new Set())}>
              {tr("Сбросить")}
            </button>
            <button className="pill" onClick={() => save(true)}>
              {tr("Найти обложки в медиатеке")}
            </button>
          </div>
          <div className="mass-list">
            <VirtualRows items={items}>
              {(t) => (
                <label key={t.id}>
                  <input
                    type="checkbox"
                    checked={ids.has(t.id)}
                    onChange={() => {
                      const next = new Set(ids);
                      next.has(t.id) ? next.delete(t.id) : next.add(t.id);
                      select(next);
                    }}
                  />
                  <span>
                    {t.title} · {t.artist}
                    <small>{t.file?.path || t.file?.name}</small>
                  </span>
                </label>
              )}
            </VirtualRows>
          </div>
          <div className="adjust">
            {Object.entries({
              title: tr("Название"),
              artist: tr("Исполнитель"),
              album: tr("Альбом"),
            }).map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  value={tags[k] || ""}
                  maxLength={256}
                  onChange={(e) => edit({ ...tags, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <button
            className="pill"
            disabled={!ids.size || !Object.keys(fields).length}
            onClick={() => save(false)}
          >
            {tr("Сохранить в Melo")} · {ids.size}
          </button>
        </>
      )}
    </details>
  );
}
export function PlaylistTools({
  lists,
  setLists,
  tracks,
  notify,
  group,
  update,
  folder,
  setFolder,
}) {
  async function load(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      if (f.size > 5000000) throw Error();
      const { ids, skipped } = matchPlaylist(await f.text(), tracks);
      if (ids.length)
        setLists((old) => [
          ...old,
          {
            key: crypto.randomUUID(),
            title: f.name.replace(/\.m3u8?$/i, ""),
            ids,
            folder,
          },
        ]);
      notify(
        tr("Треков · ") + ids.length + " · " + tr("Пропущено") + " " + skipped,
      );
    } catch {
      notify(tr("Ошибка импорта"));
    }
  }
  const folders = [...new Set(lists.map((l) => l.folder).filter(Boolean))];
  return (
    <div className="group-head">
      {!group ? (
        <>
          <label className="pill">
            ↑ M3U8
            <input type="file" accept=".m3u,.m3u8" onChange={load} />
          </label>
          {folders.length > 0 && (
            <select
              className="folder-field"
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
            >
              <option value="">{tr("Все папки")}</option>
              {folders.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          )}
        </>
      ) : (
        <>
          {!group.smart && (
            <>
              <input
                list="folders"
                maxLength={64}
                aria-label={tr("Папка плейлиста")}
                placeholder={tr("Папка плейлиста")}
                value={group.folder || ""}
                onChange={(e) => update({ folder: e.target.value })}
              />
              <datalist id="folders">
                {folders.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </datalist>
            </>
          )}
          <button
            className="pill"
            disabled={!group.items.length}
            onClick={() =>
              exportFile(
                new Blob([playlistFile(group.items)]),
                "Melo",
                "m3u8",
              ).catch(() => notify(tr("Не удалось обработать файл")))
            }
          >
            ↓ M3U8
          </button>
        </>
      )}
    </div>
  );
}
