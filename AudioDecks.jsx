import React, { useLayoutEffect, useRef } from "react";
import { tr } from "./i18n";
import { mediaUrl, releaseUrl } from "./desktop";
import { createDecks } from "./playback";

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
}) {
  const first = useRef(),
    second = useRef(),
    deck = useRef();
  useLayoutEffect(() => {
    pair.current = [first.current, second.current];
    deck.current = createDecks(pair.current, mediaUrl, releaseUrl);
    return () => deck.current.close();
  }, []);
  useLayoutEffect(() => {
    const el = (audio.current = deck.current.select(track, auto.current));
    play(!el.paused);
    tick(track.file ? el.currentTime : 18);
    length(Number.isFinite(el.duration) ? el.duration : track.duration);
    if (track.file && auto.current && el.paused) start();
    auto.current = false;
  }, [track.id]);
  useLayoutEffect(() => {
    deck.current.prepare(next);
  }, [track.id, next?.id]);
  useLayoutEffect(() => {
    const mix = () => deck.current.mix(fade, volume);
    mix();
    if (!fade || !next) return;
    const timer = setInterval(mix, 30);
    return () => clearInterval(timer);
  }, [fade, volume, next?.id, track.id]);
  const active = (fn) => (e) => {
    if (e.currentTarget === audio.current && track.file) fn(e.currentTarget);
  };
  const events = {
    crossOrigin: "anonymous",
    preload: "auto",
    onTimeUpdate: active((el) => tick(el.currentTime)),
    onLoadedMetadata: active((el) => {
      if (Number.isFinite(el.duration)) {
        length(el.duration);
        const saved = resume.current;
        resume.current = null;
        if (
          saved?.id === track.id &&
          el.paused &&
          saved.time > 0 &&
          saved.time < el.duration
        )
          el.currentTime = saved.time;
      }
    }),
    onPlay: active(() => {
      activate();
      play(true);
    }),
    onPause: active((el) => {
      if (!el.ended) deck.current.reset();
      play(false);
    }),
    onSeeking: active(() => deck.current.reset()),
    onEnded: active(() => {
      if (next) deck.current.advance();
      ended();
    }),
    onError: active((el) => {
      if (el.hasAttribute("src")) notify(tr("Формат аудио не поддерживается"));
    }),
  };
  return (
    <>
      <audio ref={first} {...events} />
      <audio ref={second} {...events} />
    </>
  );
}
