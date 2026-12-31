import { OverlayOptions } from "./VerseTools";
import { ThemeStudio } from "./ThemeStudio";
import { WindowsOptions } from "./Windows";
import { AudioChain, Parametric } from "./PlaybackTools";
import { LegalSettings } from "./LegalSettings";
import { Discord } from "./Discord";
import { trackIndex } from "./libraryState.js";
import { tr, languages } from "./i18n.js";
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
import { DeviceProfiles } from "./DeviceProfiles";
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
function Preferences({
  track,
  tracks,
  offsets,
  audio,
  graph,
  desktopLyrics,
  openTools,
  locale,
  switchLanguage,
  design,
  setDesign,
  eq,
  setEq,
  profiles,
  backups,
  folders,
  refresh,
  about,
  onlineUpdates,
  discord,
  windowsDesktop,
  runUpdate,
  updating,
}) {
  return (
    <div className="preferences">
      <section className="interface-settings">
        <label>
          {tr("Язык")}
          <select
            aria-label={tr("Язык")}
            value={locale}
            onChange={(e) => switchLanguage(e.target.value)}
          >
            {Object.entries(languages).map(([code, label]) => (
              <option key={code} lang={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div role="group" aria-label={tr("Стиль интерфейса")}>
          {["material", "glass"].map((style) => (
            <button
              key={style}
              className="pill"
              data-style-choice={style}
              aria-pressed={(design.style || "material") === style}
              onClick={() => setDesign({ ...design, style })}
            >
              {style === "glass" ? "Liquid Glass" : "Material"}
            </button>
          ))}
        </div>
        <div role="group" aria-label={tr("Тема")}>
          <span>{tr("Тема")}</span>
          {[
            ["dark", tr("Тёмная")],
            ["light", tr("Светлая")],
          ].map(([mode, title]) => (
            <button
              key={mode}
              data-scheme-choice={mode}
              className="pill"
              aria-pressed={(design.mode || "dark") === mode}
              onClick={() => setDesign({ ...design, mode })}
            >
              {title}
            </button>
          ))}
        </div>
      </section>
      {windowsDesktop && <WindowsOptions value={design} set={setDesign} />}
      <section>
        <h2>{tr("Оформление")}</h2>
        <Design value={design} set={setDesign} />
        <ThemeStudio value={design} set={setDesign} />
        {windowsDesktop && <OverlayOptions value={design} set={setDesign} />}
        <button
          type="button"
          role="switch"
          className="spectrum-toggle"
          aria-checked={design.spectrum !== false}
          onClick={() =>
            setDesign({ ...design, spectrum: design.spectrum === false })
          }
        >
          {tr("Фоновый спектр")}
          <span aria-hidden="true" />
        </button>
        <button
          type="button"
          role="switch"
          className="spectrum-toggle snow-toggle"
          aria-checked={design.snow === true}
          onClick={() => setDesign({ ...design, snow: !design.snow })}
        >
          {tr("Падающий снег")}
          <span aria-hidden="true" />
        </button>
        {design.snow === true && (
          <div
            className="snow-options"
            role="group"
            aria-label={tr("Стиль снега")}
          >
            {["classic", "pixel"].map((style) => (
              <button
                type="button"
                key={style}
                data-snow-style={style}
                className="pill"
                aria-pressed={
                  (design.snowStyle === "pixel" ? "pixel" : "classic") === style
                }
                onClick={() => setDesign({ ...design, snowStyle: style })}
              >
                {style === "pixel" ? tr("Пиксельный") : tr("Классический")}
              </button>
            ))}
          </div>
        )}
      </section>
      <section>
        <h2>{tr("Эквалайзер")}</h2>
        {windowsDesktop && (
          <DeviceProfiles {...{ profiles, eq, track, tracks, offsets }} />
        )}
        <Equalizer values={eq} set={setEq} />
        <Parametric {...{ profiles, design, setDesign }} />
      </section>
      <section className="interface-settings audio-settings">
        <h3>{tr("Текст и фон")}</h3>
        <label>
          {tr("Подсветка текста")}
          <select
            aria-label={tr("Подсветка текста")}
            value={design.sweep ? "sweep" : "words"}
            onChange={(e) =>
              setDesign({ ...design, sweep: e.target.value === "sweep" })
            }
          >
            <option value="words">{tr("Подсветка по словам")}</option>
            <option value="sweep">{tr("Заливка слева направо")}</option>
          </select>
        </label>
        {windowsDesktop && (
          <button
            className="spectrum-toggle"
            role="switch"
            aria-checked={desktopLyrics.enabled}
            onClick={desktopLyrics.toggle}
          >
            {tr("Текст поверх окон")}
            <span aria-hidden="true" />
          </button>
        )}
        <button
          className="spectrum-toggle"
          role="switch"
          aria-checked={!!design.dynamic}
          onClick={() => setDesign({ ...design, dynamic: !design.dynamic })}
        >
          {tr("Динамический фон")}
          <span aria-hidden="true" />
        </button>
      </section>
      <section className="interface-settings audio-settings playback-settings">
        <h3>{tr("Воспроизведение")}</h3>
        <AudioChain {...{ track, profiles, design, eq, audio, graph }} />
        <button className="pill" onClick={openTools}>
          {tr("Звук и таймер")}
        </button>
        <button
          className="spectrum-toggle"
          role="switch"
          aria-checked={!!design.waveform}
          onClick={() => setDesign({ ...design, waveform: !design.waveform })}
        >
          {tr("Волновая форма")}
          <span aria-hidden="true" />
        </button>
        <label>
          {tr("Нормализация громкости")}
          <select
            aria-label={tr("Нормализация громкости")}
            value={design.normalization || "off"}
            onChange={(e) =>
              setDesign({ ...design, normalization: e.target.value })
            }
          >
            <option value="off">{tr("Выключено")}</option>
            <option value="track">{tr("ReplayGain по треку")}</option>
            <option value="album">{tr("ReplayGain по альбому")}</option>
            <option value="auto">{tr("ReplayGain или RMS")}</option>
          </select>
        </label>
        <small>
          {tr(
            "Без тегов режим RMS выравнивает громкость по среднему уровню сигнала. Для чтения тегов старых треков обновите папки.",
          )}
        </small>
        <button
          className="spectrum-toggle"
          role="switch"
          aria-checked={!!design.gapless && !design.fade}
          onClick={() =>
            setDesign({
              ...design,
              gapless: !design.gapless || !!design.fade,
              fade: 0,
            })
          }
        >
          {tr("Без пауз (Gapless)")}
          <span aria-hidden="true" />
        </button>
        <small>
          {tr(
            "Gapless отключает плавный переход и применяется с начала следующего воспроизведения. Если декодирование не успевает или файл слишком большой, возможна пауза.",
          )}
        </small>
        <label className="fade-control">
          {tr("Плавный переход")} · {design.fade || 0} {tr("сек.")}
          <input
            type="range"
            min="0"
            max="10"
            step="1"
            value={design.fade || 0}
            onChange={(e) =>
              setDesign({
                ...design,
                gapless: false,
                fade: Number(e.target.value),
              })
            }
          />
        </label>
        <small>
          {tr(
            "При 0 сек. следующий трек загружается заранее и играет без наложения.",
          )}
        </small>
      </section>
      <Backups state={backups} />
      {windowsDesktop && <Discord state={discord} />}
      <section>
        <h3>{tr("Приложение")}</h3>
        <div className="chips">
          {!!folders.length && (
            <button className="pill" onClick={refresh}>
              {tr("Обновить папки · ")}
              {folders.length}
            </button>
          )}
          <button className="pill" onClick={about}>
            {tr("О приложении ")}
          </button>
          {onlineUpdates && (
            <button
              className="pill"
              disabled={!!updating}
              onClick={() => runUpdate(false)}
            >
              {tr("Проверить обновления ")}
            </button>
          )}
          {windowsDesktop && (
            <button
              className="pill"
              disabled={!!updating}
              onClick={() => runUpdate(true)}
            >
              {tr("Обновить из файла ")}
            </button>
          )}
        </div>
      </section>
      <LegalSettings locale={locale} />
    </div>
  );
}
export function Workspace(props) {
  const { page, tracks, lists, setLists, log, launch, renderRow, view } = props;
  return (
    <div role="main" className="workspace" key={page}>
      <div className="desk">
        {page !== "home" && <h1>{tr(routes.find((r) => r[0] === page)[1])}</h1>}
        {page === "home" ? (
          <Home {...props} />
        ) : page === "settings" ? (
          <Preferences {...props} />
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
