import { canDecode, levelFor, measure } from "./loudness.js";

// The media element stays available for streaming and metadata. A decoded
// track uses the same per-deck input, but never plays both paths together.
export class PcmDeck extends EventTarget {
  constructor(element, engine) {
    super();
    this.element = element;
    this.engine = engine;
    this.offset = 0;
    this.level = 1;
    this.forward = (e) => {
      if (this.usePCM || this.pending || this.finished) return;
      this.emit(e.type);
    };
    for (const name of events) element.addEventListener(name, this.forward);
  }
  emit(name) {
    this.dispatchEvent(new Event(name));
  }
  get playbackRate() {
    return this.source ? 1 : this.element.playbackRate || 1;
  }
  get paused() {
    return !this.pending && !this.source && this.element.paused;
  }
  get ended() {
    return !!this.finished || (!this.source && this.element.ended);
  }
  get readyState() {
    return this.buffer ? 4 : this.element.readyState;
  }
  get seeking() {
    return !this.source && this.element.seeking;
  }
  get error() {
    return this.buffer ? null : this.element.error;
  }
  get duration() {
    return this.buffer?.duration ?? this.element.duration;
  }
  get currentTime() {
    if (!this.source)
      return this.usePCM ? this.offset : this.element.currentTime;
    const elapsed =
      Math.max(0, this.context.currentTime - this.when) + this.offset;
    return this.source.loop
      ? elapsed % this.duration
      : Math.min(elapsed, this.duration);
  }
  set currentTime(value) {
    if (!this.usePCM) {
      this.element.currentTime = value;
      return;
    }
    const running = !!this.source;
    this.emit("seeking");
    this.stop();
    this.offset = value;
    this.finished = false;
    if (running) this.begin(this.context.currentTime + 0.012);
    this.emit("seeked");
    this.emit("timeupdate");
  }
  get volume() {
    return this.level;
  }
  set volume(v) {
    this.level = v;
    if (this.scheduled) this.scheduled.volume = v;
    this.element.volume = v;
    if (this.output)
      this.output.gain.setTargetAtTime(
        this.muted ? 0 : v,
        this.context.currentTime,
        0.01,
      );
  }
  get muted() {
    return this.element.muted;
  }
  set muted(v) {
    this.element.muted = v;
    if (this.output)
      this.output.gain.setTargetAtTime(
        v ? 0 : this.level,
        this.context.currentTime,
        0.01,
      );
  }
  get src() {
    return this.element.src;
  }
  set src(value) {
    this.element.src = value;
  }
  removeAttribute(name) {
    this.element.removeAttribute(name);
  }
  load() {
    this.clear();
    this.element.load();
  }
  clear() {
    this.pending = null;
    this.stop();
    this.abort?.abort();
    this.abort = null;
    this.decoding = null;
    this.track = null;
    this.finished = false;
    this.usePCM = false;
    this.buffer = null;
    this.measurement = null;
    this.offset = 0;
  }
  dispose() {
    this.clear();
    for (const name of events)
      this.element.removeEventListener(name, this.forward);
  }
  configure(track, options) {
    this.track = track;
    this.options = options;
    if (!track?.file) return;
    const rate = options.speed ?? 1;
    if (this.element.playbackRate !== rate) {
      this.element.preservesPitch = true;
      this.element.defaultPlaybackRate = rate;
      this.element.playbackRate = rate;
    }
    if (this.source && rate !== 1) {
      const position = this.currentTime;
      this.stop();
      this.usePCM = false;
      this.element.currentTime = position;
      this.element.play().catch(() => this.emit("pause"));
    }
    if (this.source && this.source.loop !== options.loop) {
      const pos = this.currentTime;
      this.stop();
      this.offset = pos;
      this.begin(this.context.currentTime);
    }
    if (!this.paused && options.mode !== "off") this.connect();
    this.adjust();
    if (!options.gapless) this.cancelNext();
    if (this.source) this.schedule();
    if (!this.paused && options.mode === "auto" && !this.pending)
      this.analyze();
  }
  connect() {
    const graph = this.engine();
    if (!graph) return false;
    this.context = graph.context;
    this.input = graph.input(this.element);
    return true;
  }
  adjust() {
    if (!this.input) return;
    const gain = levelFor(
      this.track?.replayGain,
      this.options.mode,
      this.measurement,
    );
    const param = this.input.gain;
    if (this.paused || this.when > this.context.currentTime)
      param.setValueAtTime(gain, this.context.currentTime);
    else param.setTargetAtTime(gain, this.context.currentTime, 0.025);
  }
  async decode() {
    if (this.buffer) return this.buffer;
    if (!this.context || !canDecode(this.track, this.context.sampleRate))
      return null;
    if (!this.decoding) {
      const controller = (this.abort = new AbortController());
      const { signal } = controller;
      this.decoding = (async () => {
        const response = await fetch(this.src, { signal });
        if (!response.ok) throw Error("No audio");
        const bytes = await response.arrayBuffer();
        signal.throwIfAborted();
        const buffer = await this.context.decodeAudioData(bytes);
        signal.throwIfAborted();
        if (buffer.length * buffer.numberOfChannels * 4 > 144 * 1024 ** 2)
          return null;
        return buffer;
      })().catch(() => null);
    }
    return this.decoding;
  }
  async analyze() {
    if (
      this.measurement ||
      !this.context ||
      (Number.isFinite(this.track?.replayGain?.trackGain) &&
        this.track.replayGain.trackPeak > 0)
    )
      return;
    const track = this.track;
    const buffer = await this.decode();
    if (buffer && this.track === track && !this.measurement) {
      this.measurement = measure(buffer);
      this.adjust();
      if (!this.options.gapless) this.decoding = null;
    }
  }
  async play() {
    if (this.source || this.pending) return;
    const { gapless, mode } = this.options;
    if ((gapless || mode !== "off" || this.input) && this.connect()) {
      this.context.resume().catch(() => {});
      this.adjust();
      if (gapless) {
        const request = (this.pending = {});
        const buffer = await this.decode();
        if (this.pending !== request) return;
        this.pending = null;
        if (buffer && this.options.gapless) {
          if (!this.usePCM) this.offset = this.element.currentTime;
          this.buffer = buffer;
          this.usePCM = true;
          if (this.offset >= buffer.duration) this.offset = 0;
          if (this.options.mode !== "off" && !this.measurement)
            this.measurement = measure(buffer);
          this.adjust();
          this.begin(this.context.currentTime + 0.025);
          this.emit("durationchange");
          this.emit("play");
          this.emit("playing");
          return;
        }
      }
      if (mode === "auto") this.analyze();
    }
    if (this.usePCM) {
      this.element.currentTime = this.offset;
      this.usePCM = false;
      this.finished = false;
      this.buffer = null;
    }
    return this.element.play();
  }
  pause() {
    this.pending = null;
    if (!this.source) {
      this.element.pause();
      return;
    }
    this.offset = this.currentTime;
    this.stop();
    this.emit("pause");
  }
  stop() {
    this.cancelNext();
    clearInterval(this.timer);
    if (!this.source) return;
    this.source.onended = null;
    this.source.stop();
    this.source.disconnect();
    this.output.disconnect();
    this.output = null;
    this.source = null;
  }
  cancelNext() {
    const other = this.scheduled;
    this.scheduled = null;
    if (other) {
      other.stop();
      other.offset = 0;
    }
  }
  begin(when, queued = false) {
    const ctx = this.context;
    const source = (this.source = ctx.createBufferSource());
    this.finished = false;
    this.output = ctx.createGain();
    this.output.gain.value = this.muted ? 0 : this.level;
    source.buffer = this.buffer;
    source.loop = this.options.loop;
    source.connect(this.output).connect(this.input);
    this.when = when;
    source.onended = () => {
      if (this.source !== source) return;
      const next = this.scheduled;
      this.scheduled = null;
      this.stop();
      this.offset = this.duration;
      this.finished = true;
      this.emit("timeupdate");
      this.emit("ended");
      if (next?.source) next.watch();
    };
    source.start(when, this.offset);
    if (!queued) this.watch();
  }
  watch() {
    clearInterval(this.timer);
    let cycle = 0;
    this.timer = setInterval(() => {
      if (this.source?.loop) {
        const count = Math.floor(
          (this.context.currentTime - this.when + this.offset) / this.duration,
        );
        if (count > cycle) {
          cycle = count;
          this.emit("cycle");
          this.emit("playing");
        }
      }
      this.emit("timeupdate");
    }, 200);
    this.schedule();
  }
  async schedule() {
    const next = this.options.next;
    const source = this.source;
    if (this.scheduled && (this.scheduled !== next || source?.loop))
      this.cancelNext();
    if (
      !next ||
      !source ||
      source.loop ||
      !this.options.gapless ||
      this.scheduled ||
      !next.connect()
    )
      return;
    const track = next.track;
    const buffer = await next.decode();
    if (
      !buffer ||
      source !== this.source ||
      source.loop ||
      this.scheduled ||
      next !== this.options.next ||
      track?.id !== next.track?.id ||
      !this.options.gapless ||
      !next.paused
    )
      return;
    next.buffer = buffer;
    next.usePCM = true;
    next.offset = 0;
    if (next.options.mode !== "off" && !next.measurement)
      next.measurement = measure(buffer);
    next.adjust();
    next.volume = this.volume;
    next.muted = this.muted;
    // No JS timer or ended event in the audio path. Both sources share the
    // context sample rate. Place the first frame immediately after the last.
    const boundary =
      this.when + (this.buffer.length / this.context.sampleRate - this.offset);
    if (boundary <= this.context.currentTime) return;
    this.scheduled = next;
    next.begin(boundary, true);
  }
}
const events = [
  "ratechange",
  "loadedmetadata",
  "durationchange",
  "timeupdate",
  "play",
  "playing",
  "pause",
  "seeking",
  "seeked",
  "ended",
  "error",
];
