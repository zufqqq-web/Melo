import { useWindows } from "./Windows";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ToolDialog, usePlaybackTools } from "./PlaybackTools";
import { useDesktopLyrics } from "./useDesktopLyrics";
import { rateFor } from "./experience";
import { SlidersHorizontal, Paintbrush, Monitor } from "lucide-react";
import "./experience.css";
import { useDiscord } from "./Discord";
import { Transport } from "./Transport";
import { Visuals, useDesign } from "./Visuals";
import { usePlayback } from "./usePlayback";
import { useSession } from "./useSession";
import { useSettings } from "./useSettings";
import { makeQueue, reconcile } from "./queueState";
import { trackIndex } from "./libraryState.js";
import { useProfiles } from "./DeviceProfiles";
import { lyricOffset } from "./profiles";
import { useImport } from "./useImport";
import { usePlayerKeys } from "./usePlayerKeys";
import { About, useUpdates } from "./Updates";
import { Icon, Row, Offset } from "./PlayerParts";
import { recover } from "./restore";
import { tr, language, changeLanguage } from "./i18n.js";
import { desktop, windowsDesktop, forgetAudio } from "./desktop";

import { droppedFiles } from "./music";

import { AudioDecks } from "./AudioDecks";
import React, { useEffect, useRef, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { useLibrary } from "./useLibrary";
import { useBackups } from "./Backups";

import { useCover } from "./useCover";
import { QueuePanel } from "./Queue";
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
import { PictureInPicture2, ListPlus } from "lucide-react";
import { LibraryView, Sheet } from "./Explore";
import { useStored, useListening, useEqualizer, useMini } from "./usePlayer";

import "./tokens.css";
import "./glass.css";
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
  const [tracks, store] = useLibrary();
  const [q, setQ] = useState(() => makeQueue([]));
  const id = q.current;
  const resume = useRef(null);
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
  const [msg, notify] = useState("");

  const [queue, tab] = useState(false),
    [menu, show] = useState(false),
    [query, search] = useState("");

  const {
    volume,
    level,
    repeat,
    loop,
    random,
    writable,
    restored,
    folders,
    setFolders,
    offsets,
    setOffsets,
    offset,
    changeOffset,
    settings,
  } = useSettings({ tracks, store, track, id, notify, q, setQ, resume });
  const [small, collapse] = useState(false),
    [full, expand] = useState(false),
    [retry, reload] = useState(0);
  const [drag, hover] = useState(false),
    [fav, filter] = useState(false);
  const local = useMemo(
    () => (track.lrc ? parseLrc(track.lrc) : null),
    [track.lrc],
  );

  const [sheet, openSheet] = useState(null);
  const [lists, setLists] = useStored("playlists", [], notify);
  const { design, setDesign, glass, activeDesign, playerStyle, visualize } =
    useDesign(track, cover, notify);
  const profiles = useProfiles(notify);
  const [eq, setEq, activate, graph, baseEq] = useEqualizer(
    pair,
    notify,
    visualize,
    profiles,
    design.peq,
  );

  const [mini, toggleMini] = useMini(notify);
  const log = useListening(audio, track, notify);
  const {
    time,
    playing,
    duration,
    tick,
    play,
    length,
    auto,
    start,
    playButton,
    toggle,
    seek,
    choose,
    step,
    next,
    mix,
    edit,
  } = usePlayback({
    q,
    setQ,
    tracks,
    store,
    track,
    audio,
    glass,
    repeat,
    notify,
  });
  const [toolsOpen, showTools] = useState(false);
  const tools = usePlaybackTools(track, audio, playing, seek, play);
  const speed = rateFor(design.speed);
  const lyricDelay = lyricOffset(offset, profiles.profile, track.id);
  const desktopLyrics = useDesktopLyrics({
    track,
    local,
    offset: lyricDelay,
    audio,
    playing,
    sweep: design.sweep,
    options: design.overlay,
    notify,
  });
  useSession(audio, q, writable, notify);
  const discord = useDiscord(audio, track, playing, notify);
  const updateQueue = useCurrentCallback(edit);
  useEffect(() => {
    if (!restored || q.custom || tracks.length === q.order.length) return;
    setQ((old) =>
      reconcile(
        old,
        tracks.map((t) => t.id),
      ),
    );
  }, [restored, tracks, q.custom, q.order.length]);
  const closeSheet = () => openSheet(null);
  const launch = useCurrentCallback((song, group) => {
    search("");
    filter(false);
    tab(true);
    closeSheet();
    choose(song, group);
  });

  const [collection, openCollection] = useState(null);
  const [searchTrack, setSearchTrack] = useState(null);
  const manual = React.useCallback(() => setSearchTrack(track.id), [track.id]);
  useEffect(() => setSearchTrack(null), [track.id]);
  const [editingOffset, editOffset] = useState(false);
  useEffect(() => {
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
  useWindows({ track, playing, toggle, step, notify, design, setDesign });
  async function toggleFull() {
    try {
      if (desktop) {
        const w = getCurrentWindow();
        const next = !(await w.isFullscreen());
        await w.setFullscreen(next);
        expand(next);
      } else if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notify(tr("Полный экран недоступен"));
    }
  }
  useEffect(() => {
    if (mini) expand(false);
  }, [mini]);
  usePlayerKeys({
    full,
    toggleFull,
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
      if (q.current === t.id) auto.current = playing && q.order.length > 1;
      setQ((old) =>
        reconcile(
          old,
          rest.map((t) => t.id),
        ),
      );
      await forgetAudio(t.file).catch(() =>
        notify(tr("Не удалось обновить список файлов")),
      );
    } catch {
      notify(tr("Ошибка удаления"));
    }
  });
  const renderRow = React.useCallback(
    (t) => (
      <Row
        key={t.id}
        item={t}
        active={t === track}
        choose={() => launch(t)}
        playNext={() => updateQueue("next", t.id)}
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
        choose={() => updateQueue("play", t.id)}
        queueEdit={updateQueue}
        playNext={() => updateQueue("next", t.id)}
        addTo={() => openSheet(t)}
        edit={() => editTrack(t.id)}
        remove={() => remove(t)}
      />
    ),
    [track, updateQueue, remove, locale],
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
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        hover(true);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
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
      <Visuals
        palette={activeDesign.studio?.[activeDesign.theme]}
        light={activeDesign.mode === "light"}
        {...{
          cover,
          glass,
          track,
          artwork,
          page,
          menu,
          mini,
          playing,
          visualize,
          graph,
          activate,
          design,
        }}
      />
      <AudioDecks
        {...{
          audio,
          pair,
          track,
          next: tools.range?.b ? null : next,
          volume: volume * tools.attenuation,
          auto,
          resume,
          start,
          play,
          tick,
          length,
          activate,
          notify,
        }}
        graph={graph}
        speed={speed}
        gapless={
          !!design.gapless && !design.fade && speed === 1 && !tools.range?.b
        }
        loopOne={repeat === 2 || (repeat === 1 && q.order.length === 1)}
        normalization={design.normalization || "off"}
        fade={tools.range?.b ? 0 : (design.fade || 0) * speed}
        ended={() => {
          if (tools.range?.b) {
            seek(tools.range.a);
            start();
          } else step(1, true);
        }}
      />
      {toolsOpen && (
        <ToolDialog
          {...{
            track,
            tools,
            design,
            setDesign,
            profiles,
            eq,
            audio,
            graph,
            time,
            seek,
          }}
          close={() => showTools(false)}
        />
      )}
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
            onClick={toggleFull}
          />
        </div>
      </header>
      <div className="workspace-host" hidden={page === "player" || mini}>
        <Workspace
          store={store}
          notify={notify}
          locale={locale}
          offsets={offsets}
          audio={audio}
          graph={graph}
          desktopLyrics={desktopLyrics}
          openTools={() => showTools(true)}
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
            discord,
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
            <Transport
              waveform={design.waveform}
              audio={audio}
              tools={tools}
              openTools={() => showTools(true)}
              {...{
                mode,
                small,
                focus,
                collapse,
                cover,
                track,
                patch,
                notify,
                mini,
                toggleMini,
                duration,
                time,
                seek,
                random,
                mix,
                step,
                repeat,
                loop,
                volume,
                level,
                playing,
                playButton,
                toggle,
              }}
            />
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
                    <button
                      onClick={() => {
                        show(false);
                        showTools(true);
                      }}
                    >
                      <SlidersHorizontal />
                      {tr("Звук и таймер")}
                    </button>
                    <button
                      onClick={() => {
                        setDesign({ ...design, sweep: !design.sweep });
                        tab(false);
                        show(false);
                      }}
                    >
                      <Paintbrush />
                      {design.sweep
                        ? tr("Подсветка по словам")
                        : tr("Заливка слева направо")}
                    </button>
                    {windowsDesktop && (
                      <button
                        onClick={() => {
                          desktopLyrics.toggle();
                          show(false);
                        }}
                      >
                        <Monitor />
                        {desktopLyrics.enabled
                          ? tr("Скрыть текст с рабочего стола")
                          : tr("Текст поверх окон")}
                      </button>
                    )}
                    {track.file && (
                      <button data-add-to-list onClick={() => openSheet(track)}>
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
                <QueuePanel
                  {...{
                    q,
                    tracks,
                    query,
                    search,
                    fav,
                    filter,
                    updateQueue,
                    open,
                    renderQueueRow,
                  }}
                />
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
                      offset: lyricDelay,
                      sweep: !!design.sweep,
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

              openCollection(null);
              filter(false);
              search("");
              if (!tracks.length) {
                setQ(
                  makeQueue(
                    store.items().map((t) => t.id),
                    items[0].id,
                    random,
                  ),
                );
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
