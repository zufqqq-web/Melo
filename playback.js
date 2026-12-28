export function successor(order, id, repeat, shuffle, seed) {
  const i = order.findIndex((t) => t.id === id),
    n = order.length;
  if (i < 0 || repeat === 2 || n < 2) return null;
  if (shuffle) return order[(i + 1 + Math.floor(seed * (n - 1))) % n];
  return order[i + 1] || (repeat === 1 ? order[0] : null);
}

// Keep both elements alive across track changes, including their Web Audio nodes.
export function createDecks(elements, url, release) {
  let [main, spare] = elements;
  const tracks = new Map();
  let overlap = false,
    failed = false,
    volume = 1;
  function load(el, t) {
    const old = tracks.get(el);
    if (old?.id === t?.id) return;
    if (old) {
      el.pause();
      el.removeAttribute("src");
      el.load();
      release(old.src);
      tracks.delete(el);
    }
    if (t?.file) {
      const src = url(t.file);
      tracks.set(el, { id: t.id, src });
      el.src = src;
    }
  }
  function reset() {
    if (main.volume !== volume) main.volume = volume;
    if (overlap) {
      spare.pause();
      if (spare.readyState) spare.currentTime = 0;
      overlap = false;
    }
  }
  function select(t, autoplay) {
    if (t?.file && autoplay && tracks.get(spare)?.id === t.id && !spare.error) {
      [main, spare] = [spare, main];
      overlap = false;
    } else reset();
    load(spare, null);
    load(main, t?.file ? t : null);
    main.volume = volume;
    failed = false;
    return main;
  }
  function prepare(t) {
    if (tracks.get(spare)?.id !== t?.id) {
      reset();
      failed = false;
      load(spare, t);
    }
  }
  // Start the buffered track in the ended event, before React renders the new queue.
  function advance() {
    if (!tracks.has(spare) || spare.error || !spare.paused) return;
    spare.muted = main.muted;
    spare.volume = volume;
    // select() retries playback on the active element if this start fails.
    spare.play().catch(() => {});
  }
  function mix(seconds, level) {
    volume = level;
    const left = main.duration - main.currentTime;
    const fade = Math.min(seconds, main.duration / 2, spare.duration / 2);
    if (main.ended) return;
    if (
      main.paused ||
      main.seeking ||
      !tracks.has(spare) ||
      failed ||
      spare.error ||
      spare.readyState < 2 ||
      !(fade > 0 && left <= fade)
    ) {
      reset();
      return;
    }
    if (!overlap) {
      overlap = true;
      spare.volume = 0;
      spare.muted = main.muted;
      const incoming = spare;
      spare.play().catch(() => {
        if (incoming === spare && overlap && incoming.paused) {
          failed = true;
          reset();
        }
      });
    }
    if (spare.paused) return;
    const p = Math.max(0, Math.min(1, 1 - left / fade));
    main.volume = volume * Math.cos((p * Math.PI) / 2);
    spare.volume = volume * Math.sin((p * Math.PI) / 2);
  }
  return {
    select,
    prepare,
    mix,
    reset,
    advance,
    close() {
      for (const el of elements) load(el, null);
    },
  };
}
