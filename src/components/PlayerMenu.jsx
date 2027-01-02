import { LyricsSettings } from "./LyricsSettings";
import { Sheet } from "./Explore";
import React from "react";
import { tr } from "../i18n";
import { Icon } from "./PlayerParts";
import { windowsDesktop } from "../desktop";
import { patchTheme } from "../themeProfiles";
import {
  Type,
  Mic2,
  ListMusic,
  Ellipsis,
  SlidersHorizontal,
  Paintbrush,
  Monitor,
  ListPlus,
  Pencil,
  Timer,
  Languages,
  Search,
  FileText,
  RefreshCw,
} from "lucide-react";
const Selection = React.lazy(() =>
  import("./GlassEffects").then((m) => ({ default: m.Selection })),
);

export function PlayerMenu({
  focus,
  queue,
  tab,
  glass,
  show,
  menu,
  showTools,
  setDesign,
  activeDesign,
  desktopLyrics,
  track,
  openSheet,
  editTrack,
  editOffset,
  editingOffset,
  patch,
  manual,
  showLrc,
  reload,
  retry,
}) {
  const [layoutOpen, openLayout] = React.useState(false);
  return (
    <>
      {layoutOpen && (
        <Sheet title={tr("Настройки текста")} close={() => openLayout(false)}>
          <LyricsSettings
            dialog
            value={activeDesign}
            change={(fields) =>
              setDesign((d) => patchTheme(d, activeDesign.key, fields))
            }
          />
        </Sheet>
      )}
      <div
        inert={focus}
        className="side-tools flex items-center justify-between relative"
      >
        <div className="tabs flex">
          <button className={!queue ? "on" : ""} onClick={() => tab(false)}>
            {glass && !queue && (
              <React.Suspense fallback={null}>
                <Selection />
              </React.Suspense>
            )}
            <Mic2 size={18} />
            {tr("Текст ")}
          </button>
          <button className={queue ? "on" : ""} onClick={() => tab(true)}>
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
                show(false);
                tab(false);
                openLayout(true);
              }}
            >
              <Type />
              {tr("Настройки текста")}
            </button>
            <button
              onClick={() => {
                setDesign((d) =>
                  patchTheme(d, activeDesign.key, {
                    sweep: !activeDesign.sweep,
                  }),
                );
                tab(false);
                show(false);
              }}
            >
              <Paintbrush />
              {activeDesign.sweep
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
    </>
  );
}
