import React, { useLayoutEffect, useRef } from "react";
import { tr } from "../i18n";
import { mediaUrl, releaseUrl } from "../desktop";
import { createDecks } from "../playback";
import { PcmDeck } from "../pcmDeck";

export function AudioDecks({
  audio,
  pair,
  track,
  next,
  volume,
  fade,
  auto,
  resume,
  start,
  play,
  tick,
  length,
  activate,
  ended,
  notify,
  graph,
  gapless,
  loopOne,
  normalization,
  speed,
}) {
  const first = useRef(),
    second = useRef(),
    deck = useRef(),
    ports = useRef(),
    latest = useRef();
  latest.current = { activate, ended, notify, next, track };
  useLayoutEffect(() => {
    pair.current = [first.current, second.current];
    ports.current = pair.current.map(
      (el) =>
        new PcmDeck(el, () => {
          if (!graph.current) latest.current.activate(true);
          return graph.current;
        }),
    );
    deck.current = createDecks(ports.current, mediaUrl, releaseUrl);
    return () => {
      deck.current.close();
      ports.current.forEach((p) => p.dispose());
    };
  }, []);
  const shouldStart = useRef(false);
  useLayoutEffect(() => {
    const el = (audio.current = deck.current.select(track, auto.current));
    shouldStart.current = !!(track.file && auto.current && el.paused);
    auto.current = false;
    play(!el.paused);
    tick(track.file ? el.currentTime : 18);
    const duration = () =>
      length(Number.isFinite(el.duration) ? el.duration : track.duration);
    duration();
    if (!track.file) return;
    const metadata = () => {
      duration();
      const saved = resume.current;
      resume.current = null;
      if (
        saved?.id === track.id &&
        el.paused &&
        saved.time > 0 &&
        saved.time < el.duration
      )
        el.currentTime = saved.time;
    };
    const events = {
      timeupdate: () => tick(el.currentTime),
      durationchange: duration,
      loadedmetadata: metadata,
      play: () => {
        latest.current.activate();
        play(true);
      },
      pause: () => {
        if (!el.ended) deck.current.reset();
        play(false);
      },
      seeking: () => deck.current.reset(),
      ended: () => {
        if (latest.current.next) deck.current.advance();
        latest.current.ended();
      },
      error: () => {
        if (el.element.hasAttribute("src"))
          latest.current.notify(tr("Формат аудио не поддерживается"));
      },
    };
    for (const [name, fn] of Object.entries(events))
      el.addEventListener(name, fn);
    if (el.readyState) metadata();
    return () => {
      for (const [name, fn] of Object.entries(events))
        el.removeEventListener(name, fn);
    };
  }, [track.id]);
  useLayoutEffect(() => {
    const active = audio.current;
    const spare = ports.current.find((p) => p !== active);
    if (active.scheduled && (!gapless || spare.track?.id !== next?.id))
      active.cancelNext();
    deck.current.prepare(next);
    const options = {
      speed,
      gapless,
      mode: normalization,
      loop: false,
      next: null,
    };
    spare.configure(next, options);
    active.configure(track, {
      ...options,
      loop: loopOne,
      next: next ? spare : null,
    });
    if (shouldStart.current) {
      shouldStart.current = false;
      start();
    }
  }, [
    track.id,
    next?.id,
    normalization,
    speed,
    gapless,
    loopOne,
    track.replayGain,
    next?.replayGain,
  ]);
  useLayoutEffect(() => {
    const mix = () => deck.current.mix(fade, volume);
    mix();
    if (!fade || !next) return;
    const timer = setInterval(mix, 30);
    return () => clearInterval(timer);
  }, [fade, volume, next?.id, track.id]);
  return (
    <>
      <audio ref={first} crossOrigin="anonymous" preload="auto" />
      <audio ref={second} crossOrigin="anonymous" preload="auto" />
    </>
  );
}
