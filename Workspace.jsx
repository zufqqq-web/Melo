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
import { Art, LibraryView, Design, Equalizer } from "./Explore";
import { Backups } from "./Backups";
import "./workspace.css";
import { useDock } from "./useDock";
const routes = [
  ["home", "Главная", House],
  ["library", "Медиатека", LibraryBig],
  ["lists", "Плейлисты", ListMusic],
  ["settings", "Настройки", Settings2],
];
export function Dock({ page, go }) {
  const [ref, replay] = useDock(page);
  return (
    <nav ref={ref} className="dock" aria-label="Навигация">
      <i aria-hidden="true" />
      {routes.map(([key, title, Icon]) => (
        <button
          key={key}
          data-page={key}
          aria-current={page === key ? "page" : undefined}
          title={title}
          aria-label={title}
          onClick={() => {
            if (page === key) replay();
            else go(key);
          }}
        >
          <Icon size={22} strokeWidth={1.9} />
          <span>
            <b>{title}</b>
          </span>
        </button>
      ))}
    </nav>
  );
}
function Home({ tracks, track, lists, log, launch, open, go, section }) {
  const { recent, favorites, newest } = useMemo(() => {
    const byId = new Map(tracks.map((t) => [t.id, t]));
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
      <div className="hero">
        <div>
          <small>
            <AudioLines size={17} />{" "}
            {hero.file ? "Снова в эфире" : "Твоя музыка"}
          </small>
          <h1>{hero.file ? hero.title : "Добро пожаловать в Melo"}</h1>
          <p>
            {hero.file
              ? [hero.artist, hero.album].filter(Boolean).join(" · ") ||
                "Из медиатеки"
              : "Добавь треки или перетащи сюда папку с музыкой."}
          </p>
          <button
            className="pill"
            onClick={() => (hero.file ? launch(hero) : open())}
          >
            {hero.file ? (
              <>
                <Play size={18} fill="currentColor" />
                Слушать
              </>
            ) : (
              <>
                <Plus size={20} />
                Добавить музыку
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
      <h2>Быстрый доступ</h2>
      <div className="shortcuts">
        {[
          ["Избранное", Heart, favorites.length, "favorites"],
          ["Недавние", History, null, "history"],
          ["Альбомы", Disc3, null, "albums"],
          ["Исполнители", MicVocal, null, "artists"],
          ["Плейлисты", ListMusic, lists.length, "lists"],
          ["Статистика", ChartNoAxesColumn, null, "stats"],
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
        [recent, "Недавно слушали"],
        [newest, "Недавно добавлены"],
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
                    <small>{t.artist || "Без исполнителя"}</small>
                  </button>
                ))}
              </div>
            </section>
          ),
      )}
    </>
  );
}
function Preferences({
  design,
  setDesign,
  eq,
  setEq,
  backups,
  folders,
  refresh,
  about,
  onlineUpdates,
  windowsDesktop,
  runUpdate,
  updating,
}) {
  return (
    <div className="preferences">
      <section>
        <h2>Оформление</h2>
        <Design value={design} set={setDesign} />
      </section>
      <section>
        <h2>Эквалайзер</h2>
        <Equalizer values={eq} set={setEq} />
      </section>
      <Backups state={backups} />
      <section>
        <h3>Приложение</h3>
        <div className="chips">
          {!!folders.length && (
            <button className="pill" onClick={refresh}>
              Обновить папки · {folders.length}
            </button>
          )}
          <button className="pill" onClick={about}>
            О приложении
          </button>
          {onlineUpdates && (
            <button
              className="pill"
              disabled={!!updating}
              onClick={() => runUpdate(false)}
            >
              Проверить обновления
            </button>
          )}
          {windowsDesktop && (
            <button
              className="pill"
              disabled={!!updating}
              onClick={() => runUpdate(true)}
            >
              Обновить из файла
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
export function Workspace(props) {
  const {
    page,
    tracks,
    lists,
    setLists,
    log,
    launch,
    renderRow,
    view,
    section,
  } = props;
  return (
    <div role="main" className="workspace" key={page}>
      <div className="desk">
        {page !== "home" && <h1>{routes.find((r) => r[0] === page)[1]}</h1>}
        {page === "home" ? (
          <Home {...props} />
        ) : page === "settings" ? (
          <Preferences {...props} />
        ) : (
          <LibraryView
            key={view}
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
  applyCover,
  favorite,
  expand,
  queue,
}) {
  const active = !!track.file;
  return (
    <footer className="now">
      <div className="song-info">
        <button onClick={expand} title="Открыть плеер">
          <img crossOrigin="anonymous" src={cover} onLoad={applyCover} alt="" />
          <span>
            <b>{active ? track.title : "Открыть плеер"}</b>
            <small>
              {active ? track.artist || "Без исполнителя" : "Melo · демо"}
            </small>
          </span>
        </button>
        {active && (
          <button
            aria-pressed={!!track.favorite}
            title="Избранное"
            onClick={favorite}
          >
            <Heart size={18} fill={track.favorite ? "currentColor" : "none"} />
          </button>
        )}
      </div>
      <div className="transport">
        <div>
          <button title="Предыдущий" onClick={() => step(-1)}>
            <SkipBack size={20} fill="currentColor" />
          </button>
          <button
            className="play"
            title={playing ? "Пауза" : "Воспроизвести"}
            onClick={toggle}
          >
            {playing ? (
              <Pause size={19} fill="currentColor" />
            ) : (
              <Play size={19} fill="currentColor" />
            )}
          </button>
          <button title="Следующий" onClick={() => step(1)}>
            <SkipForward size={20} fill="currentColor" />
          </button>
        </div>
        <div>
          <small>{clock(time)}</small>
          <input
            type="range"
            aria-label="Позиция"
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
        <button title="Очередь" onClick={queue}>
          <ListMusic size={20} />
        </button>
        <button title="Звук" onClick={() => level(volume ? 0 : 0.72)}>
          {volume ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>
        <input
          type="range"
          aria-label="Громкость"
          max="1"
          step=".01"
          value={volume}
          style={{ "--p": 100 * volume + "%" }}
          onChange={(e) => level(+e.target.value)}
        />
        <button title="Развернуть плеер" onClick={expand}>
          <ChevronUp />
        </button>
      </div>
    </footer>
  );
}
