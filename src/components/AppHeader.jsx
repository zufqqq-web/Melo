import React from "react";
import { tr } from "../i18n";
import { Icon } from "./PlayerParts";
import { Dock } from "./Workspace";
import { desktop, windowsDesktop } from "../desktop";
import {
  Download,
  AudioLines,
  ChevronDown,
  PictureInPicture2,
  Library,
  FolderOpen,
  Plus,
  Minimize,
  Maximize,
} from "lucide-react";
export function AppHeader({
  focus,
  page,
  go,
  previous,
  collapse,
  toggleMini,
  restored,
  progress,
  backups,
  openCollection,
  nativePick,
  download,
  folder,
  open,
  full,
  toggleFull,
}) {
  return (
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
            {windowsDesktop && (
              <Icon
                icon={Download}
                label={tr("Скачать по ссылке")}
                disabled={!restored || !!progress || backups.busy}
                onClick={download}
              />
            )}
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
  );
}
