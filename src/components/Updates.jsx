import React, { useState, useEffect } from "react";
import { AudioLines, X, RefreshCw, FolderOpen } from "lucide-react";
import { version } from "../../package.json";
import playerLicense from "../../LICENSE?raw";
import { desktop, windowsDesktop, updateMelo } from "../desktop";
import { Icon } from "./PlayerParts";
import { tr } from "../i18n";
export function useUpdates(importing, show, notify) {
  const [updating, setUpdating] = useState("");
  const [onlineUpdates, setOnlineUpdates] = useState(false);
  useEffect(() => {
    if (!windowsDesktop) return;
    updateMelo(false, true)
      .then((message) => {
        setOnlineUpdates(message !== null);
        if (message?.startsWith("version:"))
          notify(
            tr("Доступна Melo") +
              " " +
              message.slice(8) +
              " · " +
              tr("Настройки") +
              " → " +
              tr("Проверить обновления"),
          );
      })
      .catch(() => setOnlineUpdates(true));
  }, []);

  async function runUpdate(file) {
    show(false);
    if (importing.current) return notify(tr("Дождитесь завершения импорта"));
    if (updating) return;
    setUpdating(file ? tr("Проверка пакета Melo…") : tr("Обновление Melo…"));
    try {
      notify(tr(await updateMelo(file)));
    } catch (error) {
      notify(tr(String(error)));
    } finally {
      setUpdating("");
    }
  }
  return { updating, onlineUpdates, runUpdate };
}
export function About({ about, updating, onlineUpdates, runUpdate }) {
  return (
    <dialog ref={about} className="about" aria-labelledby="about-title">
      <div className="flex items-center justify-between">
        <h2 id="about-title">{tr("О приложении")}</h2>
        <Icon
          icon={X}
          label={tr("Закрыть")}
          onClick={() => about.current.close()}
        />
      </div>
      <div className="about-brand">
        <AudioLines size={42} strokeWidth={2.5} />
        <div>
          <strong>Melo</strong>
          <p>
            {tr("Версия ")}
            {version} ·{" "}
            {windowsDesktop ? "Windows x64" : desktop ? tr("ПК") : tr("Веб")}
          </p>
        </div>
      </div>
      <h3>
        {tr("Что нового в ")}
        {version}
      </h3>
      <ul>
        <li>{tr("Плавная подсветка текста, профили треков, параметрический EQ и таймер сна.")}</li>
      </ul>
      <details className="player-license">
        <summary>GNU GPL v3.0 · GPL-3.0-only</summary>
        <p>© Melo · zufqqq-web</p>
        <p>
          {tr(
            "Плеер можно изменять и распространять по GNU GPL версии 3. Гарантии ограничены условиями лицензии и применимым законом.",
          )}
        </p>
        <pre tabIndex={0}>{playerLicense}</pre>
      </details>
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
              <RefreshCw size={18} />
              {tr(" Проверить обновления ")}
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
            <FolderOpen size={18} />
            {tr(" Обновить из файла ")}
          </button>
        </div>
      )}
    </dialog>
  );
}
