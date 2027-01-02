import { OverlayOptions } from "./VerseTools";
import { ThemeStudio } from "./ThemeStudio";
import { Components } from "./Components";
import { WindowsOptions } from "./Windows";
import { AudioChain, Parametric } from "./PlaybackTools";
import { LegalSettings } from "./LegalSettings";
import { Discord } from "./Discord";
import { DeviceProfiles } from "./DeviceProfiles";
import { Backups } from "./Backups";
import React from "react";
import { Design, Equalizer } from "./Explore";
import { tr, languages } from "../i18n";
import { patchTheme } from "../themeProfiles";
export default function Preferences({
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
  activeDesign,
  previewGeneral,
  setPreviewGeneral,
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
  const trackTheme = !!track.visual && !previewGeneral;
  const change = (patch) =>
    setDesign((d) => patchTheme(d, activeDesign.key, patch));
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
        {track.visual && (
          <div role="group" aria-label={tr("Оформление")}>
            <button
              className="pill"
              aria-pressed={trackTheme}
              onClick={() => setPreviewGeneral(false)}
            >
              {tr("Тема трека")}
            </button>
            <button
              className="pill"
              aria-pressed={!trackTheme}
              onClick={() => setPreviewGeneral(true)}
            >
              {tr("Общая тема")}
            </button>
          </div>
        )}
        <div role="group" aria-label={tr("Тема")}>
          <span>{tr("Тема")}</span>
          {[
            ["dark", tr("Тёмная")],
            ["light", tr("Светлая")],
            ["auto", tr("Авто · как в системе")],
          ].map(([mode, title]) => (
            <button
              key={mode}
              data-scheme-choice={mode}
              className="pill"
              aria-pressed={
                ((trackTheme && track.visual.mode) || design.mode || "dark") ===
                mode
              }
              onClick={() => {
                if (trackTheme && track.visual.mode) setPreviewGeneral(true);
                setDesign({ ...design, mode });
              }}
            >
              {title}
            </button>
          ))}
        </div>
      </section>
      {windowsDesktop && <Components />}
      {windowsDesktop && <WindowsOptions value={design} set={setDesign} />}
      <section>
        <h2>{tr("Оформление")}</h2>
        <p>
          {tr(
            "Оформление сохраняется отдельно для каждого стиля, режима и палитры.",
          )}
        </p>
        <Design
          value={activeDesign}
          choose={(theme) => {
            if (trackTheme && track.visual.theme) setPreviewGeneral(true);
            setDesign((d) => ({ ...d, theme }));
          }}
          change={change}
        />
        <ThemeStudio value={activeDesign} set={setDesign} />
        {windowsDesktop && <OverlayOptions value={design} set={setDesign} />}
        <button
          type="button"
          role="switch"
          className="spectrum-toggle"
          aria-checked={activeDesign.spectrum !== false}
          onClick={() => change({ spectrum: activeDesign.spectrum === false })}
        >
          {tr("Фоновый спектр")}
          <span aria-hidden="true" />
        </button>
        <button
          type="button"
          role="switch"
          className="spectrum-toggle snow-toggle"
          aria-checked={activeDesign.snow === true}
          onClick={() => change({ snow: !activeDesign.snow })}
        >
          {tr("Падающий снег")}
          <span aria-hidden="true" />
        </button>
        {activeDesign.snow === true && (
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
                  (activeDesign.snowStyle === "pixel" ? "pixel" : "classic") ===
                  style
                }
                onClick={() => change({ snowStyle: style })}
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
        <button
          className="spectrum-toggle"
          role="switch"
          aria-checked={activeDesign.glow}
          onClick={() => change({ glow: !activeDesign.glow })}
        >
          {tr("Свечение текста")}
          <span aria-hidden="true" />
        </button>
        <label>
          {tr("Подсветка текста")}
          <select
            aria-label={tr("Подсветка текста")}
            value={activeDesign.sweep ? "sweep" : "words"}
            onChange={(e) => change({ sweep: e.target.value === "sweep" })}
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
          aria-checked={!!activeDesign.dynamic}
          onClick={() => change({ dynamic: !activeDesign.dynamic })}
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
