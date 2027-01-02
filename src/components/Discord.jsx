import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { windowsDesktop } from "../desktop";
import { useStored } from "../hooks/usePlayer";
import { presence, validClient } from "../presence";
import { tr } from "../i18n";
const send = (request) =>
  invoke("discord_presence", { request }).catch(() => false);
export function useDiscord(audio, track, playing, notify) {
  const [prefs, set] = useStored(
    "discord",
    { enabled: false, client: "1587766228909559860" },
    notify,
  );
  const [connected, status] = useState(false);
  useEffect(() => {
    if (!windowsDesktop || !prefs.enabled || !validClient(prefs.client)) return;
    const a = audio.current;
    let generation = 0,
      active = true,
      timer;
    async function sync() {
      clearTimeout(timer);
      const version = generation;
      const request = presence(prefs.client, track, a);
      const ok = await send(request);
      if (!active || version !== generation) return;
      status(!!request && ok);
      if (request) timer = setTimeout(sync, ok ? 30000 : 10000);
    }
    function schedule() {
      generation++;
      clearTimeout(timer);
      timer = setTimeout(sync, 180);
    }
    const events = [
      "playing",
      "pause",
      "seeked",
      "ratechange",
      "durationchange",
      "ended",
    ];
    events.forEach((name) => a.addEventListener(name, schedule));
    schedule();
    return () => {
      active = false;
      clearTimeout(timer);
      events.forEach((name) => a.removeEventListener(name, schedule));
      send(null);
      status(false);
    };
  }, [prefs, track.id, track.title, track.artist, track.discordImage]);
  return { prefs, set, connected, playing };
}
export function Discord({ state: { prefs, set, connected, playing } }) {
  return (
    <section className="discord-settings">
      <button
        className="spectrum-toggle"
        role="switch"
        aria-checked={prefs.enabled}
        onClick={() => set({ ...prefs, enabled: !prefs.enabled })}
      >
        Discord Rich Presence
        <span aria-hidden="true" />
      </button>
      <small>
        {tr(
          "Показывать трек, исполнителя и прогресс в Discord. На паузе статус скрывается.",
        )}
      </small>
      {prefs.enabled && (
        <>
          <small role="status">
            {connected
              ? tr("Подключено")
              : playing
                ? tr("Ожидаем Discord")
                : tr("Ожидаем воспроизведения")}
          </small>
        </>
      )}
    </section>
  );
}
