import React, { useRef, useState, useEffect } from "react";
import { tr } from "../i18n.js";
import {
  makeQueue,
  editQueue,
  toggleShuffle,
  target,
  visit,
} from "../queueState";
import { trackIndex } from "../libraryState";
export function usePlayback({
  q,
  setQ,
  tracks,
  store,
  track,
  audio,
  glass,
  repeat,
  notify,
}) {
  const [time, tick] = useState(18),
    [playing, play] = useState(false),
    [duration, length] = useState(64);
  const auto = useRef(false);
  const start = React.useCallback(() => {
    audio.current.play().catch((e) => {
      if (e.name !== "AbortError") notify(tr("Не удалось воспроизвести файл"));
    });
  }, []);
  useEffect(() => {
    if (track.file || !playing) return;
    const timer = setInterval(() => tick((v) => Math.min(64, v + 0.1)), 100);
    return () => clearInterval(timer);
  }, [playing, track.id]);
  useEffect(() => {
    if (!track.file && time >= 64) {
      tick(0);
      if (!repeat) play(false);
    }
  }, [time]);
  const playButton = useRef(null);
  const pulse = useRef(null);
  const toggle = React.useCallback(() => {
    if (!track.file) play(!playing);
    else if (audio.current.paused) start();
    else audio.current.pause();
    const button = playButton.current;
    if (
      button &&
      !glass &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const from = button.offsetWidth;
      pulse.current?.cancel();
      const width = button.offsetWidth;
      pulse.current = button.animate(
        [
          { width: from + "px", easing: "cubic-bezier(.2,0,.2,1)" },
          {
            width: Math.round(width * 1.32) + "px",
            offset: 0.36,
            easing: "cubic-bezier(.3,0,.15,1)",
          },
          { width: width + "px" },
        ],
        { duration: 430 },
      );
    }
  }, [track.file, playing, start, glass]);
  const seek = React.useCallback(
    (v) => {
      v = Math.max(0, Math.min(duration, v));
      if (track.file) audio.current.currentTime = v;
      tick(v);
    },
    [duration, track.file],
  );

  const nextId = target(q, 1, repeat, true);
  const next = nextId !== q.current ? trackIndex(tracks).get(nextId) : null;
  function apply(updated, autoplay) {
    if (updated.current !== q.current) auto.current = autoplay;
    else if (autoplay) {
      seek(0);
      if (track.file) start();
      else play(true);
    }
    setQ(updated);
  }
  function choose(t, group) {
    const items = group?.items ?? store.items();
    apply(
      makeQueue(
        items.map((x) => x.id),
        t.id,
        q.random,
        group?.title,
      ),
      true,
    );
  }
  function mix() {
    setQ(toggleShuffle(q));
  }
  function edit(action, id, to) {
    if (action === "play") return apply(visit(q, id), true);
    if (action === "reset")
      return setQ(
        makeQueue(
          store.items().map((t) => t.id),
          q.current,
          q.random,
        ),
      );
    const updated = editQueue(q, action, id, to);
    if (updated.current !== q.current) auto.current = playing;
    setQ(updated);
  }
  function step(dir, ended = false) {
    if (!track.file) {
      seek(dir < 0 ? 0 : Math.min(time + 8, 64));
      return;
    }
    const id = target(q, dir, repeat, ended);
    if (id == null) {
      if (ended) {
        play(false);
        seek(0);
      } else if (dir < 0) seek(0);
      return;
    }
    apply(visit(q, id, dir), true);
  }
  return {
    time,
    playing,
    duration,
    tick,
    play,
    length,
    auto,
    start,
    playButton,
    toggle,
    seek,
    choose,
    step,
    next,
    mix,
    edit,
  };
}
