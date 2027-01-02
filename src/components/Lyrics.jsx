import { lyricWindow, duet, translations, interlude } from "../verses";
import { lineFill } from "../experience";
import { tr } from "../i18n.js";
import React, { useEffect, useRef, useState } from "react";
import { useReadings } from "../readings";
import { lyricIndex } from "../music";
import { lookup, parseRecord } from "../lyricsApi";
import { ArrowUp, ArrowDown, Search } from "lucide-react";
const poem = [
  "Город медленно гаснет",
  "Тают крыши вдали",
  "Мы оставили на берегу",
  "Все тревоги свои",
  "Солнце тонет в волнах",
  "Небо цвета огня",
  "И на несколько тихих минут",
  "Этот мир для тебя",
  "За горизонтом свет",
  "За горизонтом мы",
  "Там, где кончается день",
  "Начинаются сны",
  "Слышишь, как дышит море?",
  "Как затихает прибой?",
  "Я останусь ещё немного",
  "Здесь, рядом с тобой",
].map((text, i) => ({ text, time: i * 4 }));
const Lyrics = React.memo(function Lyrics({
  track,
  time,
  seek,
  local,
  retry,
  manual,
  centered,
  remember,
  open,
  audio,
  playing,
  offset,
  sweep,
  layout,
}) {
  const cacheLyrics = React.useEffectEvent(remember);
  const [automatic, update] = useState(null);
  const result = track.selectedLyrics || automatic;
  const list = useRef();
  const [direction, setDirection] = useState(null);
  const manualScroll = useRef(false);
  useEffect(() => {
    if (!track.file || local || track.selectedLyrics) return;
    update(null);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14000);
    let live = true;
    lookup(track, controller.signal)
      .then((r) => {
        if (!live) return;
        const lines = parseRecord(r);
        if (lines.length || r?.plainLyrics) {
          cacheLyrics(
            lines.length
              ? { lines, id: r.id }
              : { plain: r.plainLyrics, id: r.id },
          );
          return;
        }
        update({
          error: r?.instrumental
            ? tr("Инструментальная композиция")
            : tr("Текст не найден"),
        });
      })
      .catch(() => {
        if (live) update({ error: tr("LRCLIB недоступен") });
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      live = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [
    track.id,
    track.title,
    track.artist,
    track.album,
    local,
    retry,
    track.selectedLyrics,
  ]);
  const demoLines = React.useMemo(
    () =>
      track.file
        ? null
        : poem.map((line) => ({ ...line, text: tr(line.text) })),
    [track],
  );
  const raw = track.selectedLyrics
    ? result.lines
    : local || (!track.file ? demoLines : result?.lines);

  const lines = React.useMemo(() => raw?.map(duet), [raw]);
  const translated = React.useMemo(
    () => translations(track.translation, lines),
    [track.translation, lines],
  );
  const dots = useRef();
  const readings = useReadings(
    lines,
    result?.plain,
    track.readingMode || "auto",
  );
  const delay = offset / 1000;
  const [active, setActive] = useState(-1);
  const limit = layout?.lineCount;
  const [browsing, setBrowsing] = useState(null);
  const plain = React.useMemo(
    () => result?.plain?.split(/\r?\n/),
    [result?.plain],
  );
  React.useLayoutEffect(() => {
    setBrowsing(null);
    manualScroll.current = false;
    setDirection(null);
  }, [lines, plain, limit]);
  const [first, last] = lyricWindow(
    lines?.length ?? plain?.length ?? 0,
    browsing ?? Math.max(active, 0),
    limit,
  );
  function rowVisibility(i) {
    return i < first || i >= last ? "" : undefined;
  }
  function followScroll(el) {
    if (!limit || !el.children.length) return;
    const mid = el.scrollTop + el.clientHeight * (centered ? 0.5 : 0.45);
    let lo = 0,
      hi = el.children.length - 1;
    while (lo < hi) {
      const index = (lo + hi) >> 1;
      const row = el.children[index];
      if (row.offsetTop + row.offsetHeight < mid) lo = index + 1;
      else hi = index;
    }
    setBrowsing(lo);
  }
  // Sample the media clock every frame. Only a line change needs a React render.
  React.useLayoutEffect(() => {
    if (!lines) return;
    let frame;
    const media = track.file ? audio.current : null;
    const row = list.current?.children[active];
    const words = lines[active]?.words;
    function sync() {
      const now = (media ? media.currentTime : time) - delay;
      const index = lyricIndex(lines, now);
      if (dots.current) {
        const hide = !interlude(lines, index, now);
        if (dots.current.hidden !== hide) dots.current.hidden = hide;
      }
      if (index !== active) setActive(index);
      else if (sweep && row && lines[active]) {
        const part = lineFill(
          lines[active],
          lines[active + 1],
          now,
          (media?.duration || track.duration) - delay,
        );
        row.style.setProperty("--sweep", part * 100 + "%");
      } else if (words && row) {
        words.forEach((word, i) => {
          const span = row.children[i];
          if (!span) return;
          const end = word.end ?? words[i + 1]?.time ?? Infinity;
          const state =
            now < word.time ? "waiting" : now < end ? "singing" : "sung";
          if (span.dataset.state !== state) span.dataset.state = state;
        });
      }
      if (media && playing) frame = requestAnimationFrame(sync);
    }
    sync();
    return () => cancelAnimationFrame(frame);
  }, [
    lines,
    active,
    playing,
    time,
    delay,
    audio,
    track.file,
    sweep,
    track.duration,
  ]);

  function resumeSync() {
    const el = list.current;
    const row = el?.children[Math.max(0, active)];
    if (!row) return;
    manualScroll.current = false;
    setBrowsing(null);
    setDirection(null);
    let top =
      row.offsetTop +
      row.offsetHeight / 2 -
      el.clientHeight * (centered ? 0.5 : 0.45);
    if (limit) {
      const [a, b] = lyricWindow(lines.length, active, limit);
      const head = el.children[a],
        tail = el.children[b - 1];
      const bottom = tail.offsetTop + tail.offsetHeight;
      if (bottom - head.offsetTop <= el.clientHeight)
        top = (head.offsetTop + bottom - el.clientHeight) / 2;
    }
    el.scrollTo({
      top,
      behavior:
        el.dataset.ready &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "smooth"
          : "instant",
    });
    el.dataset.ready = "1";
  }
  function checkPosition() {
    const el = list.current;
    const row = el?.children[Math.max(0, active)];
    if (!manualScroll.current || !row) return;
    if (limit) followScroll(el);
    const middle = row.offsetTop + row.offsetHeight / 2 - el.scrollTop;
    const edge = el.clientHeight * 0.1;
    const side = limit
      ? middle < el.clientHeight / 2
        ? "up"
        : "down"
      : middle < edge
        ? "up"
        : middle > el.clientHeight - edge
          ? "down"
          : null;
    setDirection(side);
    return side;
  }
  React.useLayoutEffect(() => {
    const el = list.current;
    if (!el || !lines) return;
    function refresh() {
      if (!checkPosition()) resumeSync();
    }
    refresh();
    let width = el.clientWidth,
      height = el.clientHeight;
    const resize = new ResizeObserver(() => {
      if (width !== el.clientWidth || height !== el.clientHeight) {
        width = el.clientWidth;
        height = el.clientHeight;
        refresh();
      }
    });
    resize.observe(el);
    return () => resize.disconnect();
  }, [active, lines, readings, centered, translated, layout]);
  function browse() {
    manualScroll.current = true;
  }
  if (lines)
    return (
      <div className="lyric-frame">
        <div
          ref={list}
          className="lyrics"
          onWheel={browse}
          onTouchMove={browse}
          onKeyDown={(e) => {
            if (
              [
                "PageUp",
                "PageDown",
                "Home",
                "End",
                "ArrowUp",
                "ArrowDown",
                "Tab",
              ].includes(e.key)
            )
              browse();
          }}
          onScroll={checkPosition}
        >
          {lines.map((line, i) => (
            <button
              key={i}
              data-outside={rowVisibility(i)}
              data-side={line.side}
              className={active === i ? "current" : ""}
              onClick={() => {
                setBrowsing(null);
                manualScroll.current = false;
                setDirection(null);
                if (i === active) resumeSync();
                seek(line.time + delay);
              }}
            >
              {active === i && sweep ? (
                <span className="lyric-sweep">{line.text}</span>
              ) : active === i && line.words?.length ? (
                line.words.map((word, j) => (
                  <span key={j} className="word">
                    {word.text}
                  </span>
                ))
              ) : (
                line.text
              )}
              {translated[i] && (
                <span className="reading">{translated[i]}</span>
              )}
              {readings?.[i] && <span className="reading">{readings[i]}</span>}
            </button>
          ))}
        </div>
        <div className="interlude" aria-hidden="true" hidden ref={dots}>
          <i />
          <i />
          <i />
        </div>
        {direction && (
          <button
            className={"sync-back pill " + direction}
            onClick={resumeSync}
          >
            {direction === "up" ? (
              <ArrowUp size={18} />
            ) : (
              <ArrowDown size={18} />
            )}
            {tr("Синхронизировать ")}
          </button>
        )}
      </div>
    );
  if (result?.plain)
    return (
      <div className="lyric-frame">
        <div
          className="lyrics plain"
          tabIndex={0}
          data-limited={!!limit}
          onScroll={(e) => followScroll(e.currentTarget)}
        >
          {plain.map((line, i) => (
            <div key={i} data-outside={rowVisibility(i)}>
              {line || " "}
              {translated[i] && (
                <span className="reading">{translated[i]}</span>
              )}
              {readings?.[i] && <span className="reading">{readings[i]}</span>}
            </div>
          ))}
        </div>
      </div>
    );
  return (
    <div className="m-auto text-center">
      <p>{result?.error || tr("Ищем текст в LRCLIB…")}</p>
      {result && (
        <div className="mt-5 flex flex-wrap gap-2 justify-center">
          <button className="pill" onClick={manual}>
            <Search size={18} />
            {tr("Найти вручную ")}
          </button>
          <button className="pill" onClick={open}>
            {tr("Выбрать .lrc ")}
          </button>
        </div>
      )}
    </div>
  );
});

export default Lyrics;
