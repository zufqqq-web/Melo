import { safePeq } from "../experience";
import { readLocal } from "../preferences";
import { tr } from "../i18n.js";
import { useEffect, useLayoutEffect, useState, useRef } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { LogicalSize } from "@tauri-apps/api/dpi";
import { emptyLog, recordListen, equalizer, flat } from "../listening";
import { localDay } from "../insights";

export function useStored(name, initial, notify) {
  const key = "melo." + name;
  const [stored] = useState(() => readLocal(key, initial));
  const [value, set] = useState(stored.value);
  useEffect(() => {
    if (!stored.writable || sessionStorage.getItem("melo.restoring")) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      notify(tr("Не удалось сохранить данные. Проверьте свободное место."));
    }
  }, [value, key, notify]);
  return [value, set];
}

export function useListening(audio, track, notify) {
  const [log, save] = useStored("listening", emptyLog, notify);
  const latest = useRef(track);
  latest.current = track;
  useLayoutEffect(() => {
    const a = audio.current;
    if (!track.file) return;
    let last = null,
      pendingAt = null,
      pending = 0,
      first = true;
    function flush() {
      if (pending <= 0) return;
      const amount = pending,
        at = pendingAt,
        count = first,
        item = latest.current.id === track.id ? latest.current : track;
      pending = 0;
      first = false;
      save((old) => recordListen(old, item, amount, count, at));
    }
    function sample() {
      const pos = a.currentTime;
      if (last !== null && !a.seeking) {
        const delta = pos - last;
        if (delta > 0 && delta < 5) {
          const now = Date.now();
          if (pending && localDay(pendingAt) !== localDay(now)) flush();
          pendingAt = now;
          pending += delta;
        }
      }
      last = a.paused || a.seeking ? null : pos;
      if (pending >= (first ? 1 : 10)) flush();
    }
    function pause() {
      sample();
      flush();
      last = null;
    }
    function reset() {
      last = null;
    }
    function ended() {
      pause();
      first = true;
    }
    const events = {
      playing: sample,
      timeupdate: sample,
      pause,
      seeking: reset,
      seeked: sample,
      ended,
      cycle: ended,
    };
    for (const [name, fn] of Object.entries(events))
      a.addEventListener(name, fn);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      for (const [name, fn] of Object.entries(events))
        a.removeEventListener(name, fn);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
      flush();
    };
  }, [track.id]);
  return log;
}
export function useEqualizer(
  audio,
  notify,
  visualize,
  { profile, update },
  custom,
) {
  const [base, store] = useStored("eq", flat, notify);
  const values = profile?.eq ?? base;
  const peq = safePeq(profile ? profile.peq : custom);
  const graph = useRef(null);
  function apply(next, force = false) {
    try {
      if (
        !graph.current &&
        (force || visualize || next.some(Boolean) || peq.some((b) => b.db))
      )
        graph.current = equalizer(audio.current);
      if (!graph.current) return true;
      graph.current.set(next, peq);
      graph.current
        .resume()
        .catch(() => notify(tr("Для включения звука нажмите «Воспроизвести»")));
      return true;
    } catch {
      notify(tr("Эквалайзер недоступен на этом устройстве"));
      return false;
    }
  }
  useEffect(() => {
    if (graph.current || audio.current?.some((element) => !element.paused))
      apply(values);
  }, [values, peq]);
  return [
    values,
    (next) => {
      if (profile) update({ ...profile, eq: next });
      else store(next);
    },
    (force = false) => apply(values, force),
    graph,
    base,
  ];
}

export function useMini(notify) {
  const [mini, change] = useState(false);
  const previous = useRef(null),
    busy = useRef(false);
  async function toggle() {
    if (busy.current) return;
    busy.current = true;
    const w = getCurrentWindow();
    async function restore() {
      const old = previous.current;
      await w.setAlwaysOnTop(false);
      await w.setMinSize(new LogicalSize(840, 650));
      if (old) {
        await w.setSize(old.size);
        await w.setPosition(old.position);
        if (old.max) await w.maximize();
      }
      previous.current = null;
      change(false);
    }
    try {
      if (mini) await restore();
      else {
        if (await w.isFullscreen()) await w.setFullscreen(false);
        if (document.fullscreenElement) await document.exitFullscreen();
        const max = await w.isMaximized();
        if (max) await w.unmaximize();
        previous.current = {
          max,
          size: await w.innerSize(),
          position: await w.outerPosition(),
        };
        await w.setMinSize(new LogicalSize(340, 138));
        await w.setSize(new LogicalSize(416, 158));
        await w.setAlwaysOnTop(true);
        change(true);
      }
    } catch {
      try {
        await restore();
      } catch {}
      notify(tr("Не удалось переключить мини-плеер"));
    } finally {
      busy.current = false;
    }
  }
  return [mini, toggle];
}
