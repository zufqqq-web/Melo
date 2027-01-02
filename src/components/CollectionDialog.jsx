import { tr, CollectionError } from "../i18n.js";
import { desktop, saveArchive } from "../desktop";
import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Download,
  FolderOpen,
  FileArchive,
  Library,
  Heart,
  Music2,
} from "lucide-react";

import "../styles/search.css";
import "../styles/collection.css";

export function CollectionDialog({ tracks, offsets, source, close, complete }) {
  const ref = useRef(),
    file = useRef(),
    folder = useRef(),
    archive = useRef();
  const [preview, show] = useState(null),
    [error, fail] = useState(""),
    [busy, status] = useState(""),
    [fav, filter] = useState(false);
  const selection = fav ? tracks.filter((t) => t.favorite) : tracks;
  const [replace, setReplace] = useState(false);
  const visible = replace ? preview?.allRows : preview?.rows;
  const [download, ready] = useState(null);
  useEffect(
    () => () => {
      if (download) URL.revokeObjectURL(download.url);
    },
    [download],
  );
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    if (source.length) inspect(source);
    return () => {
      el.close();
      archive.current?.close();
    };
  }, []);
  function message(e) {
    fail(
      e.name === "QuotaExceededError"
        ? tr("Недостаточно места в браузере")
        : e instanceof CollectionError
          ? e.message
          : tr(
              "Не удалось обработать коллекцию. Проверьте файлы и свободное место.",
            ),
    );
  }
  async function inspect(files) {
    status(tr("Читаем базу SQLite…"));
    fail("");
    try {
      const { openCollection } = await import("../collection");
      const pack = await openCollection(files, tracks);
      archive.current = pack;
      show(pack);
    } catch (e) {
      message(e);
    } finally {
      status("");
    }
  }
  function choose(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    if (files.length) inspect(files);
  }
  async function save() {
    fail("");
    status(tr("Готовим архив…"));
    try {
      const { exportCollection } = await import("../collection");
      const blob = await exportCollection(selection, offsets, (i, n) =>
        status(tr("Упаковка · ") + i + " / " + n),
      );
      ready({
        url: URL.createObjectURL(blob),
        size: (blob.size / 1048576).toFixed(1),
      });
    } catch (e) {
      message(e);
    } finally {
      status("");
    }
  }
  async function restore() {
    fail("");
    status(tr("Добавляем треки…"));
    try {
      const items = await preview.unpack(
        (i, n) => status(tr("Импорт · ") + i + " / " + n),
        replace,
      );
      await complete(items);
    } catch (e) {
      message(e);
      archive.current?.close();
      archive.current = null;
      show(null);
    } finally {
      status("");
    }
  }
  const size =
    (preview
      ? visible.reduce((n, r) => n + r.bytes, 0)
      : selection.reduce((n, t) => n + t.file.size, 0)) / 1048576;
  return (
    <dialog
      ref={ref}
      aria-labelledby="pack-title"
      className="finder pack"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) close();
      }}
    >
      <div className="finder-content">
        <div className="flex items-center gap-3">
          <Library className="accent" />
          <h2 id="pack-title" className="flex-1">
            {tr("Коллекция Melo ")}
          </h2>
          <button
            className="icon"
            disabled={!!busy}
            onClick={close}
            aria-label={tr("Закрыть")}
          >
            <X />
          </button>
        </div>
        {busy ? (
          <p role="status" className="py-8 text-center">
            {busy}
          </p>
        ) : download ? (
          <>
            <p>
              {tr(
                "Архив готов. После скачивания его можно открыть в Melo на другом устройстве. ",
              )}
            </p>
            <a
              className="pill primary"
              href={download.url}
              onClick={async (e) => {
                if (!desktop) return;
                e.preventDefault();
                const { href, download: name } = e.currentTarget;
                try {
                  status(tr("Сохраняем ZIP…"));
                  if (await saveArchive(href, name)) close();
                } catch (err) {
                  message(err);
                } finally {
                  status("");
                }
              }}
              download={
                "Melo-" + new Date().toISOString().slice(0, 10) + ".zip"
              }
            >
              <Download size={19} />
              {tr("Скачать ZIP · ")}
              {download.size}
              {tr(" МБ ")}
            </a>
          </>
        ) : preview ? (
          <>
            <p>
              {tr("Треков для импорта · ")}
              {visible.length}　{size.toFixed(1)}
              {tr(" МБ ")}
            </p>
            {preview.skipped > 0 && (
              <div className="text-sm">
                <p>
                  {tr("Уже в медиатеке · ")}
                  {preview.skipped}
                </p>
                <label className="flex items-start gap-3 mt-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replace}
                    onChange={(e) => setReplace(e.target.checked)}
                    style={{ accentColor: "var(--accent)" }}
                    className="mt-1 size-4 shrink-0"
                  />
                  {tr(
                    "Заменить данные, обложки, тексты, настройки и избранное у совпадающих треков. Аудио останется прежним. ",
                  )}
                </label>
              </div>
            )}
            <div className="overflow-auto">
              {visible.map((r) => (
                <div key={r.uid} className="flex items-center gap-3 py-2">
                  <Music2 size={18} />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate">{r.title}</b>
                    <small className="block truncate">{r.artist}</small>
                  </div>
                  {r.favorite === 1 && (
                    <Heart size={16} className="accent" fill="currentColor" />
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-3">
              <button className="pill" onClick={close}>
                {tr("Закрыть ")}
              </button>
              {visible.length > 0 && (
                <button className="pill primary" onClick={restore}>
                  {replace ? tr("Применить изменения") : tr("Добавить в Melo")}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="text-sm">
              {tr(
                "Откройте ZIP или распакованную папку с файлом melo.sqlite. Перед импортом вы увидите список треков. ",
              )}
            </p>
            <div className="flex gap-3">
              <input
                type="file"
                accept=".zip"
                ref={file}
                hidden
                onChange={choose}
              />
              <input
                type="file"
                webkitdirectory=""
                multiple
                hidden
                ref={folder}
                onChange={choose}
              />
              <button
                className="pill flex-1"
                onClick={() => file.current.click()}
              >
                <FileArchive size={20} />
                ZIP
              </button>
              <button
                className="pill flex-1"
                onClick={() => folder.current.click()}
              >
                <FolderOpen size={20} />
                {tr("Папка ")}
              </button>
            </div>
            <div className="pack-export">
              <h3>{tr("Экспорт коллекции")}</h3>
              <p className="text-sm">
                {tr(
                  "В архив войдут аудиофайлы, обложки, сохранённые тексты, избранное и настройки текста. ",
                )}
              </p>
              <div className="filters flex gap-2">
                <button aria-pressed={!fav} onClick={() => filter(false)}>
                  {tr("Все треки ")}
                </button>
                <button aria-pressed={fav} onClick={() => filter(true)}>
                  {tr("Избранное ")}
                </button>
              </div>
              <button
                disabled={!selection.length}
                className="pill primary"
                onClick={save}
              >
                <Download size={19} />
                {tr("Создать ZIP · ")}
                {selection.length}
                {tr(" шт. · ")}
                {size.toFixed(1)}
                {tr(" МБ аудио ")}
              </button>
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </dialog>
  );
}
