import { positionWriter } from "../preferences";
import { useLayoutEffect, useRef } from "react";
import { tr } from "../i18n";

// Keep time updates small even with a large queue. Save on seek/pause as well
// because WebView2 shutdown doesn't guarantee a final pagehide event.
export function useSession(audio, q, access, notify) {
  const failed = useRef(false);
  useLayoutEffect(() => {
    if (!access) return;
    function save(key, value) {
      if (sessionStorage.getItem("melo.restoring")) return;
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        if (!failed.current) notify(tr("Не удалось сохранить настройки Melo"));
        failed.current = true;
      }
    }
    if (access.queue) save("melo.queue", q);
    if (!access.position || !q.order.length) return;
    const el = audio.current;
    const write = positionWriter((time) =>
      save("melo.position", { id: q.current, time }),
    );
    const checkpoint = (event) => {
      if (el.readyState) write(el.currentTime, event?.type !== "timeupdate");
    };
    const events = ["timeupdate", "seeked", "pause"];
    for (const name of events) el.addEventListener(name, checkpoint);
    window.addEventListener("pagehide", checkpoint);
    checkpoint();
    return () => {
      for (const name of events) el.removeEventListener(name, checkpoint);
      window.removeEventListener("pagehide", checkpoint);
    };
  }, [audio, q, access, notify]);
}
