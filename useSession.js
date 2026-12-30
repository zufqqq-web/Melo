import { useLayoutEffect, useRef } from "react";
import { tr } from "./i18n";

// Keep time updates small even with a large queue. Save on seek/pause as well
// because WebView2 shutdown doesn't guarantee a final pagehide event.
export function useSession(audio, q, writable, notify) {
  const failed = useRef(false);
  useLayoutEffect(() => {
    if (!writable) return;
    function save(key, value) {
      if (sessionStorage.getItem("melo.restoring")) return;
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        if (!failed.current) notify(tr("Не удалось сохранить настройки Melo"));
        failed.current = true;
      }
    }
    save("melo.queue", q);
    if (!q.order.length) return;
    const el = audio.current;
    const checkpoint = () => {
      if (el.readyState)
        save("melo.position", { id: q.current, time: el.currentTime });
    };
    const events = ["timeupdate", "seeked", "pause"];
    for (const name of events) el.addEventListener(name, checkpoint);
    window.addEventListener("pagehide", checkpoint);
    checkpoint();
    return () => {
      for (const name of events) el.removeEventListener(name, checkpoint);
      window.removeEventListener("pagehide", checkpoint);
    };
  }, [audio, q, writable, notify]);
}
