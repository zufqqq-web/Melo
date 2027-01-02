import React, { useEffect, useSyncExternalStore } from "react";
import { Channel, invoke } from "@tauri-apps/api/core";
import { tr } from "../i18n";

const listeners = new Set();
let state = { status: null, busy: false, progress: "", error: "", result: "" };
function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function publish(fields) {
  state = { ...state, ...fields };
  listeners.forEach((fn) => fn());
}
async function run(action) {
  if (state.busy) return false;
  publish({ busy: true, error: "", result: "", progress: "check" });
  try {
    const progress = new Channel();
    progress.onmessage = (value) => publish({ progress: value });
    const status =
      action === "status"
        ? await invoke("component_status")
        : await invoke("install_components", {
            force: action === "reinstall",
            progress,
          });
    publish({
      status,
      result: action === "status" ? "" : status.changed ? "done" : "latest",
    });
    return true;
  } catch (error) {
    publish({ error: String(error) });
    return false;
  } finally {
    publish({ busy: false, progress: "" });
  }
}

export function useComponents() {
  const data = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    run("status");
  }, []);
  return { ...data, run, ready: data.status?.versions.every(Boolean) };
}

function problem(error) {
  switch (error) {
    case "integrity":
      return tr("Проверка компонентов не пройдена. Повторите установку.");
    case "storage":
      return tr("Не удалось сохранить изменения. Проверьте свободное место.");
    case "busy":
      return tr("Дождитесь завершения импорта");
    default:
      return tr(
        "Не удалось загрузить компоненты. Проверьте подключение к интернету.",
      );
  }
}

export function ComponentList({ tools, compact = false }) {
  const { status, busy, progress, error, result } = tools;
  return (
    <div className="grid gap-3">
      {status && (
        <dl className="grid gap-2">
          {["yt-dlp", "FFmpeg", "ffprobe"].map((name, i) => (
            <div key={name} className="flex justify-between items-center gap-3">
              <dt className="font-bold">{name}</dt>
              <dd className="truncate text-sm" title={status.versions[i] || ""}>
                {status.versions[i] || tr("Не установлен")}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {(!compact || !tools.ready) && (
        <p>
          {status?.managed
            ? "%LOCALAPPDATA%\\Melo\\tools"
            : tr(
                "Melo загрузит компоненты с GitHub и gyan.dev. Системные файлы останутся без изменений.",
              )}
        </p>
      )}
      {busy && (
        <div role="status">
          {progress === "check" || progress === "inspect"
            ? tr("Проверка версий…")
            : progress === "verify"
              ? tr("Распаковка и проверка…")
              : progress}
        </div>
      )}
      {result && (
        <div role="status">
          {result === "done"
            ? tr("Компоненты установлены")
            : tr("Установлены последние версии")}
        </div>
      )}
      {error && <div role="alert">{problem(error)}</div>}
    </div>
  );
}

export function Components() {
  const tools = useComponents();
  return (
    <section className="grid gap-4 content-start">
      <h2>{tr("Компоненты")}</h2>
      <ComponentList tools={tools} />
      <div className="flex gap-2 flex-wrap">
        <button
          className="pill"
          disabled={tools.busy}
          onClick={() => tools.run("update")}
        >
          {tools.ready ? tr("Обновить") : tr("Установить автоматически")}
        </button>
        {(tools.ready || tools.status?.managed) && (
          <button
            className="pill"
            disabled={tools.busy}
            onClick={() => tools.run("reinstall")}
          >
            {tr("Переустановить")}
          </button>
        )}
      </div>
    </section>
  );
}
