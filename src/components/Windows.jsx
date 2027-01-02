import React, { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { windowsDesktop } from "../desktop";
import { tr } from "../i18n";

export function useWindows({
  track,
  playing,
  toggle,
  step,
  notify,
  design,
  setDesign,
}) {
  const command = React.useEffectEvent(({ payload }) => {
    if (payload === "previous" || payload === "next")
      step(payload === "next" ? 1 : -1);
    else if (payload === "toggle" || payload === (playing ? "pause" : "play"))
      toggle();
  });
  useEffect(() => {
    if (!windowsDesktop) return;
    const stop = listen("transport", command);
    return () => {
      stop.then((f) => f());
    };
  }, []);
  useEffect(() => {
    if (!windowsDesktop) return;
    invoke("now_playing", {
      title: track.file ? track.title : "",
      artist: track.artist || "",
      playing,
    }).catch(() => {});
  }, [track.file, track.title, track.artist, playing]);
  useEffect(() => {
    if (!windowsDesktop) return;
    let live = true;
    invoke("windows_options", {
      tray: !!design.tray,
      keys: !!design.keys,
    }).catch(() => {
      if (!live || !(design.tray || design.keys)) return;
      notify(tr("Проверь доступность трея и горячих клавиш"));
      setDesign((d) => ({ ...d, keys: false, tray: false }));
    });
    return () => {
      live = false;
    };
  }, [design.tray, design.keys]);
}
export function WindowsOptions({ value, set }) {
  const [start, change] = useState(null),
    [failed, error] = useState(false);
  useEffect(() => {
    invoke("startup", { enabled: null })
      .then(change)
      .catch(() => error(true));
  }, []);
  return (
    <section>
      <h2>Windows</h2>
      {[
        [tr("Закрывать в трей"), "tray"],
        [tr("Глобальные клавиши") + " · Ctrl + Alt + ← / Space / →", "keys"],
        [tr("Автозапуск"), "start"],
      ].map(([label, key]) => (
        <button
          className="spectrum-toggle system-switch"
          role="switch"
          key={key}
          disabled={key === "start" && start === null}
          aria-checked={key === "start" ? !!start : !!value[key]}
          onClick={() =>
            key === "start"
              ? invoke("startup", { enabled: !start })
                  .then((v) => {
                    change(v);
                    error(false);
                  })
                  .catch(() => error(true))
              : set({ ...value, [key]: !value[key] })
          }
        >
          {label}
          <span />
        </button>
      ))}
      {failed && <p role="alert">{tr("Автозапуск недоступен")}</p>}
    </section>
  );
}
