import {
  desktop,
  windowsDesktop,
  updateMelo,
  mediaUrl,
  releaseUrl,
  restoreSources,
  forgetAudio,
  importNative,
  loadPreferences,
  savePreferences,
} from "./desktop";

import { coverLookup, droppedFiles, lyricIndex } from "./music";
import { version } from "./package.json";

import { useReadings } from "./readings";
import { coverTheme } from "./theme";
import React, { useEffect, useRef, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { getMany, keys, set, setMany, del } from "idb-keyval";
import {
  AudioLines,
  Info,
  X,
  ArrowUp,
  ArrowDown,
  Scan,
  TextAlignCenter,
  PanelsTopLeft,
  Pencil,
  FolderOpen,
  Library,
  Languages,
  Timer,
  Minus,
  RotateCcw,
  Plus,
  Maximize,
  Minimize,
  Heart,
  Shuffle,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Volume2,
  VolumeX,
  ListMusic,
  Mic2,
  Ellipsis,
  FileText,
  RefreshCw,
  Trash2,
  ChevronDown,
  Music2,
  Search,
} from "lucide-react";
import { readTrack, trackId, lookup, parseLrc, parseRecord } from "./music";
import "./fonts/google-sans.css";
import "./style.css";
import {
  LibraryBig,
  Palette,
  SlidersVertical,
  PictureInPicture2,
  ListPlus,
  Expand,
} from "lucide-react";
import { LibraryView, Sheet, Design, Equalizer, appearance } from "./Explore";
import { useStored, useListening, useEqualizer, useMini } from "./usePlayer";
import { queueFor } from "./listening";

const Studio = React.lazy(() => import("./Studio"));
const LyricsSearch = React.lazy(() => import("./LyricsSearch"));
const CollectionDialog = React.lazy(() =>
  import("./CollectionDialog").then((m) => ({ default: m.CollectionDialog })),
);

const demo = {
  id: "demo",
  title: "За горизонтом",
  artist: "Melo",
  duration: 64,
};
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
const clock = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
function Icon({
  icon: I,
  label,
  onClick,
  size = 22,
  cls = "",
  fill = false,
  ...props
}) {
  return (
    <button
      title={label}
      aria-label={label}
      onClick={onClick}
      className={"icon " + cls}
      {...props}
    >
      <I size={size} fill={fill ? "currentColor" : "none"} />
    </button>
  );
}
function useURL(blob) {
  const [url, change] = useState();
  useEffect(() => {
    const u = blob && mediaUrl(blob);
    change(u);
    return () => {
      if (u) releaseUrl(u);
    };
  }, [blob]);
  return url;
}
function Row({ item, active, choose, remove, edit, addTo }) {
  const cover = useURL(item.cover);
  return (
    <div
      className={"row flex items-center gap-3 " + (active ? "selected" : "")}
    >
      <button
        className="flex flex-1 min-w-0 items-center gap-3 text-left"
        onClick={choose}
      >
        {cover ? (
          <img
            loading="lazy"
            src={cover}
            className="size-12 rounded-xl object-cover"
          />
        ) : (
          <Music2 />
        )}
        <span className="min-w-0">
          <b className="block truncate">{item.title}</b>
          <small className="block truncate">
            {item.artist || "Неизвестный исполнитель"}
          </small>
        </span>
      </button>
      <small>{item.duration ? clock(item.duration) : ""}</small>
      <Icon
        icon={ListPlus}
        label="Добавить в плейлист"
        size={18}
        onClick={addTo}
      />
      <Icon icon={Pencil} label="Редактировать трек" onClick={edit} size={17} />
      <Icon
        icon={Trash2}
        label="Удалить из медиатеки"
        onClick={remove}
        size={18}
      />
    </div>
  );
}

function Offset({ value, change }) {
  const adjust = (ms) => change(Math.max(-10000, Math.min(10000, ms)));
  return (
    <div className="offset">
      <div className="flex items-center justify-between">
        <span>Смещение текста</span>
        <output>
          {value > 0 ? "+" : ""}
          {value} мс
        </output>
        <Icon
          size={17}
          icon={RotateCcw}
          label="Сбросить смещение"
          onClick={() => adjust(0)}
        />
      </div>
      <div className="flex items-center gap-2">
        <Icon
          size={18}
          icon={Minus}
          label="Раньше на 50 мс"
          onClick={() => adjust(value - 50)}
        />
        <input
          aria-label="Смещение текста"
          type="range"
          min="-10000"
          max="10000"
          step="50"
          value={value}
          style={{ "--p": (value + 10000) / 200 + "%" }}
          onChange={(e) => adjust(+e.target.value)}
        />
        <Icon
          size={18}
          icon={Plus}
          label="Позже на 50 мс"
          onClick={() => adjust(value + 50)}
        />
      </div>
      <div className="flex justify-between text-xs opacity-75">
        <span>Раньше</span>
        <span>Позже</span>
      </div>
    </div>
  );
}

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
            ? "Инструментальная композиция"
            : "Текст не найден",
        });
      })
      .catch(() => {
        if (live) update({ error: "LRCLIB недоступен" });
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
  const lines = track.selectedLyrics
    ? result.lines
    : local || (!track.file ? poem : result?.lines);

  const readings = useReadings(
    lines,
    result?.plain,
    track.readingMode || "auto",
  );
  const delay = offset / 1000;
  const [active, setActive] = useState(-1);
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
      if (index !== active) setActive(index);
      else if (words && row) {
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
  }, [lines, active, playing, time, delay, audio, track.file]);

  function resumeSync() {
    const el = list.current;
    const row = el?.children[Math.max(0, active)];
    if (!row) return;
    manualScroll.current = false;
    setDirection(null);
    el.scrollTo({
      top:
        row.offsetTop +
        row.offsetHeight / 2 -
        el.clientHeight * (centered ? 0.5 : 0.45),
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
    const row = el?.children[active];
    if (!manualScroll.current || !row) return;
    const middle = row.offsetTop + row.offsetHeight / 2 - el.scrollTop;
    const edge = el.clientHeight * 0.1;
    const side =
      middle < edge ? "up" : middle > el.clientHeight - edge ? "down" : null;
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
  }, [active, lines, readings, centered]);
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
              className={active === i ? "current" : ""}
              onClick={() => {
                manualScroll.current = false;
                setDirection(null);
                if (i === active) resumeSync();
                seek(line.time + delay);
              }}
            >
              {active === i && line.words?.length
                ? line.words.map((word, j) => (
                    <span key={j} className="word">
                      {word.text}
                    </span>
                  ))
                : line.text}
              {readings?.[i] && <span className="reading">{readings[i]}</span>}
            </button>
          ))}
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
            Синхронизировать
          </button>
        )}
      </div>
    );
  if (result?.plain)
    return (
      <div className="lyric-frame">
        <div className="lyrics plain">
          {result.plain.split(/\r?\n/).map((line, i) => (
            <div key={i}>
              {line || " "}
              {readings?.[i] && <span className="reading">{readings[i]}</span>}
            </div>
          ))}
        </div>
      </div>
    );
  return (
    <div className="m-auto text-center">
      <p>{result?.error || "Ищем текст в LRCLIB…"}</p>
      {result && (
        <div className="mt-5 flex flex-wrap gap-2 justify-center">
          <button className="pill" onClick={manual}>
            <Search size={18} />
            Найти вручную
          </button>
          <button className="pill" onClick={open}>
            Выбрать .lrc
          </button>
        </div>
      )}
    </div>
  );
});
function Backdrop({ cover }) {
  const [layers, setLayers] = useState([cover]);
  useEffect(() => {
    setLayers((old) =>
      old.at(-1) === cover
        ? old
        : [...old.filter((x) => x !== cover).slice(-2), cover],
    );
    const timer = setTimeout(() => setLayers([cover]), 1050);
    return () => clearTimeout(timer);
  }, [cover]);
  return (
    <div className="wash" aria-hidden="true">
      {layers.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          className={i === layers.length - 1 ? "visible-layer" : ""}
        />
      ))}
    </div>
  );
}
// Stable event handler so the library need not redraw on each playback tick.
function useCurrentCallback(fn) {
  const callback = useRef(fn);
  React.useLayoutEffect(() => {
    callback.current = fn;
  });
  return React.useCallback((...args) => callback.current(...args), []);
}
function App() {
  const audio = useRef(),
    folder = useRef(),
    input = useRef(),
    lrc = useRef();
  const [tracks, library] = useState([]),
    [id, select] = useState("demo");
  const track = useMemo(
    () => tracks.find((t) => t.id === id) || demo,
    [tracks, id],
  );
  const about = useRef(null);
  const cover = useURL(track.cover) || "/sunset.png";
  const [studio, editTrack] = useState(null);
  const editing = useMemo(
    () => studio && tracks.find((t) => t.id === studio),
    [tracks, studio],
  );
  const [mode, setMode] = useState(0);
  const focus = mode !== 0;
  const [theme, setTheme] = useState({});
  function applyCover(event) {
    const image = event.currentTarget;
    if (cover === "/sunset.png") return setTheme({});
    try {
      setTheme(coverTheme(image));
    } catch {
      setTheme({});
    }
  }
  const [time, tick] = useState(18),
    [playing, play] = useState(false),
    [duration, length] = useState(64);
  const [queue, tab] = useState(false),
    [menu, show] = useState(false),
    [query, search] = useState("");

  const [preferences] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("melo.preferences")) || {};
    } catch {
      return {};
    }
  });
  const [restored, markRestored] = useState(false);
  const [folders, setFolders] = useState([]);
  const [volume, level] = useState(preferences.volume ?? 0.72),
    [repeat, loop] = useState(preferences.repeat ?? 0),
    [random, mix] = useState(preferences.random ?? false);
  useEffect(() => {
    try {
      localStorage.setItem(
        "melo.preferences",
        JSON.stringify({
          volume,
          repeat,
          random,
          current: track.file ? track.id : preferences.current,
        }),
      );
    } catch {}
  }, [volume, repeat, random, track.id]);

  const [small, collapse] = useState(false),
    [full, expand] = useState(false),
    [retry, reload] = useState(0);
  const [msg, notify] = useState(""),
    [drag, hover] = useState(false),
    [fav, filter] = useState(false);
  const local = useMemo(
    () => (track.lrc ? parseLrc(track.lrc) : null),
    [track.lrc],
  );

  const [sheet, openSheet] = useState(null);
  const [lists, setLists] = useStored("playlists", [], notify);
  const [design, setDesign] = useStored(
    "design",
    { theme: "cover", scale: 100, align: "" },
    notify,
  );
  const [eq, setEq, activate] = useEqualizer(audio, notify);
  const [mini, toggleMini] = useMini(notify);
  const log = useListening(audio, track, notify);
  const [scope, setScope] = useState(null);
  const activeList = lists.find((l) => l.key === scope?.key);
  const ids = activeList?.ids ?? (scope?.playlist ? null : scope?.ids);
  const sequence = useMemo(() => queueFor(tracks, ids), [tracks, ids]);
  const scoped = sequence !== tracks && sequence.includes(track);
  const order = scoped ? sequence : tracks;
  const scopeTitle = activeList?.title || scope?.title;
  const closeSheet = () => openSheet(null);
  const launch = useCurrentCallback((song, group) => {
    setScope(
      group
        ? {
            key: group.key,
            title: group.title,
            playlist: !!group.ids,
            ids: group.items.map((t) => t.id),
          }
        : null,
    );
    search("");
    filter(false);
    tab(true);
    closeSheet();
    choose(song);
  });

  const [collection, openCollection] = useState(null);
  const [searchTrack, setSearchTrack] = useState(null);
  const manual = React.useCallback(() => setSearchTrack(track.id), [track.id]);
  useEffect(() => setSearchTrack(null), [track.id]);
  const [editingOffset, editOffset] = useState(false);
  const [offsets, setOffsets] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("melo.offsets")) || {};
    } catch {
      return {};
    }
  });
  const offset = offsets[track.id] ?? track.offsetMs ?? 0;
  function changeOffset(ms, key = track.id) {
    storeOffsets({ ...offsets, [key]: ms });
  }
  function storeOffsets(next) {
    setOffsets(next);
    try {
      localStorage.setItem("melo.offsets", JSON.stringify(next));
    } catch {
      notify("Смещение действует до перезагрузки");
    }
  }
  useEffect(() => {
    if (!desktop || !restored) return;
    savePreferences({
      volume,
      repeat,
      random,
      current: id,
      offsets,
      favorites: tracks.filter((t) => t.favorite).map((t) => t.id),
    }).catch(() => notify("Не удалось сохранить настройки Melo"));
  }, [restored, volume, repeat, random, id, tracks, offsets]);
  const auto = useRef(false);
  const save = (t) =>
    set(t.id, t).catch(() => notify("Не удалось сохранить трек в браузере"));
  useEffect(() => {
    Promise.all([
      keys().then(getMany),
      loadPreferences().catch(() => null),
      restoreSources().catch(() => {
        notify("Не удалось восстановить доступ к папкам");
        return [];
      }),
    ])
      .then(([items, settings, roots]) => {
        if (settings) {
          level(settings.volume);
          loop(settings.repeat);
          mix(settings.random);
          setOffsets(settings.offsets);
          const favorites = new Set(settings.favorites);
          for (const t of items) if (t) t.favorite = favorites.has(t.id);
        }
        markRestored(true);
        setFolders(roots);
        const saved = items
          .filter((t) => t?.file)
          .sort((a, b) => a.order - b.order);
        if (saved.length) {
          library(saved);
          select(
            saved.find(
              (t) => t.id === (settings?.current ?? preferences.current),
            )?.id || saved[0].id,
          );
        }
      })
      .catch(() => notify("Хранилище браузера недоступно"));
    const change = () => expand(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  useEffect(() => {
    if (msg) {
      const timer = setTimeout(() => notify(""), 3500);
      return () => clearTimeout(timer);
    }
  }, [msg]);
  useEffect(() => {
    audio.current.volume = volume;
  }, [volume]);
  const start = React.useCallback(() => {
    audio.current.play().catch((e) => {
      if (e.name !== "AbortError") notify("Не удалось воспроизвести файл");
    });
  }, []);
  React.useLayoutEffect(() => {
    const a = audio.current;
    play(false);
    tick(track.file ? 0 : 18);
    length(track.duration);
    if (!track.file) return;
    const url = mediaUrl(track.file);
    a.src = url;
    if (auto.current) start();
    auto.current = false;
    return () => {
      a.pause();
      a.removeAttribute("src");
      a.load();
      releaseUrl(url);
    };
  }, [track.id]);
  useEffect(() => {
    if (track.file || !playing) return;
    const timer = setInterval(() => tick((v) => Math.min(64, v + 0.1)), 100);
    return () => clearInterval(timer);
  }, [playing, track.id]);
  useEffect(() => {
    if (!track.file && time >= 64) {
      tick(0);
      if (!repeat) play(false);
    }
  }, [time]);
  const playButton = useRef(null);
  const pulse = useRef(null);
  const toggle = React.useCallback(() => {
    if (!track.file) play(!playing);
    else if (audio.current.paused) start();
    else audio.current.pause();
    const button = playButton.current;
    if (
      button &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const from = button.offsetWidth;
      pulse.current?.cancel();
      const width = button.offsetWidth;
      pulse.current = button.animate(
        [
          { width: from + "px", easing: "cubic-bezier(.2,0,.2,1)" },
          {
            width: Math.round(width * 1.32) + "px",
            offset: 0.36,
            easing: "cubic-bezier(.3,0,.15,1)",
          },
          { width: width + "px" },
        ],
        { duration: 430 },
      );
    }
  }, [track.file, playing, start]);
  const seek = React.useCallback(
    (v) => {
      v = Math.max(0, Math.min(duration, v));
      if (track.file) audio.current.currentTime = v;
      tick(v);
    },
    [duration, track.file],
  );
  const choose = React.useCallback(
    (t) => {
      if (t.id === id) {
        seek(0);
        if (!playing) toggle();
      } else {
        auto.current = true;
        select(t.id);
      }
    },
    [id, playing, seek, toggle],
  );
  function step(dir, ended = false) {
    if (!track.file) {
      seek(dir < 0 ? 0 : Math.min(time + 8, 64));
      return;
    }
    const n = order.length,
      i = order.indexOf(track);
    if (ended && repeat === 2) {
      seek(0);
      start();
      return;
    }
    if (dir < 0 && time > 3) {
      seek(0);
      return;
    }
    if (ended && !repeat && !random && i === n - 1) {
      play(false);
      seek(0);
      return;
    }
    const delta =
      random && n > 1 ? 1 + Math.floor(Math.random() * (n - 1)) : dir;
    if (ended && n === 1) {
      seek(0);
      start();
      return;
    }
    choose(order[(i + delta + n) % n]);
  }
  useEffect(() => {
    function key(e) {
      if (document.querySelector("dialog[open]")) return;
      if (e.code === "Space") {
        if (
          e.defaultPrevented ||
          e.isComposing ||
          e.ctrlKey ||
          e.altKey ||
          e.metaKey ||
          e.target.isContentEditable ||
          e.target.matches('textarea, select, input:not([type="range"])')
        )
          return;
        e.preventDefault();
        if (!e.repeat) toggle();
        return;
      }
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") {
        if (mini) {
          toggleMini();
          return;
        }
        if (focus) {
          setMode(0);
          return;
        }
        show(false);
        editOffset(false);
        collapse(false);
      }
      if (["INPUT", "BUTTON"].includes(e.target.tagName)) return;
      if (e.key === "ArrowRight") seek(time + 5);
      if (e.key === "ArrowLeft") seek(time - 5);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function patch(t, data) {
    const next = { ...t, ...data };
    save(next);
    library((old) => old.map((x) => (x.id === t.id ? next : x)));
  }
  const rememberLyrics = React.useCallback(
    (selectedLyrics) => patch(track, { selectedLyrics }),
    [track],
  );

  const [progress, setProgress] = useState("");
  const importing = useRef(false);
  const [updating, setUpdating] = useState("");
  const [onlineUpdates, setOnlineUpdates] = useState(false);
  useEffect(() => {
    if (!windowsDesktop) return;
    updateMelo(false, true)
      .then((message) => {
        setOnlineUpdates(message !== null);
        if (message) notify(message);
      })
      .catch(() => setOnlineUpdates(true));
  }, []);

  async function runUpdate(file) {
    show(false);
    if (importing.current) return notify("Дождитесь завершения импорта");
    if (updating) return;
    setUpdating(file ? "Проверка пакета Melo…" : "Обновление Melo…");
    try {
      notify(await updateMelo(file));
    } catch (error) {
      notify(String(error));
    } finally {
      setUpdating("");
    }
  }
  async function add(files, fromFolder = false) {
    const items = Array.from(files);
    if (
      (items.length === 1 && /\.zip$/i.test(items[0].name)) ||
      items.some((f) => f.name.toLowerCase() === "melo.sqlite")
    ) {
      openCollection(items);
      return;
    }
    if (importing.current) return notify("Дождитесь завершения импорта");
    importing.current = true;
    try {
      await importFiles(items, fromFolder);
    } finally {
      importing.current = false;
      setProgress("");
    }
  }
  async function importFiles(files, fromFolder) {
    const all = Array.from(files),
      texts = all.filter((f) => /\.lrc$/i.test(f.name));
    const songs = all.filter(
      (f) =>
        !texts.includes(f) &&
        (f.type.startsWith("audio/") ||
          /\.(mp3|ogg|wav|flac|m4a|aac|opus)$/i.test(f.name)),
    );
    if (!songs.length && !texts.length)
      return notify("Выберите аудиофайл или .lrc");

    if (fromFolder && !songs.length) return notify("В папке нет аудиофайлов");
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
    let skipped = 0;
    if (fromFolder)
      songs.sort((a, b) =>
        path(a).localeCompare(path(b), undefined, { numeric: true }),
      );
    for (const [i, file] of songs.entries()) {
      if (songs.length > 1)
        setProgress("Импорт музыки · " + (i + 1) + " / " + songs.length);
      const id = trackId(file);
      if (seen.has(id)) continue;
      seen.add(id);
      try {
        let t = existing.get(id) || {
          ...(await readTrack(file)),
          order: Date.now() + i,
        };
        const picture = findCover(file);
        if (picture && !t.edited) t = { ...t, cover: picture };
        const sidecar =
          sidecars.get(base(file)) ||
          (!fromFolder && songs.length === 1 && texts.length === 1
            ? texts[0]
            : null);
        if (sidecar && !(fromFolder && t.edited)) {
          const raw = await sidecar.text().catch(() => "");
          if (parseLrc(raw).length)
            t = { ...t, lrc: raw, selectedLyrics: null };
          else skipped++;
          sidecars.delete(base(sidecar));
        }
        added.push(t);
      } catch {
        skipped++;
      }
    }
    if (!fromFolder)
      for (const file of sidecars.values()) {
        const t =
          tracks.find((x) => base(x.file) === base(file)) ||
          (!songs.length && texts.length === 1 && track.file ? track : null);
        const raw = await file.text();
        if (t && parseLrc(raw).length)
          patch(t, { lrc: raw, selectedLyrics: null });
        else skipped++;
      }
    if (skipped)
      notify("Не удалось прочитать или сопоставить файлы · " + skipped);
    else if (fromFolder) notify("Треков в папке · " + added.length);
    if (added.length) {
      added.forEach(save);
      library((old) => [...old.filter((x) => !seen.has(x.id)), ...added]);
      setScope(null);
      choose(added[0]);
      filter(false);
      search("");
      collapse(false);
    }
    tab(false);
  }
  const remove = React.useCallback(
    (t) => {
      const rest = tracks.filter((x) => x !== t);
      library(rest);
      setLists((old) =>
        old.map((l) => ({ ...l, ids: l.ids.filter((id) => id !== t.id) })),
      );
      forgetAudio(t.file).catch(() =>
        notify("Не удалось обновить список файлов"),
      );
      del(t.id).catch(() => notify("Ошибка удаления"));
      if (t === track) select(rest[0]?.id || "demo");
    },
    [tracks, track],
  );
  const rows = useMemo(() => {
    if (!queue || focus) return null;
    const needle = query.toLowerCase();
    return order
      .filter(
        (t) =>
          (!fav || t.favorite) &&
          (!needle ||
            (t.artist + " " + t.album + " " + t.title)
              .toLowerCase()
              .includes(needle)),
      )
      .map((t) => (
        <Row
          key={t.id}
          item={t}
          active={t === track}
          choose={() => choose(t)}
          addTo={() => openSheet({ type: "library", initial: t })}
          edit={() => editTrack(t.id)}
          remove={() => remove(t)}
        />
      ));
  }, [queue, focus, order, query, fav, track, choose, remove]);

  async function nativePick(source) {
    if (importing.current) return;
    importing.current = true;
    const existing = new Map(tracks.map((t) => [t.id, t]));
    const startOrder = Date.now();
    let first,
      count = 0;
    const writes = [];
    try {
      setProgress(
        source === "refresh" ? "Обновляем папки…" : "Выберите музыку…",
      );
      const summary = await importNative(source, (batch, done, total) => {
        setProgress("Чтение треков · " + done + " / " + total);
        const added = batch.map((item) => {
          const old = existing.get(item.id);
          if (old)
            return {
              ...old,
              file: item.file,
              duration: item.duration || old.duration,
              ...(!old.edited
                ? {
                    title: item.title,
                    artist: item.artist,
                    album: item.album,
                    cover: item.cover,
                    lrc: item.lrc || old.lrc,
                  }
                : {}),
            };
          return { ...item, order: startOrder + count++ };
        });
        if (!added.length) return;
        const updates = new Map(added.map((t) => [t.id, t]));
        library((old) => [
          ...old.map((t) => updates.get(t.id) || t),
          ...added.filter((t) => !existing.has(t.id)),
        ]);
        writes.push(setMany(added.map((t) => [t.id, t])).catch(() => false));
        if (!first) {
          first = added[0];
          if (source !== "refresh" || !tracks.length) {
            setScope(null);
            choose(first);
            filter(false);
            search("");
            collapse(false);
            tab(false);
          }
        }
      });
      setFolders(summary.folders);
      if ((await Promise.all(writes)).includes(false))
        throw Error("IndexedDB write failed");
      if (summary.skipped)
        notify("Недоступных файлов или папок · " + summary.skipped);
      else if (first || source === "refresh")
        notify("Добавлено треков · " + count);
    } catch (error) {
      console.error(error);
      notify("Не удалось импортировать музыку");
    } finally {
      setProgress("");
      importing.current = false;
    }
  }
  const open = () => (desktop ? nativePick("files") : input.current.click());

  const upload = (e) => {
    add(e.target.files, e.target === folder.current).catch(() =>
      notify("Ошибка чтения файла"),
    );
    e.target.value = "";
  };
  const showLrc = () => (track.file ? lrc.current.click() : open());
  const pickLrc = React.useCallback(() => lrc.current.click(), []);
  const control = (
    <Icon
      icon={playing ? Pause : Play}
      fill
      label={playing ? "Пауза" : "Воспроизвести"}
      size={32}
      cls="play"
      ref={playButton}
      onClick={toggle}
    />
  );
  return (
    <div
      className={mini ? "shell mini-shell" : "shell"}
      data-mode={mode}
      data-fixed={design.theme !== "cover"}
      data-align={design.align}
      data-playing={playing}
      style={{ ...appearance(design, theme), "--line-align": design.align }}
      onClick={() => show(false)}
      onDragOver={(e) => {
        e.preventDefault();
        hover(true);
      }}
      onDrop={(e) => {
        e.preventDefault();
        hover(false);
        const entries = Array.from(e.dataTransfer.items, (item) =>
          item.webkitGetAsEntry?.(),
        ).filter(Boolean);
        const task = entries.some((e) => e.isDirectory)
          ? droppedFiles(entries).then((files) => add(files, true))
          : add(e.dataTransfer.files);
        task.catch(() => notify("Ошибка импорта"));
      }}
    >
      <Backdrop cover={cover} />
      <audio
        crossOrigin="anonymous"
        ref={audio}
        preload={desktop ? "metadata" : "auto"}
        onTimeUpdate={(e) => {
          if (track.file) tick(e.currentTarget.currentTime);
        }}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.target.duration)) length(e.target.duration);
        }}
        onPlay={() => {
          activate();
          play(true);
        }}
        onPause={() => play(false)}
        onEnded={() => step(1, true)}
        onError={(e) => {
          if (e.target.hasAttribute("src"))
            notify("Формат аудио не поддерживается");
        }}
      />
      <input
        hidden
        type="file"
        multiple
        accept="audio/*,.lrc,.flac,.opus,.m4a,.zip,.png,.jpg,.jpeg,.webp"
        ref={input}
        onChange={upload}
      />
      <input hidden type="file" accept=".lrc" ref={lrc} onChange={upload} />
      <input
        type="file"
        hidden
        multiple
        webkitdirectory=""
        ref={folder}
        onChange={upload}
      />
      <header inert={focus} className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <AudioLines strokeWidth={3} size={32} color="var(--accent)" />
          Melo
        </div>
        <div className="flex gap-3 items-center">
          <button
            className="pill"
            title="Медиатека"
            aria-label="Медиатека"
            onClick={() => openSheet({ type: "library" })}
          >
            <LibraryBig size={20} />
            <span className="add-caption">Медиатека</span>
          </button>
          <Icon
            icon={SlidersVertical}
            label="Эквалайзер"
            onClick={() => openSheet({ type: "eq" })}
          />
          <Icon
            icon={Palette}
            label="Оформление"
            onClick={() => openSheet({ type: "design" })}
          />
          {desktop && (
            <Icon
              icon={PictureInPicture2}
              label="Мини-плеер"
              onClick={() => {
                collapse(false);
                toggleMini();
              }}
            />
          )}
          <Icon
            icon={Library}
            label="Коллекция Melo"
            cls="collection"
            onClick={() => openCollection([])}
          />
          <button
            className="pill folder"
            aria-label="Добавить папку"
            title="Добавить папку с музыкой"
            onClick={() =>
              desktop ? nativePick("folder") : folder.current.click()
            }
          >
            <FolderOpen size={20} />
            <span>Папка</span>
          </button>
          <button
            className="pill add-music"
            aria-label="Добавить музыку"
            onClick={open}
          >
            <Plus size={20} />
            <span className="add-caption">Добавить музыку</span>
          </button>
          <Icon
            icon={full ? Minimize : Maximize}
            label="Полноэкранный режим"
            cls="muted"
            size={19}
            onClick={() =>
              (full
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
              ).catch(() => notify("Полный экран недоступен"))
            }
          />
        </div>
      </header>
      <main className={small && !focus && !mini ? "compact" : ""}>
        <section className="player" inert={mode === 2}>
          <button
            key={String(small)}
            className="art"
            disabled={focus}
            onClick={() => collapse(!small)}
            aria-label={small ? "Открыть плеер" : "Свернуть плеер"}
          >
            <img
              key={cover}
              crossOrigin="anonymous"
              src={cover}
              onLoad={applyCover}
              onError={(e) => {
                if (e.currentTarget.getAttribute("src") !== "/sunset.png")
                  e.currentTarget.src = "/sunset.png";
                setTheme({});
              }}
              alt="Обложка трека"
            />
            <ChevronDown />
          </button>
          <div className="meta flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="truncate" title={track.title}>
                {track.title}
              </h1>
              <p className="truncate">
                {track.artist || "Неизвестный исполнитель"}
                {!track.file && " · Демо без звука"}
              </p>
            </div>
            <Icon
              icon={Heart}
              label="Избранное"
              fill={track.favorite}
              size={25}
              cls={track.favorite ? "accent" : ""}
              onClick={() =>
                track.file
                  ? patch(track, { favorite: !track.favorite })
                  : notify("Добавьте музыку, чтобы сохранить её в избранном")
              }
            />
          </div>
          {mini && (
            <Icon icon={Expand} label="Вернуть окно" onClick={toggleMini} />
          )}
          <div className="timeline">
            <input
              type="range"
              aria-label="Позиция"
              min="0"
              max={duration || 1}
              step=".01"
              value={time}
              style={{ "--p": (time / (duration || 1)) * 100 + "%" }}
              onChange={(e) => seek(+e.target.value)}
            />
            <div className="flex justify-between tabular-nums">
              <span>{clock(time)}</span>
              <span>{clock(duration)}</span>
            </div>
          </div>
          <div className="controls flex justify-between items-center">
            <Icon
              icon={Shuffle}
              label="Перемешать"
              cls={random ? "accent" : "dim"}
              onClick={() => mix(!random)}
            />
            <Icon
              icon={SkipBack}
              label="Назад"
              fill
              size={28}
              onClick={() => step(-1)}
            />
            {control}
            <Icon
              icon={SkipForward}
              label="Вперёд"
              fill
              size={28}
              onClick={() => step(1)}
            />
            <Icon
              icon={repeat === 2 ? Repeat1 : Repeat}
              label={
                ["Повтор выключен", "Повтор очереди", "Повтор трека"][repeat]
              }
              cls={repeat ? "accent" : "dim"}
              onClick={() => loop((repeat + 1) % 3)}
            />
          </div>
          <div className="volume flex items-center justify-center gap-2">
            <Icon
              icon={volume ? Volume2 : VolumeX}
              label="Звук"
              size={19}
              onClick={() => level(volume ? 0 : 0.72)}
            />
            <input
              type="range"
              aria-label="Громкость"
              min="0"
              max="1"
              step=".01"
              value={volume}
              style={{ "--p": volume * 100 + "%" }}
              onChange={(e) => level(+e.target.value)}
            />
          </div>
        </section>
        <section className="side flex flex-col min-w-0">
          <div
            inert={focus}
            className="side-tools flex items-center justify-between relative"
          >
            <div className="tabs flex">
              <button className={!queue ? "on" : ""} onClick={() => tab(false)}>
                <Mic2 size={18} />
                Текст
              </button>
              <button className={queue ? "on" : ""} onClick={() => tab(true)}>
                <ListMusic size={19} />
                Очередь
              </button>
            </div>
            <Icon
              icon={Ellipsis}
              label="Ещё"
              onClick={(e) => {
                e.stopPropagation();
                show(!menu);
              }}
            />
            {menu && (
              <div className="menu">
                {track.file && (
                  <button
                    onClick={() =>
                      openSheet({ type: "library", initial: track })
                    }
                  >
                    <ListPlus />
                    Добавить в плейлист
                  </button>
                )}
                <button onClick={() => about.current.showModal()}>
                  <Info />О приложении
                </button>
                {desktop && folders.length > 0 && (
                  <button
                    title={folders.join("\n")}
                    onClick={() => nativePick("refresh")}
                  >
                    <FolderOpen />
                    Обновить папки · {folders.length}
                  </button>
                )}
                {track.file && (
                  <button onClick={() => editTrack(track.id)}>
                    <Pencil />
                    Студия треков
                  </button>
                )}
                <button
                  onClick={() => {
                    tab(false);
                    editOffset(!editingOffset);
                  }}
                >
                  <Timer />
                  Смещение текста
                </button>
                {track.file && (
                  <button
                    onClick={() =>
                      patch(track, {
                        readingMode:
                          track.readingMode === "ja"
                            ? "off"
                            : track.readingMode === "off"
                              ? "auto"
                              : "ja",
                      })
                    }
                  >
                    <Languages />
                    Произношение ·{" "}
                    {
                      { auto: "Авто", ja: "Японский", off: "Выкл." }[
                        track.readingMode || "auto"
                      ]
                    }
                  </button>
                )}
                {track.file && (
                  <button onClick={manual}>
                    <Search />
                    Поиск в LRCLIB
                  </button>
                )}
                {track.selectedLyrics && track.lrc && (
                  <button
                    onClick={() => {
                      patch(track, { selectedLyrics: null });
                      tab(false);
                    }}
                  >
                    <FileText />
                    Вернуть свой .lrc
                  </button>
                )}
                <button onClick={showLrc}>
                  <FileText />
                  Загрузить .lrc
                </button>
                {track.file && (
                  <button
                    onClick={() => {
                      patch(track, { lrc: null, selectedLyrics: null });
                      reload(retry + 1);
                      tab(false);
                    }}
                  >
                    <RefreshCw />
                    Повторить автопоиск
                  </button>
                )}
                <button onClick={() => collapse(!small)}>
                  <ChevronDown />
                  {small ? "Развернуть" : "Свернуть"} плеер
                </button>
                {onlineUpdates && (
                  <button
                    disabled={!!updating}
                    onClick={() => runUpdate(false)}
                  >
                    <RefreshCw />
                    Проверить обновления
                  </button>
                )}
                {windowsDesktop && (
                  <button disabled={!!updating} onClick={() => runUpdate(true)}>
                    <FolderOpen />
                    Обновить из файла
                  </button>
                )}
              </div>
            )}
          </div>
          {!focus && !queue && editingOffset && (
            <Offset value={offset} change={changeOffset} />
          )}
          {queue && !focus ? (
            <div className="mt-7 flex flex-col min-h-0 gap-3">
              <div className="flex items-center gap-3">
                <Search size={19} />
                <input
                  placeholder="Поиск по медиатеке"
                  className="min-w-0 flex-1"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <Icon
                  icon={Heart}
                  label="Только избранное"
                  fill={fav}
                  cls={fav ? "accent" : ""}
                  onClick={() => filter(!fav)}
                />
              </div>
              {scoped && (
                <div className="scope">
                  <b>{scopeTitle}</b>
                  <button
                    aria-label="Вернуть всю очередь"
                    onClick={() => setScope(null)}
                  >
                    Все треки
                  </button>
                </div>
              )}
              <div className="overflow-auto">
                {rows}
                {!rows.length && (
                  <div className="py-16 text-center opacity-75">
                    {tracks.length ? (
                      "Треки не найдены"
                    ) : (
                      <button onClick={open}>
                        Перетащите сюда музыку или выберите файлы
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <Lyrics
              key={track.id}
              {...{ track, seek, local, retry, audio, playing, offset }}
              time={track.file && playing ? 0 : time}
              remember={rememberLyrics}
              manual={manual}
              centered={focus}
              open={pickLrc}
            />
          )}
        </section>
      </main>
      <button
        className="corner-mode"
        title={["Скрыть интерфейс", "Только текст", "Вернуть интерфейс"][mode]}
        aria-label={
          ["Скрыть интерфейс", "Только текст", "Вернуть интерфейс"][mode]
        }
        onClick={() => {
          show(false);
          setMode((m) => (m + 1) % 3);
        }}
      >
        <span>
          {mode === 0 ? (
            <Scan />
          ) : mode === 1 ? (
            <TextAlignCenter />
          ) : (
            <PanelsTopLeft />
          )}
        </span>
      </button>
      <dialog ref={about} className="about" aria-labelledby="about-title">
        <div className="flex items-center justify-between">
          <h2 id="about-title">О приложении</h2>
          <Icon
            icon={X}
            label="Закрыть"
            onClick={() => about.current.close()}
          />
        </div>
        <div className="about-brand">
          <AudioLines size={42} strokeWidth={2.5} />
          <div>
            <strong>Melo</strong>
            <p>
              Версия {version} ·{" "}
              {windowsDesktop ? "Windows x64" : desktop ? "ПК" : "Веб"}
            </p>
          </div>
        </div>
        <h3>Что нового в {version}</h3>
        <ul>
          <li>
            Медиатека с плейлистами, альбомами, исполнителями и статистикой
            прослушиваний.
          </li>
          <li>
            Мини-плеер поверх окон, эквалайзер, цветовые темы и настройка текста
            песен.
          </li>
          <li>
            Проверка подписанных обновлений через GitHub Releases при запуске.
          </li>
        </ul>
        {windowsDesktop && (
          <div className="about-actions">
            {onlineUpdates && (
              <button
                className="pill"
                disabled={!!updating}
                onClick={() => {
                  about.current.close();
                  runUpdate(false);
                }}
              >
                <RefreshCw size={18} /> Проверить обновления
              </button>
            )}
            <button
              className="pill"
              disabled={!!updating}
              onClick={() => {
                about.current.close();
                runUpdate(true);
              }}
            >
              <FolderOpen size={18} /> Обновить из файла
            </button>
          </div>
        )}
      </dialog>
      {sheet && (
        <Sheet
          title={
            { library: "Медиатека", eq: "Эквалайзер", design: "Оформление" }[
              sheet.type
            ]
          }
          close={closeSheet}
        >
          {sheet.type === "library" ? (
            <LibraryView
              {...{ tracks, lists, setLists, log, launch }}
              initial={sheet.initial}
            />
          ) : sheet.type === "eq" ? (
            <Equalizer values={eq} set={setEq} />
          ) : (
            <Design value={design} set={setDesign} />
          )}
        </Sheet>
      )}
      <React.Suspense
        fallback={
          <div className="toast" role="status">
            Открываем…
          </div>
        }
      >
        {editing && (
          <Studio
            key={editing.id}
            track={editing}
            tracks={tracks}
            initialOffset={offsets[editing.id] ?? editing.offsetMs ?? 0}
            position={
              editing.id === track.id ? () => audio.current.currentTime : null
            }
            close={() => editTrack(null)}
            save={async (changes) => {
              const next = { ...editing, ...changes, edited: true };
              try {
                await set(next.id, next);
              } catch {
                throw Error(
                  "Не удалось сохранить изменения. Проверьте свободное место.",
                );
              }
              library((old) => old.map((t) => (t.id === next.id ? next : t)));
              changeOffset(changes.offsetMs, next.id);
              editTrack(null);
              notify("Трек сохранён");
            }}
          />
        )}
        {collection && (
          <CollectionDialog
            source={collection}
            tracks={tracks}
            offsets={offsets}
            close={() => openCollection(null)}
            complete={(items) => {
              const merged = new Map(tracks.map((t) => [t.id, t]));
              const nextOffsets = { ...offsets };
              for (const item of items) {
                merged.set(item.id, item);
                delete nextOffsets[item.id];
              }
              storeOffsets(nextOffsets);
              library([...merged.values()]);
              setScope(null);
              openCollection(null);
              filter(false);
              search("");
              if (!tracks.length) {
                select(items[0].id);
                tab(false);
              } else tab(true);
              notify("Импортировано треков · " + items.length);
            }}
          />
        )}
        {searchTrack === track.id && (
          <LyricsSearch
            track={track}
            duration={duration}
            close={() => setSearchTrack(null)}
            choose={(hit) => {
              patch(track, { selectedLyrics: { ...hit.lyrics, id: hit.id } });
              tab(false);
              setSearchTrack(null);
            }}
          />
        )}
      </React.Suspense>
      {(progress || updating || msg) && (
        <div role="status" className="toast">
          {progress || updating || msg}
        </div>
      )}
      {drag && (
        <div className="drag" onDragLeave={() => hover(false)}>
          Отпустите файлы для загрузки
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
