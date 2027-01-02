import { duet, translations } from "../verses";
import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { lyricIndex } from "../music";
import { lineFill } from "../experience";
import { tr } from "../i18n";
export function useDesktopLyrics({
  track,
  local,
  offset,
  audio,
  playing,
  glow,
  sweep,
  options,
  notify,
}) {
  const [enabled, set] = useState(false);
  const busy = useRef(false);
  async function toggle() {
    if (busy.current) return;
    busy.current = true;
    try {
      await invoke("desktop_lyrics", { visible: !enabled });
      set(!enabled);
    } catch {
      notify(tr("Не удалось открыть окно текста"));
    } finally {
      busy.current = false;
    }
  }
  const lines = track.selectedLyrics?.lines ?? local;
  useEffect(() => {
    if (!enabled) return;
    const translated = translations(track.translation, lines);
    const channel = new BroadcastChannel("melo.desktop.lyrics");
    let previous = "";
    function send(force = false) {
      const a = audio.current;
      const now = (a?.currentTime || 0) - offset / 1000;
      const index = lines ? lyricIndex(lines, now) : -1;
      const line = lines?.[index],
        next = lines?.[index + 1];
      const text = line ? duet(line).text : track.title;
      const fill =
        sweep && line
          ? Math.round(
              100 * lineFill(line, next, now, a?.duration - offset / 1000),
            )
          : 100;
      const key = index + "/" + fill;
      if (force || previous !== key)
        channel.postMessage({
          text,
          fill,
          glow,
          options,
          next:
            options?.second === "none"
              ? ""
              : options?.second === "translation"
                ? translated[index] || ""
                : next
                  ? duet(next).text
                  : line
                    ? ""
                    : track.artist || "",
        });
      previous = key;
    }
    channel.onmessage = ({ data }) => {
      if (data.closed) set(false);
      if (data.ready) send(true);
    };
    const media = audio.current;
    const sync = () => send(true);
    const close = () => channel.postMessage({ close: true });
    window.addEventListener("pagehide", close);
    media?.addEventListener("seeked", sync);
    send(true);
    const timer = playing ? setInterval(send, sweep ? 40 : 120) : null;
    return () => {
      clearInterval(timer);
      channel.close();
      media?.removeEventListener("seeked", sync);
      window.removeEventListener("pagehide", close);
    };
  }, [enabled, track, offset, lines, audio, playing, sweep, glow, options]);
  return { enabled, toggle };
}
