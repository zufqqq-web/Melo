import { trackIndex } from "../libraryState.js";
import { tr } from "../i18n.js";
import React, { useMemo } from "react";
import {
  House,
  LibraryBig,
  ListMusic,
  Settings2,
  Heart,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  ChevronUp,
  Plus,
  History,
  Disc3,
  AudioLines,
  MicVocal,
  ChartNoAxesColumn,
} from "lucide-react";
import { Art, LibraryView } from "./Explore";
import "../styles/workspace.css";
import { useDock } from "../hooks/useDock";
const routes = [
  ["home", "Главная", House],
  ["library", "Медиатека", LibraryBig],
  ["lists", "Плейлисты", ListMusic],
  ["settings", "Настройки", Settings2],
];
export function Dock({ page, go }) {
  const [ref, replay] = useDock(page);
  return (
    <nav ref={ref} className="dock" aria-label={tr("Навигация")}>
      <i aria-hidden="true" />
      {routes.map(([key, title, Icon]) => (
        <button
          key={key}
          data-page={key}
          aria-current={page === key ? "page" : undefined}
          title={tr(title)}
          aria-label={tr(title)}
          onClick={() => {
            if (page === key) replay();
            else go(key);
          }}
        >
          <Icon size={22} strokeWidth={1.9} />
          <span>
            <b>{tr(title)}</b>
          </span>
        </button>
      ))}
    </nav>
  );
}
function Home({ tracks, track, lists, log, launch, open, go, section }) {
  const { recent, favorites, newest } = useMemo(() => {
    const byId = trackIndex(tracks);
    return {
      recent: [
        ...new Set(log.history.map((t) => byId.get(t.id)).filter(Boolean)),
      ].slice(0, 6),
      favorites: tracks.filter((t) => t.favorite),
      newest: tracks.slice(-6).reverse(),
    };
  }, [tracks, log.history]);
  const hero = recent[0] || track;
  return (
    <>
      <div className="hero" data-empty={!hero.file}>
        <div>
          <small>
            <AudioLines size={17} />{" "}
            {hero.file ? tr("Снова в эфире") : tr("Твоя музыка")}
          </small>
          <h1>{hero.file ? hero.title : tr("Добро пожаловать в Melo")}</h1>
          <p>
            {hero.file
              ? [hero.artist, hero.album].filter(Boolean).join(" · ") ||
                tr("Из медиатеки")
              : tr("Добавь треки или перетащи сюда папку с музыкой.")}
          </p>
          <button
            className="pill"
            onClick={() => (hero.file ? launch(hero) : open())}
          >
            {hero.file ? (
              <>
                <Play size={18} fill="currentColor" />
                {tr("Слушать ")}
              </>
            ) : (
              <>
                <Plus size={20} />
                {tr("Добавить музыку ")}
              </>
            )}
          </button>
        </div>
        <div className="sleeve" aria-hidden="true">
          {hero.cover ? (
            <Art file={hero.cover} />
          ) : (
            <img src="/sunset.png" alt="" />
          )}
        </div>
      </div>
      <h2>{tr("Быстрый доступ")}</h2>
      <div className="shortcuts">
        {[
          [tr("Избранное"), Heart, favorites.length, "favorites"],
          [tr("Недавние"), History, null, "history"],
          [tr("Альбомы"), Disc3, null, "albums"],
          [tr("Исполнители"), MicVocal, null, "artists"],
          [tr("Плейлисты"), ListMusic, lists.length, "lists"],
          [tr("Статистика"), ChartNoAxesColumn, null, "stats"],
        ].map(([name, Icon, n, id]) => (
          <button
            key={id}
            onClick={() => (id === "lists" ? go("lists") : section(id))}
          >
            <span>
              <Icon size={23} />
            </span>
            <b>{name}</b>
            {n !== null && <small>{n}</small>}
          </button>
        ))}
      </div>
      {[
        [recent, tr("Недавно слушали")],
        [newest, tr("Недавно добавлены")],
      ].map(
        ([items, label]) =>
          items.length > 0 && (
            <section key={label}>
              <h2>{label}</h2>
              <div className="records">
                {items.map((t) => (
                  <button key={t.id} onClick={() => launch(t)}>
                    <Art file={t.cover} />
                    <b>{t.title}</b>
                    <small>{t.artist || tr("Без исполнителя")}</small>
                  </button>
                ))}
              </div>
            </section>
          ),
      )}
    </>
  );
}
const Preferences = React.lazy(() => import("./SettingsPage.jsx"));
export function Workspace(props) {
  const { page, tracks, lists, setLists, log, launch, renderRow, view } = props;
  return (
    <div role="main" className="workspace" key={page}>
      <div className="desk">
        {page !== "home" && <h1>{tr(routes.find((r) => r[0] === page)[1])}</h1>}
        {page === "home" ? (
          <Home {...props} />
        ) : page === "settings" ? (
          <React.Suspense fallback={tr("Открываем… ")}>
            <Preferences {...props} />
          </React.Suspense>
        ) : (
          <LibraryView
            store={props.store}
            notify={props.notify}
            key={view}
            locale={props.locale}
            start={page === "lists" ? "lists" : view}
            {...{ tracks, lists, setLists, log, launch, renderRow }}
          />
        )}
      </div>
    </div>
  );
}
const clock = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
export function Bar({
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
  favorite,
  expand,
  queue,
}) {
  const active = !!track.file;
  return (
    <footer className="now">
      <div className="song-info">
        <button onClick={expand} title={tr("Открыть плеер")}>
          <img crossOrigin="anonymous" src={cover} alt="" />
          <span>
            <b>{active ? track.title : tr("Открыть плеер")}</b>
            <small>
              {active
                ? track.artist || tr("Без исполнителя")
                : tr("Melo · демо")}
            </small>
          </span>
        </button>
        {active && (
          <button
            aria-pressed={!!track.favorite}
            title={tr("Избранное")}
            onClick={favorite}
          >
            <Heart size={18} fill={track.favorite ? "currentColor" : "none"} />
          </button>
        )}
      </div>
      <div className="transport">
        <div>
          <button title={tr("Предыдущий")} onClick={() => step(-1)}>
            <SkipBack size={20} fill="currentColor" />
          </button>
          <button
            className="play"
            title={playing ? tr("Пауза") : tr("Воспроизвести")}
            onClick={toggle}
          >
            {playing ? (
              <Pause size={19} fill="currentColor" />
            ) : (
              <Play size={19} fill="currentColor" />
            )}
          </button>
          <button title={tr("Следующий")} onClick={() => step(1)}>
            <SkipForward size={20} fill="currentColor" />
          </button>
        </div>
        <div>
          <small>{clock(time)}</small>
          <input
            type="range"
            aria-label={tr("Позиция")}
            max={duration || 1}
            step=".1"
            value={time}
            style={{ "--p": (100 * time) / (duration || 1) + "%" }}
            onChange={(e) => seek(+e.target.value)}
          />
          <small>{clock(duration)}</small>
        </div>
      </div>
      <div className="bar-tools">
        <button title={tr("Очередь")} onClick={queue}>
          <ListMusic size={20} />
        </button>
        <button title={tr("Звук")} onClick={() => level(volume ? 0 : 0.72)}>
          {volume ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>
        <input
          type="range"
          aria-label={tr("Громкость")}
          max="1"
          step=".01"
          value={volume}
          style={{ "--p": 100 * volume + "%" }}
          onChange={(e) => level(+e.target.value)}
        />
        <button title={tr("Развернуть плеер")} onClick={expand}>
          <ChevronUp />
        </button>
      </div>
    </footer>
  );
}
