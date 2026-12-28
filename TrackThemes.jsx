import React, { useState, useMemo } from "react";
import { tr } from "./i18n";
import { Art, Swatches, colors } from "./Explore";

export function TrackThemes({ tracks, track, saveVisual, design }) {
  const [id, pick] = useState("");
  const [query, search] = useState("");
  const [limit, show] = useState(50);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return tracks.filter((t) =>
      (t.title + " " + t.artist).toLowerCase().includes(q),
    );
  }, [tracks, query]);
  const target = useMemo(
    () => tracks.find((t) => t.id === id) || track,
    [tracks, id, track],
  );
  const visual = target.visual;
  const mode = visual?.mode || design.mode || "dark";
  const theme = visual?.theme || design.theme;
  const change = (patch) => saveVisual(target, { ...visual, ...patch });
  return (
    <section className="track-themes">
      <h2>{tr("Темы треков")}</h2>
      {!tracks.length ? (
        <p>{tr("Добавьте музыку, чтобы настроить темы треков")}</p>
      ) : (
        <>
          <input
            type="search"
            aria-label={tr("Найти трек")}
            placeholder={tr("Найти трек")}
            value={query}
            onChange={(e) => {
              search(e.target.value);
              show(50);
            }}
          />
          {query.trim() && (
            <div className="theme-results">
              {matches.slice(0, limit).map((t) => (
                <button
                  key={t.id}
                  aria-pressed={target.id === t.id}
                  onClick={() => {
                    pick(t.id);
                    search("");
                  }}
                >
                  <Art file={t.cover} />
                  <span>
                    {t.title} · {t.artist}
                  </span>
                  {t.visual && (
                    <i
                      style={{
                        background: colors[t.visual.theme || design.theme]?.[1],
                      }}
                    />
                  )}
                </button>
              ))}
              {!matches.length && <p>{tr("Ничего не найдено")}</p>}
              {matches.length > limit && (
                <button className="pill" onClick={() => show(limit + 50)}>
                  {tr("Показать ещё")}
                </button>
              )}
            </div>
          )}
          <div className="theme-target">
            <Art file={target.cover} />
            <div>
              <strong>{target.title}</strong>
              <small>
                {target.artist} · {visual ? tr("Своя тема") : tr("Общая тема")}
              </small>
            </div>
            {id && (
              <button className="pill" onClick={() => pick("")}>
                {tr("Текущий трек")}
              </button>
            )}
          </div>
          <Swatches theme={theme} choose={(theme) => change({ theme })} />
          <div className="chips">
            {["dark", "light"].map((m) => (
              <button
                key={m}
                className="pill"
                aria-pressed={m === mode}
                onClick={() => change({ mode: m })}
              >
                {m === "dark" ? tr("Тёмная") : tr("Светлая")}
              </button>
            ))}
            <button
              className="pill"
              disabled={!visual}
              onClick={() => saveVisual(target, null)}
            >
              {tr("Вернуть общую тему")}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
