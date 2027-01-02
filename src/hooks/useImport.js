import React from "react";
import { scanLibrary } from "../nativeImport";
import { tr } from "../i18n";
import { desktop, importNative } from "../desktop";
import { coverLookup, readTrack, trackId, parseLrc } from "../music";
import { mergeBatch } from "../libraryState";
export function useImport({
  restored,
  importing,
  collection,
  backups,
  tracks,
  track,
  store,
  setProgress,
  setFolders,
  choose,
  filter,
  search,
  collapse,
  tab,
  openCollection,
  notify,
  input,
  folder,
  lrc,
}) {
  const lyricTarget = React.useRef(null);
  async function add(files, fromFolder = false, targetId = null) {
    if (!restored || importing.current || collection || backups.busy)
      return notify(tr("Дождитесь завершения загрузки"));
    const items = Array.from(files);
    if (
      (items.length === 1 && /\.zip$/i.test(items[0].name)) ||
      items.some((f) => f.name.toLowerCase() === "melo.sqlite")
    ) {
      openCollection(items);
      return;
    }
    importing.current = true;
    setProgress(tr("Импорт музыки…"));
    try {
      await importFiles(items, fromFolder, targetId);
    } finally {
      importing.current = false;
      setProgress("");
    }
  }
  async function importFiles(files, fromFolder, targetId) {
    const all = Array.from(files),
      texts = all.filter((f) => /\.lrc$/i.test(f.name));
    const textFiles = new Set(texts);
    const songs = all.filter(
      (f) =>
        !textFiles.has(f) &&
        (f.type.startsWith("audio/") ||
          /\.(mp3|ogg|wav|flac|m4a|aac|opus)$/i.test(f.name)),
    );
    if (!songs.length && !texts.length)
      return notify(tr("Выберите аудиофайл или .lrc"));

    if (fromFolder && !songs.length)
      return notify(tr("В папке нет аудиофайлов"));
    const path = (f) => (fromFolder ? f.webkitRelativePath : f.name);
    const base = (f) =>
      path(f)
        .replace(/\.[^.]+$/, "")
        .toLowerCase();
    const findCover = coverLookup(all, fromFolder);
    const sidecars = new Map(texts.map((f) => [base(f), f]));
    const existing = new Map(tracks.map((t) => [t.id, t]));
    const seen = new Set();
    const added = [];
    const explicitLyrics = new Set();
    let skipped = 0;
    if (fromFolder)
      songs.sort((a, b) =>
        path(a).localeCompare(path(b), undefined, { numeric: true }),
      );
    for (const [i, file] of songs.entries()) {
      if (songs.length > 1)
        setProgress(tr("Импорт музыки · ") + (i + 1) + " / " + songs.length);
      const id = trackId(file);
      if (seen.has(id)) continue;
      seen.add(id);
      try {
        let t = existing.get(id) || {
          ...(await readTrack(file)),
          order: Date.now() + i,
        };
        if (!t.replayGain || !t.quality) {
          const { quality, replayGain } = await readTrack(file);
          t = { ...t, quality, replayGain };
        }
        const picture = findCover(file);
        if (picture && !t.edited) t = { ...t, cover: picture };
        const sidecar =
          sidecars.get(base(file)) ||
          (!fromFolder && songs.length === 1 && texts.length === 1
            ? texts[0]
            : null);
        if (sidecar && !(fromFolder && t.edited)) {
          const raw = await sidecar.text().catch(() => "");
          if (parseLrc(raw).length) {
            t = { ...t, lrc: raw, selectedLyrics: null };
            if (!fromFolder) explicitLyrics.add(id);
          } else skipped++;
          sidecars.delete(base(sidecar));
        }
        added.push(t);
      } catch {
        skipped++;
      }
    }
    if (!fromFolder && sidecars.size) {
      const byName = new Map();
      if (targetId == null)
        for (const t of tracks) {
          const name = base(t.file);
          byName.set(name, byName.has(name) ? null : t);
        }
      for (const file of sidecars.values()) {
        const t =
          targetId != null
            ? existing.get(targetId)
            : byName.has(base(file))
              ? byName.get(base(file))
              : !songs.length && texts.length === 1 && track.file
                ? track
                : null;
        const raw = await file.text();
        if (t && parseLrc(raw).length) {
          added.push({ ...t, lrc: raw, selectedLyrics: null });
          explicitLyrics.add(t.id);
        } else skipped++;
      }
    }
    if (skipped)
      notify(tr("Не удалось прочитать или сопоставить файлы · ") + skipped);
    else if (fromFolder) notify(tr("Треков в папке · ") + added.length);
    if (added.length) {
      const saved = await store.commit((current) =>
        mergeBatch(current, added, existing, explicitLyrics),
      );
      if (!saved.length || !songs.length) return;
      choose(saved[0]);
      filter(false);
      search("");
      collapse(false);
    }
    tab(false);
  }

  async function nativePick(source) {
    if (importing.current || !restored || collection || backups.busy) return;
    importing.current = true;
    try {
      const { first, summary, count } = await scanLibrary(
        source,
        tracks,
        store,
        setProgress,
        importNative,
      );
      setFolders(summary.folders);
      if (first && (source !== "refresh" || !tracks.length)) {
        choose(first);
        filter(false);
        search("");
        collapse(false);
        tab(false);
      }
      if (summary.skipped)
        notify(tr("Недоступных файлов или папок · ") + summary.skipped);
      else if (first || source === "refresh")
        notify(tr("Добавлено треков · ") + count);
    } catch (error) {
      console.error(error);
      notify(tr("Не удалось импортировать музыку"));
    } finally {
      setProgress("");
      importing.current = false;
    }
  }
  const open = () => (desktop ? nativePick("files") : input.current.click());

  const upload = (e) => {
    add(
      e.target.files,
      e.target === folder.current,
      e.target === lrc.current ? lyricTarget.current : null,
    ).catch(() => notify(tr("Ошибка чтения файла")));
    e.target.value = "";
  };
  const pickLrc = React.useCallback(() => {
    lyricTarget.current = track.id;
    lrc.current.click();
  }, [track.id]);
  const showLrc = () => (track.file ? pickLrc() : open());
  return { add, nativePick, open, upload, showLrc, pickLrc };
}
