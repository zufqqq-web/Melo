import { VerseTools } from "./VerseTools";
import { publicArt } from "../presence";
import { TrackTheme } from "./TrackThemes";
import { tr } from "../i18n.js";
import { mediaUrl, releaseUrl, isDiskFile } from "../desktop";
import React, { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  ImagePlus,
  Images,
  Trash2,
  Check,
  X,
  Heart,
  Clock3,
  FileText,
} from "lucide-react";
import { editableLyrics, editedLyrics, lyricStamp } from "../music";
import "../styles/studio.css";

function CoverOption({ item, choose }) {
  const img = useRef(null);
  useEffect(() => {
    const url = mediaUrl(item.cover);
    img.current.src = url;
    return () => releaseUrl(url);
  }, [item.cover]);
  return (
    <button
      type="button"
      className="cover-option"
      onClick={() => choose(item.cover)}
    >
      <img ref={img} loading="lazy" alt="" />
      <span className="min-w-0">
        <strong className="block truncate">{item.title}</strong>
        <small className="block truncate">
          {[item.artist, item.album].filter(Boolean).join(" · ")}
        </small>
      </span>
    </button>
  );
}

function CoverLibrary({ tracks, track, choose, close }) {
  const ref = useRef(null);
  const [query, search] = useState("");
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  const candidates = tracks.filter((t) => t.cover && t.id !== track.id);
  const matches = candidates.filter((t) =>
    [t.title, t.artist, t.album]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <dialog
      className="studio cover-library"
      ref={ref}
      aria-labelledby="covers-heading"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <div className="flex items-center gap-3">
        <Images className="accent" />
        <h2 id="covers-heading" className="flex-1">
          {tr("Обложки треков ")}
        </h2>
        <button
          type="button"
          className="icon"
          aria-label={tr("Закрыть обложки")}
          onClick={close}
        >
          <X />
        </button>
      </div>
      <input
        type="search"
        aria-label={tr("Поиск обложки")}
        placeholder={tr("Трек, исполнитель или альбом")}
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="cover-options">
        {matches.map((item) => (
          <CoverOption key={item.id} item={item} choose={choose} />
        ))}
        {!matches.length && (
          <p className="p-4 text-center">
            {candidates.length
              ? tr("Совпадений нет")
              : tr("У других треков пока нет обложек.")}
          </p>
        )}
      </div>
    </dialog>
  );
}

export default function Studio({
  design,
  track,
  tracks,
  initialOffset,
  isNew = false,
  position,
  save,
  close,
}) {
  const dialog = useRef(),
    image = useRef(),
    lrc = useRef(),
    editor = useRef();
  const [initial] = useState(() => ({
    title: track.title,
    artist: track.artist || "",
    album: track.album || "",
    discordImage: track.discordImage || "",
    cover: track.cover,
    motionCover: track.motionCover,
    translation: track.translation || "",
    favorite: !!track.favorite,
    readingMode: track.readingMode || "auto",
    offsetMs: initialOffset,
  }));
  const [draft, setDraft] = useState(initial);
  const [visual, setVisual] = useState(track.visual ?? null);
  const [original] = useState(() => editableLyrics(track));
  const [text, write] = useState(original);
  const [tab, show] = useState("info");
  const [url, preview] = useState("");
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [picking, pick] = useState(false);
  const update = (fields) => setDraft((d) => ({ ...d, ...fields }));
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    const u = draft.cover && mediaUrl(draft.cover);
    preview(u);
    return () => {
      if (u) releaseUrl(u);
    };
  }, [draft.cover]);
  async function picture(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    fail("");
    wait(true);
    try {
      if (["video/mp4", "video/webm"].includes(file.type)) {
        if (file.size > 32 * 1024 * 1024) throw Error();
        const video = document.createElement("video"),
          url = URL.createObjectURL(file);
        try {
          video.muted = true;
          video.src = url;
          await new Promise((resolve, reject) => {
            video.onloadeddata = resolve;
            video.onerror = reject;
          });
          const canvas = document.createElement("canvas");
          canvas.width = 720;
          canvas.height = Math.round(
            (720 * video.videoHeight) / video.videoWidth,
          );
          canvas
            .getContext("2d")
            .drawImage(video, 0, 0, canvas.width, canvas.height);
          const poster = await new Promise((r) =>
            canvas.toBlob(r, "image/webp"),
          );
          if (!poster) throw Error();
          update({ motionCover: file, cover: poster });
        } finally {
          URL.revokeObjectURL(url);
        }
        return;
      }
      if (
        !/^image\/(jpeg|png|webp|avif|gif|bmp)$/.test(file.type) ||
        file.size > 32 * 1024 * 1024
      )
        throw Error();
      const bitmap = await createImageBitmap(file);
      bitmap.close();
      update({ cover: file, motionCover: null });
    } catch {
      fail(tr("Выберите изображение, MP4 или WebM до 32 МБ."));
    } finally {
      wait(false);
    }
  }
  async function loadText(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 4000000) throw Error();
      write(await file.text());
      fail("");
    } catch {
      fail(tr("Не удалось прочитать текст. Выберите LRC или TXT до 4 МБ."));
    }
  }
  function stamp() {
    const area = editor.current;
    const start = text.lastIndexOf("\n", area.selectionStart - 1) + 1;
    const tag =
      "[" + lyricStamp(position() - Number(draft.offsetMs) / 1000) + "]";
    const next =
      text.slice(0, start) +
      tag +
      text.slice(start).replace(/^\[\d+:\d+(?:[.,]\d+)?\]/, "");
    write(next);
    requestAnimationFrame(() => {
      area.focus();
      const newline = next.indexOf("\n", start);
      const pos = newline < 0 ? next.length : newline + 1;
      area.setSelectionRange(pos, pos);
    });
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (draft.discordImage && !publicArt(draft.discordImage)) {
      show("info");
      fail(tr("Укажите ссылку HTTPS."));
      return;
    }
    if (!draft.title.trim()) {
      show("info");
      fail(tr("Укажите название трека."));
      return;
    }
    if (
      draft.offsetMs === "" ||
      !Number.isInteger(+draft.offsetMs) ||
      Math.abs(draft.offsetMs) > 10000
    ) {
      show("lyrics");
      fail(tr("Смещение должно быть от −10 000 до 10 000 мс."));
      return;
    }
    try {
      wait(true);
      const changes = text === original ? {} : editedLyrics(text);
      // A theme alone must not lock metadata against future folder scans.
      if (!isNew && text === original && draft === initial) {
        if (visual !== (track.visual ?? null)) await save({ visual });
        else close();
        return;
      }
      await save({
        ...draft,
        visual,
        title: draft.title.trim(),
        artist: draft.artist.trim(),
        album: draft.album.trim(),
        offsetMs: Number(draft.offsetMs),
        ...changes,
      });
    } catch (err) {
      fail(err.message || tr("Ошибка сохранения"));
      wait(false);
    }
  }
  return (
    <dialog
      className="studio"
      ref={dialog}
      aria-labelledby="studio-heading"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit} noValidate>
        <div className="flex items-center gap-3">
          <AudioLines className="accent" />
          <h2 className="flex-1" id="studio-heading">
            {tr("Студия треков ")}
          </h2>
          <button
            type="button"
            disabled={busy}
            className="icon"
            aria-label={tr("Закрыть")}
            onClick={close}
          >
            <X />
          </button>
        </div>
        <div className="tabs flex">
          {Object.entries({
            info: tr("Данные"),
            lyrics: tr("Текст и синхронизация"),
            theme: tr("Тема"),
          }).map(([key, label]) => (
            <button
              type="button"
              key={key}
              data-tab={key}
              className={tab === key ? "on" : ""}
              aria-pressed={tab === key}
              onClick={() => show(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <section className="studio-body">
          {tab === "info" ? (
            <>
              <div className="studio-info">
                <div>
                  <button
                    type="button"
                    onClick={() => image.current.click()}
                    className="studio-img"
                    aria-label={tr("Выбрать обложку")}
                  >
                    <img src={url || "/sunset.png"} alt={tr("Обложка")} />
                    <span>
                      <ImagePlus size={18} />
                      {tr("Обложка ")}
                    </span>
                  </button>
                  <input
                    type="file"
                    hidden
                    accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp,video/mp4,video/webm"
                    onChange={picture}
                    ref={image}
                  />
                  <button
                    type="button"
                    className="cover-borrow"
                    disabled={busy}
                    onClick={() => pick(true)}
                  >
                    <Images size={17} />
                    {tr("Из другого трека ")}
                  </button>
                  {draft.cover && (
                    <button
                      type="button"
                      className="studio-remove"
                      onClick={() => update({ cover: null, motionCover: null })}
                    >
                      <Trash2 size={15} />
                      {tr("Убрать ")}
                    </button>
                  )}
                </div>
                <div className="grid gap-3 min-w-0">
                  {Object.entries({
                    title: tr("Название"),
                    artist: tr("Исполнитель"),
                    album: tr("Альбом"),
                    discordImage: tr(
                      "Обложка Discord · публичная ссылка HTTPS",
                    ),
                  }).map(([key, label]) => (
                    <label key={key}>
                      {label}
                      <input
                        value={draft[key]}
                        maxLength={key === "discordImage" ? 256 : 300}
                        onChange={(e) => update({ [key]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="pill"
                aria-pressed={draft.favorite}
                onClick={() => update({ favorite: !draft.favorite })}
              >
                <Heart
                  size={16}
                  fill={draft.favorite ? "currentColor" : "none"}
                />
                {draft.favorite ? tr("В избранном") : tr("В избранное")}
              </button>
              <p>
                {tr(
                  "Изменения сохраняются в медиатеке и в новых ZIP-архивах. Оригинальный файл останется прежним. ",
                )}
              </p>
            </>
          ) : tab === "theme" ? (
            <TrackTheme
              design={design}
              visual={visual}
              setVisual={setVisual}
              title={draft.title}
              artist={draft.artist}
              cover={url || "/sunset.png"}
            />
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <input
                  hidden
                  type="file"
                  ref={lrc}
                  accept=".lrc,.txt"
                  onChange={loadText}
                />
                <button
                  type="button"
                  className="pill"
                  onClick={() => lrc.current.click()}
                >
                  <FileText size={16} />
                  {tr("LRC или TXT ")}
                </button>
                {position && (
                  <button type="button" className="pill" onClick={stamp}>
                    <Clock3 size={16} />
                    {tr("Вставить время ")}
                  </button>
                )}
              </div>
              <VerseTools {...{ text, draft, update, fail }} />
              <textarea
                aria-label={tr("Текст песни")}
                ref={editor}
                spellCheck={false}
                value={text}
                onChange={(e) => write(e.target.value)}
                placeholder={tr(
                  "Введите текст или вставьте строки с метками [00:12.000]",
                )}
              />
              <p>
                {tr(
                  "Вставьте метку в начало выбранной строки. Для пословной подсветки используйте <00:12.500> перед словом. Пустое поле вернёт автопоиск. ",
                )}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  {tr("Смещение, мс ")}
                  <input
                    type="number"
                    min="-10000"
                    max="10000"
                    value={draft.offsetMs}
                    onChange={(e) => update({ offsetMs: e.target.value })}
                  />
                </label>
                <label>
                  {tr("Произношение ")}
                  <select
                    value={draft.readingMode}
                    onChange={(e) => update({ readingMode: e.target.value })}
                  >
                    <option value="auto">{tr("Авто")}</option>
                    <option value="ja">{tr("Японский")}</option>
                    <option value="off">{tr("Выкл.")}</option>
                  </select>
                </label>
              </div>
            </>
          )}
        </section>
        {error && <p role="alert">{error}</p>}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            className="pill"
            disabled={busy}
            onClick={close}
          >
            {tr("Отмена ")}
          </button>
          <button className="pill studio-save" disabled={busy}>
            <Check size={18} />
            {tr("Сохранить ")}
          </button>
        </div>
      </form>
      {picking && (
        <CoverLibrary
          tracks={tracks}
          track={track}
          close={() => pick(false)}
          choose={(cover) => {
            update({
              motionCover: null,
              cover: isDiskFile(cover)
                ? cover
                : cover.slice(0, cover.size, cover.type),
            });
            fail("");
            pick(false);
          }}
        />
      )}
    </dialog>
  );
}
