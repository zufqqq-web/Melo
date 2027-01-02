import { tr } from "../i18n.js";
import React, { useEffect, useRef, useState } from "react";
import {
  Search,
  X,
  AudioLines,
  ListMusic,
  FileText,
  Check,
  ChevronRight,
  LoaderCircle,
} from "lucide-react";
import { lyricId, searchLyrics, searchLyricsById } from "../lyricsApi";
import "../styles/search.css";

const types = {
  words: [AudioLines, "По словам"],
  lines: [ListMusic, "По строкам"],
  plain: [FileText, "Без синхронизации"],
};
function clock(seconds) {
  if (!Number.isFinite(seconds)) return "—";
  const n = Math.round(seconds);
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}

export default function LyricsSearch({ track, duration, close, choose }) {
  const dialog = useRef(null),
    pending = useRef(null);
  const [title, setTitle] = useState(track.title);
  const [artist, setArtist] = useState(track.artist || "");
  const [byId, setById] = useState(false);
  const [id, setId] = useState(String(track.selectedLyrics?.id ?? ""));
  const valid = byId ? !!lyricId(id) : !!title.trim();
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => {
      pending.current?.abort();
      el.close();
    };
  }, []);
  useEffect(() => {
    dialog.current.querySelector("input").select();
  }, [byId]);
  function switchMode(next) {
    if (byId === next) return;
    pending.current?.abort();
    pending.current = null;
    setLoading(false);
    setResults(null);
    setError("");
    setById(next);
  }
  async function submit(e) {
    e.preventDefault();
    if (!valid || loading) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const timer = setTimeout(() => controller.abort(), 15000);
    setError("");
    setResults(null);
    setLoading(true);
    setFilter("all");
    try {
      const hits = byId
        ? await searchLyricsById(id, controller.signal)
        : await searchLyrics(title, artist, controller.signal);
      if (pending.current !== controller) return;
      const diff = (hit) =>
        duration && hit.duration ? Math.abs(hit.duration - duration) : Infinity;
      const rank = { words: 0, lines: 1, plain: 2 };
      hits.sort(
        (a, b) =>
          Number(diff(b) <= 3) - Number(diff(a) <= 3) ||
          rank[a.type] - rank[b.type] ||
          diff(a) - diff(b),
      );
      setResults(hits);
    } catch (err) {
      if (pending.current === controller)
        setError(
          err.message === "rate-limit"
            ? tr("Слишком много запросов. Повторите поиск чуть позже.")
            : err.message === "no-lyrics"
              ? tr("Запись найдена, но в ней нет текста.")
              : tr(
                  "Не удалось связаться с LRCLIB. Проверьте соединение и повторите поиск.",
                ),
        );
    } finally {
      clearTimeout(timer);
      if (pending.current === controller) setLoading(false);
    }
  }
  const visible = results?.filter(
    (hit) => filter === "all" || hit.type === filter,
  );
  return (
    <dialog
      className="finder"
      ref={dialog}
      aria-labelledby="finder-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="finder-content">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="finder-title">{tr("Поиск в LRCLIB")}</h2>
            <p className="text-sm mt-1">
              {tr("Длительность трека · ")}
              {clock(duration)}
            </p>
          </div>
          <button className="icon" aria-label={tr("Закрыть")} onClick={close}>
            <X />
          </button>
        </div>
        <div
          className="filters flex gap-2"
          role="group"
          aria-label={tr("Способ поиска")}
        >
          <button aria-pressed={!byId} onClick={() => switchMode(false)}>
            {tr("По названию ")}
          </button>
          <button aria-pressed={byId} onClick={() => switchMode(true)}>
            {tr("По ID ")}
          </button>
        </div>
        <form onSubmit={submit}>
          {byId ? (
            <label className="col-span-2">
              {tr("ID записи LRCLIB ")}
              <input
                required
                inputMode="numeric"
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder={tr("Например, 123456")}
              />
            </label>
          ) : (
            <>
              <label>
                {tr("Название трека ")}
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={tr("Введите название")}
                />
              </label>
              <label>
                {tr("Исполнитель ")}
                <input
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  placeholder={tr("Необязательно")}
                />
              </label>
            </>
          )}
          <button className="pill" disabled={!valid || loading}>
            {loading ? (
              <LoaderCircle size={19} className="animate-spin" />
            ) : (
              <Search size={19} />
            )}
            {tr("Найти ")}
          </button>
        </form>
        <div aria-live="polite" className="finder-status">
          {error ||
            (loading
              ? tr("Ищем тексты…")
              : results === null
                ? byId
                  ? tr("Введите номер записи LRCLIB. Можно со знаком #.")
                  : tr(
                      "Уточните название и исполнителя или ищите только по названию.",
                    )
                : !results.length
                  ? byId
                    ? tr("Запись с таким ID не найдена. Проверьте номер.")
                    : tr(
                        "Текстов не найдено. Попробуйте убрать исполнителя или уточнение в скобках.",
                      )
                  : null)}
        </div>
        {results?.length > 0 && (
          <>
            {!byId && (
              <div className="filters flex gap-2 flex-wrap">
                {["all", ...Object.keys(types)].map((key) => {
                  const count =
                    key === "all"
                      ? results.length
                      : results.filter((hit) => hit.type === key).length;
                  return (
                    count > 0 && (
                      <button
                        key={key}
                        aria-pressed={filter === key}
                        onClick={() => setFilter(key)}
                      >
                        {key === "all" ? tr("Все") : tr(types[key][1])} ·{" "}
                        {count}
                      </button>
                    )
                  );
                })}
              </div>
            )}
            <div
              className="matches"
              key={filter}
              aria-label={tr("Найденные тексты")}
            >
              {visible.map((hit) => {
                const [Glyph, label] = types[hit.type];
                const selected = hit.id === track.selectedLyrics?.id;
                return (
                  <button
                    key={hit.id}
                    className="match"
                    onClick={() => choose(hit)}
                    aria-pressed={selected}
                  >
                    <span className="match-icon">
                      <Glyph size={22} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-2">
                        <strong>{hit.title}</strong>
                        <span className="tabular-nums text-sm">
                          {clock(hit.duration)}
                        </span>
                      </span>
                      <span className="artist">
                        {[hit.artist, hit.album].filter(Boolean).join(" · ")}
                      </span>
                      <span className={"sync sync-" + hit.type}>
                        {tr(label)}
                      </span>
                      <span className="ml-2 text-xs tabular-nums">
                        ID {hit.id}
                      </span>
                    </span>
                    {selected ? (
                      <Check size={18} />
                    ) : (
                      <ChevronRight size={18} />
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
