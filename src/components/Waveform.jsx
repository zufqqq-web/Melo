import React, { useState, useEffect } from "react";
import { peaks } from "../experience";
import { canDecode } from "../loudness";
import { mediaUrl, releaseUrl } from "../desktop";
const cache = new WeakMap();
export function Waveform({ track, audio, time, duration }) {
  const [result, set] = useState(null);
  useEffect(() => {
    const file = track.file;
    if (!file) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function read() {
      let shape = cache.get(file);
      if (!shape) {
        const deck = audio.current;
        let buffer = deck?.buffer || (await deck?.decoding);
        if (!buffer) {
          if (!canDecode(track, 16000) || signal.aborted) return;
          const url = mediaUrl(file);
          try {
            const response = await fetch(url, { signal });
            if (!response.ok) return;
            const data = await response.arrayBuffer();
            signal.throwIfAborted();
            buffer = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(
              data,
            );
          } finally {
            releaseUrl(url);
          }
        }
        if (signal.aborted) return;
        shape = peaks(buffer);
        cache.set(file, shape);
      }
      if (!signal.aborted) set({ file, shape });
    }
    const timer = setTimeout(() => read().catch(() => {}), 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [track.file, track.id, audio]);
  if (!result || result.file !== track.file) return null;
  return (
    <svg
      aria-hidden="true"
      className="wave-shape"
      viewBox="0 0 480 32"
      preserveAspectRatio="none"
    >
      {result.shape.map((v, i) => {
        const h = Math.max(1, v * 31);
        return (
          <rect
            key={i}
            x={3 * i}
            y={(32 - h) / 2}
            rx="1"
            width="2"
            height={h}
            opacity={i / result.shape.length <= time / duration ? 1 : 0.32}
          />
        );
      })}
    </svg>
  );
}
