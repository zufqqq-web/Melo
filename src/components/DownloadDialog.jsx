import { useComponents, ComponentList } from "./Components";
import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Download } from "lucide-react";
import { tr } from "../i18n";
import { readTrack } from "../music";
import "../styles/studio.css";

function message(error) {
  switch (error) {
    case "url":
      return tr("Укажите ссылку HTTPS.");
    case "yt-dlp":
    case "ffmpeg":
      return tr("Проверьте компоненты в настройках Melo.");
    case "storage":
      return tr("Не удалось сохранить изменения. Проверьте свободное место.");
    default:
      return tr(
        "Не удалось скачать трек. Проверьте ссылку и размер файла (до 64 МБ).",
      );
  }
}

export function DownloadDialog({ importing, close, ready }) {
  const tools = useComponents();
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (importing.current) return fail(tr("Дождитесь завершения импорта"));
    const url = event.currentTarget.elements.link.value.trim();
    importing.current = true;
    setBusy(true);
    fail("");
    try {
      if (!tools.ready && !(await tools.run("install"))) return;
      if (!url) return;
      const bytes = await invoke("download_track", { url });
      const file = new File([bytes], "Melo.mp3", { type: "audio/mpeg" });
      const track = await readTrack(file);
      if (!track.duration) throw Error();
      const name = track.title.replace(/[\\/:*?"<>|]/g, "_").slice(0, 120);
      ready({
        ...track,
        id: crypto.randomUUID(),
        file: new File([file], name + ".mp3", { type: file.type }),
      });
      close();
    } catch (error) {
      fail(message(error));
    } finally {
      importing.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog
      className="studio"
      ref={dialog}
      aria-labelledby="download-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit}>
        <h2 id="download-title">{tr("Скачать по ссылке")}</h2>
        <label>
          {tr("Ссылка на трек")}
          <input
            type="url"
            name="link"
            required={!!tools.ready}
            placeholder="https://…"
            disabled={busy}
          />
        </label>
        <p>
          {tr(
            "Скачивайте только разрешённые материалы. После загрузки откроется студия. Нажмите «Сохранить», чтобы добавить трек в медиатеку.",
          )}
        </p>
        {(!tools.ready || tools.busy || tools.error) && (
          <ComponentList tools={tools} compact />
        )}
        {error && <p role="alert">{error}</p>}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            className="pill"
            disabled={busy}
            onClick={close}
          >
            {tr("Отмена")}
          </button>
          <button className="pill studio-save" disabled={busy || tools.busy}>
            <Download size={18} />
            {!tools.ready
              ? tr("Установить автоматически")
              : busy
                ? tr("Скачивание…")
                : tr("Скачать")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
