import { trackIndex, filterTracks } from "./libraryState.js";
import { readLocal } from "./preferences";
import { useProfiles } from "./DeviceProfiles";
import { lyricOffset } from "./profiles";
import Spectrum from "./Spectrum";
import { useImport } from "./useImport";
import { usePlayerKeys } from "./usePlayerKeys";
import { About, useUpdates } from "./Updates";
import { clock, Icon, Row, Offset, Backdrop } from "./PlayerParts";
import { recover } from "./restore";
import { tr, language, changeLanguage } from "./i18n.js";
import { desktop, windowsDesktop, forgetAudio } from "./desktop";

import { droppedFiles } from "./music";

import { AudioDecks } from "./AudioDecks";
import { successor } from "./playback";
import { usePalette } from "./usePalette";
import React, { useEffect, useRef, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { useLibrary, loadLibrary, usePreferences } from "./useLibrary";
import { useBackups } from "./Backups";

import { useCover } from "./useCover";
import { VirtualRows } from "./Queue";
import { Dock, Workspace, Bar } from "./Workspace";
import {
  AudioLines,
  Scan,
  TextAlignCenter,
  PanelsTopLeft,
  Pencil,
  FolderOpen,
  Library,
  Languages,
  Timer,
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
  ChevronDown,
  Search,
} from "lucide-react";
import { parseLrc } from "./music";
import "./fonts/google-sans.css";
import "./style.css";
import "./appearance.css";
import { PictureInPicture2, ListPlus, Expand } from "lucide-react";
import { LibraryView, Sheet, appearance } from "./Explore";
import { useStored, useListening, useEqualizer, useMini } from "./usePlayer";
import { queueFor } from "./listening";

import "./tokens.css";
import "./glass.css";
const GlassEffects = React.lazy(() => import("./GlassEffects"));
const Selection = React.lazy(() =>
  import("./GlassEffects").then((m) => ({ default: m.Selection })),
);
const Lyrics = React.lazy(() => import("./Lyrics"));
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
// Stable event handler so the library need not redraw on each playback tick.
function useCurrentCallback(fn) {
  const callback = useRef(fn);
  React.useLayoutEffect(() => {
    callback.current = fn;
  });
  return React.useCallback((...args) => callback.current(...args), []);
}
function App() {
  const [locale, setLocale] = useState(language);
  function switchLanguage(code) {
    const saved = changeLanguage(code);
    setLocale(language());
    notify(saved ? "" : tr("Не удалось сохранить настройки Melo"));
  }

  const audio = useRef(),
    pair = useRef(),
    folder = useRef(),
    input = useRef(),
    lrc = useRef();
  const [view, setView] = useState("tracks");
  const [page, navigate] = useState("home");
  const [previous, back] = useState("home");
  function go(to, nextView = "tracks") {
    if (to === "library" && page !== "player") setView(nextView);
    if (to !== "player") back(to);
    navigate(to);
    setMode(0);
    collapse(false);
    show(false);
  }
  const [tracks, store] = useLibrary(),
    [id, select] = useState("demo");
  const track = useMemo(
    () => trackIndex(tracks).get(id) || { ...demo, title: tr(demo.title) },
    [tracks, id, locale],
  );
  const about = useRef(null);
  const artwork = useCover(track.cover);
  const cover = artwork || "/sunset.png";
  const [studio, editTrack] = useState(null);
  const editing = useMemo(
    () => studio && trackIndex(tracks).get(studio),
    [tracks, studio],
  );
  const [mode, setMode] = useState(0);
  const focus = mode !== 0;
  const theme = usePalette(cover);
  const [time, tick] = useState(18),
    [playing, play] = useState(false),
    [duration, length] = useState(64);
  const [queue, tab] = useState(false),
    [menu, show] = useState(false),
    [query, search] = useState("");

  const [localPrefs] = useState(() => readLocal("melo.preferences", {}));
  const preferences = localPrefs.value;
  const [localOffsets] = useState(() => readLocal("melo.offsets", {}));
  const [writable, setWritable] = useState(false);
  const [restored, markRestored] = useState(false);
  const [folders, setFolders] = useState([]);
  const [volume, level] = useState(preferences.volume ?? 0.72),
    [repeat, loop] = useState(preferences.repeat ?? 0),
    [random, mix] = useState(preferences.random ?? false);
  useEffect(() => {
    if (!writable || sessionStorage.getItem("melo.restoring")) return;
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
  }, [writable, volume, repeat, random, track.id]);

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
  const glass = design.style === "glass";
  React.useLayoutEffect(() => {
    document.documentElement.dataset.theme = glass ? "glass" : "material";
    document.documentElement.style.background =
      design.mode === "light" ? "#fffbf8" : "#181413";
  }, [glass, design.mode]);
  const activeDesign = useMemo(
    () => ({ ...design, ...track.visual }),
    [design, track.visual],
  );
  const playerStyle = useMemo(
    () => ({
      ...appearance(activeDesign, theme),
      "--line-align": design.align,
    }),
    [activeDesign, theme],
  );
  const visualize = design.spectrum !== false;
  const profiles = useProfiles(notify);
  const [eq, setEq, activate, graph, baseEq] = useEqualizer(
    pair,
    notify,
    visualize,
    profiles,
  );

  const [mini, toggleMini] = useMini(notify);
  const log = useListening(audio, track, notify);
  const [scope, setScope] = useState(null);
  const activeList = lists.find((l) => l.key === scope?.key);
  const ids = activeList?.ids ?? (scope?.playlist ? null : scope?.ids);
  const sequence = useMemo(() => queueFor(tracks, ids), [tracks, ids]);
  const scoped = useMemo(
    () => sequence !== tracks && sequence.includes(track),
    [sequence, tracks, track],
  );
  const order = scoped ? sequence : tracks;
  const seed = useMemo(() => Math.random(), [id, random]);
  const next = useMemo(
    () => successor(order, id, repeat, random, seed),
    [order, id, repeat, random, seed],
  );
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
  const [offsets, setOffsets] = useState(localOffsets.value);
  const offset = offsets[track.id] ?? track.offsetMs ?? 0;
  function changeOffset(ms, key = track.id) {
    setOffsets((old) => ({ ...old, [key]: ms }));
  }
  useEffect(() => {
    if (!writable || sessionStorage.getItem("melo.restoring")) return;
    try {
      localStorage.setItem("melo.offsets", JSON.stringify(offsets));
    } catch {
      notify(tr("Смещение действует до перезагрузки"));
    }
  }, [writable, offsets]);

  const settings = usePreferences(
    writable,
    tracks,
    volume,
    repeat,
    random,
    id,
    offsets,
    notify,
  );
  const auto = useRef(false);
  useEffect(() => {
    loadLibrary(notify)
      .then(({ settings, saved, roots, writable }) => {
        setWritable(writable && localPrefs.writable && localOffsets.writable);
        if (settings) {
          level(settings.volume);
          loop(settings.repeat);
          mix(settings.random);
          setOffsets(settings.offsets);
        }
        setFolders(roots);
        store.replace(saved);
        if (saved.length)
          select(
            saved.find(
              (t) => t.id === (settings?.current ?? preferences.current),
            )?.id || saved[0].id,
          );
        markRestored(true);
      })
      .catch(() => notify(tr("Хранилище браузера недоступно")));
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
  const start = React.useCallback(() => {
    audio.current.play().catch((e) => {
      if (e.name !== "AbortError") notify(tr("Не удалось воспроизвести файл"));
    });
  }, []);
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
      !glass &&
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
  }, [track.file, playing, start, glass]);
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
    if ((ended || dir > 0) && next) {
      choose(next);
      return;
    }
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
  usePlayerKeys({
    toggle,
    mini,
    toggleMini,
    focus,
    setMode,
    page,
    menu,
    editingOffset,
    small,
    go,
    previous,
    show,
    editOffset,
    collapse,
    seek,
    time,
  });
  function patch(t, data) {
    store
      .edit(t.id, data)
      .catch(() => notify(tr("Не удалось сохранить изменения трека")));
  }
  const rememberLyrics = React.useCallback(
    (selectedLyrics) => patch(track, { selectedLyrics }),
    [track],
  );

  const [progress, setProgress] = useState("");
  const importing = useRef(false);
  const backups = useBackups(
    writable && !progress && !collection,
    tracks,
    settings,
    lists,
    design,
    baseEq,
    notify,
  );
  const { updating, onlineUpdates, runUpdate } = useUpdates(
    importing,
    show,
    notify,
  );
  const { add, nativePick, open, upload, showLrc, pickLrc } = useImport({
    restored,
    importing,
    collection,
    backups,
    tracks,
    track,
    store,
    setProgress,
    setFolders,
    setScope,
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
  });
  const remove = useCurrentCallback(async (t) => {
    if (importing.current) return notify(tr("Дождитесь завершения импорта"));
    try {
      const rest = await store.remove(t.id);
      setOffsets((previous) => {
        const next = { ...previous };
        delete next[t.id];
        return next;
      });
      setLists((old) =>
        old.map((l) => ({ ...l, ids: l.ids.filter((id) => id !== t.id) })),
      );
      select((current) => (current === t.id ? rest[0]?.id || "demo" : current));
      await forgetAudio(t.file).catch(() =>
        notify(tr("Не удалось обновить список файлов")),
      );
    } catch {
      notify(tr("Ошибка удаления"));
    }
  });
  const rows = useMemo(() => {
    if (!queue || focus || page !== "player") return [];
    return filterTracks(order, query, fav);
  }, [queue, focus, order, query, fav, page]);
  const renderRow = React.useCallback(
    (t) => (
      <Row
        key={t.id}
        item={t}
        active={t === track}
        choose={() => launch(t)}
        addTo={() => openSheet(t)}
        edit={() => editTrack(t.id)}
        remove={() => remove(t)}
      />
    ),
    [track, launch, remove, locale],
  );
  const renderQueueRow = React.useCallback(
    (t) => (
      <Row
        key={t.id}
        item={t}
        active={t === track}
        choose={() => choose(t)}
        addTo={() => openSheet(t)}
        edit={() => editTrack(t.id)}
        remove={() => remove(t)}
      />
    ),
    [track, choose, remove, locale],
  );
  const control = (
    <Icon
      icon={playing ? Pause : Play}
      fill
      label={playing ? tr("Пауза") : tr("Воспроизвести")}
      size={32}
      cls="play"
      ref={playButton}
      onClick={toggle}
    />
  );
  return (
    <div
      className={
        mini
          ? "shell mini-shell"
          : page === "player"
            ? "shell"
            : "shell browsing"
      }
      data-mode={mode}
      data-scheme={activeDesign.mode === "light" ? "light" : "dark"}
      data-fixed={activeDesign.theme !== "cover"}
      data-align={design.align}
      data-playing={playing}
      style={playerStyle}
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
        task.catch(() => notify(tr("Ошибка импорта")));
      }}
    >
      <Backdrop
        cover={cover}
        glass={glass}
        pending={!!track.cover && !artwork}
      />
      {glass && (
        <React.Suspense fallback={null}>
          <GlassEffects page={page} menu={menu} mini={mini} playing={playing} />
        </React.Suspense>
      )}
      {visualize && !mini && page === "player" && playing && track.file && (
        <Spectrum graph={graph} activate={activate} />
      )}
      <AudioDecks
        {...{
          audio,
          pair,
          track,
          next,
          volume,
          auto,
          start,
          play,
          tick,
          length,
          activate,
          notify,
        }}
        fade={design.fade || 0}
        ended={() => step(1, true)}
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
        {page !== "player" && <Dock page={page} go={go} />}
        <div className="flex gap-3 items-center">
          {page === "player" && (
            <button className="pill" data-back onClick={() => go(previous)}>
              <ChevronDown size={19} />
              {tr("Назад ")}
            </button>
          )}
          {desktop && (
            <Icon
              icon={PictureInPicture2}
              label={tr("Мини-плеер")}
              onClick={() => {
                collapse(false);
                toggleMini();
              }}
            />
          )}
          {page !== "player" && (
            <>
              <Icon
                icon={Library}
                label={tr("Коллекция Melo")}
                cls="collection"
                disabled={!restored || !!progress || backups.busy}
                onClick={() => openCollection([])}
              />
              <button
                className="pill folder"
                aria-label={tr("Добавить папку")}
                title={tr("Добавить папку с музыкой")}
                onClick={() =>
                  desktop ? nativePick("folder") : folder.current.click()
                }
              >
                <FolderOpen size={20} />
                <span>{tr("Папка")}</span>
              </button>
              <button
                className="pill add-music"
                aria-label={tr("Добавить музыку")}
                onClick={open}
              >
                <Plus size={20} />
                <span className="add-caption">{tr("Добавить музыку")}</span>
              </button>
            </>
          )}
          <Icon
            icon={full ? Minimize : Maximize}
            label={tr("Полноэкранный режим")}
            cls="muted"
            size={19}
            onClick={() =>
              (full
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
              ).catch(() => notify(tr("Полный экран недоступен")))
            }
          />
        </div>
      </header>
      <div className="workspace-host" hidden={page === "player" || mini}>
        <Workspace
          locale={locale}
          switchLanguage={switchLanguage}
          view={view}
          section={(k) => go("library", k)}
          key={previous}
          page={previous}
          {...{
            go,
            tracks,
            track,
            lists,
            setLists,
            log,
            launch,
            renderRow,
            design,
            setDesign,
            eq,
            setEq,
            profiles,
            backups,
            open,
            folders,
            onlineUpdates,
            windowsDesktop,
            runUpdate,
            updating,
          }}
          refresh={() => nativePick("refresh")}
          about={() => about.current.showModal()}
        />
      </div>
      {page !== "player" && !mini && (
        <>
          <Bar
            {...{
              track,
              cover,
              playing,
              toggle,
              time,
              duration,
              seek,
              step,
              volume,
              level,
            }}
            favorite={() => patch(track, { favorite: !track.favorite })}
            expand={() => go("player")}
            queue={() => {
              tab(true);
              go("player");
            }}
          />
        </>
      )}
      {(page === "player" || mini) && (
        <>
          <main className={small && !focus && !mini ? "compact" : ""}>
            <section className="player" inert={mode === 2}>
              <button
                key={String(small)}
                className="art"
                disabled={focus}
                onClick={() => collapse(!small)}
                aria-label={small ? tr("Открыть плеер") : tr("Свернуть плеер")}
              >
                <img
                  key={cover}
                  crossOrigin="anonymous"
                  src={cover}
                  onError={(e) => {
                    if (e.currentTarget.getAttribute("src") !== "/sunset.png")
                      e.currentTarget.src = "/sunset.png";
                  }}
                  alt={tr("Обложка трека")}
                />
                <ChevronDown />
              </button>
              <div className="meta flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h1 className="truncate" title={track.title}>
                    {track.title}
                  </h1>
                  <p className="truncate">
                    {track.artist || tr("Неизвестный исполнитель")}
                    {!track.file && tr(" · Демо без звука")}
                  </p>
                </div>
                <Icon
                  icon={Heart}
                  label={tr("Избранное")}
                  fill={track.favorite}
                  size={25}
                  cls={track.favorite ? "accent" : ""}
                  onClick={() =>
                    track.file
                      ? patch(track, { favorite: !track.favorite })
                      : notify(
                          tr("Добавьте музыку, чтобы сохранить её в избранном"),
                        )
                  }
                />
              </div>
              {mini && (
                <Icon
                  icon={Expand}
                  label={tr("Вернуть окно")}
                  onClick={toggleMini}
                />
              )}
              <div className="timeline">
                <input
                  type="range"
                  aria-label={tr("Позиция")}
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
                  label={tr("Перемешать")}
                  cls={random ? "accent" : "dim"}
                  onClick={() => mix(!random)}
                />
                <Icon
                  icon={SkipBack}
                  label={tr("Назад")}
                  fill
                  size={28}
                  onClick={() => step(-1)}
                />
                {control}
                <Icon
                  icon={SkipForward}
                  label={tr("Вперёд")}
                  fill
                  size={28}
                  onClick={() => step(1)}
                />
                <Icon
                  icon={repeat === 2 ? Repeat1 : Repeat}
                  label={
                    [
                      tr("Повтор выключен"),
                      tr("Повтор очереди"),
                      tr("Повтор трека"),
                    ][repeat]
                  }
                  cls={repeat ? "accent" : "dim"}
                  onClick={() => loop((repeat + 1) % 3)}
                />
              </div>
              <div className="volume flex items-center justify-center gap-2">
                <Icon
                  icon={volume ? Volume2 : VolumeX}
                  label={tr("Звук")}
                  size={19}
                  onClick={() => level(volume ? 0 : 0.72)}
                />
                <input
                  type="range"
                  aria-label={tr("Громкость")}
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
                  <button
                    className={!queue ? "on" : ""}
                    onClick={() => tab(false)}
                  >
                    {glass && !queue && (
                      <React.Suspense fallback={null}>
                        <Selection />
                      </React.Suspense>
                    )}
                    <Mic2 size={18} />
                    {tr("Текст ")}
                  </button>
                  <button
                    className={queue ? "on" : ""}
                    onClick={() => tab(true)}
                  >
                    {glass && queue && (
                      <React.Suspense fallback={null}>
                        <Selection />
                      </React.Suspense>
                    )}
                    <ListMusic size={19} />
                    {tr("Очередь ")}
                  </button>
                </div>
                <Icon
                  icon={Ellipsis}
                  label={tr("Ещё")}
                  onClick={(e) => {
                    e.stopPropagation();
                    show(!menu);
                  }}
                />
                {menu && (
                  <div className="menu">
                    {track.file && (
                      <button onClick={() => openSheet(track)}>
                        <ListPlus />
                        {tr("Добавить в плейлист ")}
                      </button>
                    )}
                    {track.file && (
                      <button onClick={() => editTrack(track.id)}>
                        <Pencil />
                        {tr("Студия треков ")}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        tab(false);
                        editOffset(!editingOffset);
                      }}
                    >
                      <Timer />
                      {tr("Смещение текста ")}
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
                        {tr("Произношение ·")}{" "}
                        {
                          {
                            auto: tr("Авто"),
                            ja: tr("Японский"),
                            off: tr("Выкл."),
                          }[track.readingMode || "auto"]
                        }
                      </button>
                    )}
                    {track.file && (
                      <button onClick={manual}>
                        <Search />
                        {tr("Поиск в LRCLIB ")}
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
                        {tr("Вернуть свой .lrc ")}
                      </button>
                    )}
                    <button onClick={showLrc}>
                      <FileText />
                      {tr("Загрузить .lrc ")}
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
                        {tr("Повторить автопоиск ")}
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
                      placeholder={tr("Поиск по медиатеке")}
                      className="min-w-0 flex-1"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                    <Icon
                      icon={Heart}
                      label={tr("Только избранное")}
                      fill={fav}
                      cls={fav ? "accent" : ""}
                      onClick={() => filter(!fav)}
                    />
                  </div>
                  {scoped && (
                    <div className="scope">
                      <b>{scopeTitle}</b>
                      <button
                        aria-label={tr("Вернуть всю очередь")}
                        onClick={() => setScope(null)}
                      >
                        {tr("Все треки ")}
                      </button>
                    </div>
                  )}
                  <div className="queue-scroll">
                    {rows.length > 0 && (
                      <VirtualRows key={query + fav} items={rows}>
                        {renderQueueRow}
                      </VirtualRows>
                    )}
                    {!rows.length && (
                      <div className="py-16 text-center opacity-75">
                        {tracks.length ? (
                          tr("Треки не найдены")
                        ) : (
                          <button onClick={open}>
                            {tr("Перетащите сюда музыку или выберите файлы ")}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <React.Suspense fallback={null}>
                  <Lyrics
                    key={track.id}
                    {...{
                      track,
                      seek,
                      local,
                      retry,
                      audio,
                      playing,
                      offset: lyricOffset(offset, profiles.profile),
                    }}
                    time={track.file && playing ? 0 : time}
                    remember={rememberLyrics}
                    manual={manual}
                    centered={focus}
                    open={pickLrc}
                  />
                </React.Suspense>
              )}
            </section>
          </main>
          <button
            className="corner-mode"
            title={
              [
                tr("Скрыть интерфейс"),
                tr("Только текст"),
                tr("Вернуть интерфейс"),
              ][mode]
            }
            aria-label={
              [
                tr("Скрыть интерфейс"),
                tr("Только текст"),
                tr("Вернуть интерфейс"),
              ][mode]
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
        </>
      )}
      <About {...{ about, updating, onlineUpdates, runUpdate }} />
      {sheet && (
        <Sheet title={tr("Добавить в плейлист")} close={closeSheet}>
          <LibraryView
            {...{ tracks, lists, setLists, log, launch }}
            initial={sheet}
          />{" "}
        </Sheet>
      )}
      <React.Suspense
        fallback={
          <div className="toast" role="status">
            {tr("Открываем… ")}
          </div>
        }
      >
        {editing && (
          <Studio
            key={editing.id}
            design={design}
            track={editing}
            tracks={tracks}
            initialOffset={offsets[editing.id] ?? editing.offsetMs ?? 0}
            position={
              editing.id === track.id ? () => audio.current.currentTime : null
            }
            close={() => editTrack(null)}
            save={async (changes) => {
              const metadata = Object.hasOwn(changes, "offsetMs");
              try {
                await store.edit(
                  editing.id,
                  metadata ? { ...changes, edited: true } : changes,
                );
              } catch {
                throw Error(
                  tr(
                    "Не удалось сохранить изменения. Проверьте свободное место.",
                  ),
                );
              }

              if (metadata) changeOffset(changes.offsetMs, editing.id);
              editTrack(null);
              notify(tr("Трек сохранён"));
            }}
          />
        )}
        {collection && (
          <CollectionDialog
            source={collection}
            tracks={tracks}
            offsets={offsets}
            close={() => openCollection(null)}
            complete={async (items) => {
              await store.commit(() => items);
              const nextOffsets = { ...offsets };
              for (const item of items) {
                delete nextOffsets[item.id];
              }
              setOffsets(nextOffsets);

              setScope(null);
              openCollection(null);
              filter(false);
              search("");
              if (!tracks.length) {
                select(items[0].id);
                tab(false);
              } else tab(true);
              notify(tr("Импортировано треков · ") + items.length);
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
          {tr("Отпустите файлы для загрузки ")}
        </div>
      )}
    </div>
  );
}
recover()
  .then(() => {
    changeLanguage(localStorage.getItem("melo.language") || language());
    createRoot(document.getElementById("root")).render(<App />);
  })
  .catch(() => {
    document.getElementById("root").textContent = tr(
      "Не удалось открыть медиатеку. Перезапустите Melo.",
    );
  });
