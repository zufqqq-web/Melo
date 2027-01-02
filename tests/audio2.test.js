import test from "node:test";
import assert from "node:assert/strict";
import { PcmDeck } from "../src/pcmDeck.js";
import { levelFor, canDecode, measure } from "../src/loudness.js";

test("ReplayGain uses tag dB, album fallback, per-deck peak ceiling and no unsafe boosts", () => {
  const tags = { trackGain: -6, albumGain: 6, albumPeak: 0.75, trackPeak: 0.6 };
  assert.equal(levelFor(tags, "off"), 1);
  assert.equal(levelFor(tags, "track"), 10 ** (-6 / 20));
  assert.equal(levelFor(tags, "album"), 1 / 0.75);
  assert.equal(
    levelFor({ ...tags, albumGain: null }, "album"),
    10 ** (-6 / 20),
  );
  assert.equal(levelFor({ trackGain: 12 }, "track"), 1);
  assert.equal(levelFor({ trackGain: Infinity }, "track"), 1);
  assert.equal(levelFor({ trackGain: 9 }, "track", { peak: 0.95 }), 1 / 0.95);
});
test("RMS uses all channels, leaves silence alone, and yields to track tags", () => {
  const data = new Float32Array(100).fill(0.25);
  const m = measure({
    length: 100,
    numberOfChannels: 2,
    getChannelData: (i) => (i ? data : new Float32Array(100)),
  });
  assert.equal(m.peak, 0.25);
  assert.equal(m.db, -18 - 10 * Math.log10(0.25 ** 2 / 2));
  assert.equal(levelFor(null, "auto", m), 10 ** (m.db / 20));
  assert.equal(levelFor({ trackGain: -4 }, "auto", m), 10 ** (-4 / 20));
  assert.equal(
    measure({
      length: 100,
      numberOfChannels: 1,
      getChannelData: () => new Float32Array(100),
    }).db,
    0,
  );
  assert(!canDecode({ file: { size: 24 }, duration: 3600 }, 48000));
  assert(!canDecode({ file: { size: 2 ** 29 }, duration: 120 }, 48000));
});
function fixture() {
  const created = [];
  const node = () => ({
    gain: { setTargetAtTime() {}, setValueAtTime() {} },
    connect(n) {
      return n;
    },
    disconnect() {},
  });
  const context = {
    sampleRate: 48000,
    currentTime: 42,
    createGain: node,
    createBufferSource() {
      const s = {
        ...node(),
        start(when, offset) {
          this.when = when;
          this.offset = offset;
        },
        stop() {
          this.stopped = true;
        },
      };
      created.push(s);
      return s;
    },
    resume: async () => {},
  };
  const port = (id) => {
    const el = Object.assign(new EventTarget(), {
      paused: true,
      volume: 1,
      currentTime: 0,
      pause() {},
      play() {
        this.paused = false;
      },
    });
    const d = new PcmDeck(el, () => ({ context, input: node }));
    d.configure(
      { id, file: { size: 100 }, duration: 1 },
      { gapless: true, mode: "off", loop: false },
    );
    d.decode = async () => ({ length: 48001, duration: 48001 / 48000 });
    return d;
  };
  const a = port("a"),
    b = port("b");
  a.options.next = b;
  return {
    context,
    a,
    b,
    created,
    close: () => {
      a.dispose();
      b.dispose();
    },
  };
}
test("gapless schedules exactly one source per deck and preserves incoming time through handoff", async (t) => {
  const f = fixture();
  t.after(f.close);
  const { a, b, context, created } = f;
  await a.play();
  await a.schedule();
  assert.equal(created.length, 2);
  assert(Math.abs((b.when - a.when) * 48000 - 48001) < 1e-7);
  a.volume = 0.3;
  assert.equal(b.volume, 0.3);
  context.currentTime = b.when + 0.017;
  a.source.onended();
  assert.equal(a.ended, true);
  assert(!b.paused);
  assert(Math.abs(b.currentTime - 0.017) < 1e-9);
});
test("seek, pause, queue change and repeat cancel obsolete sources", async (t) => {
  const f = fixture();
  t.after(f.close);
  const { a, b, context } = f;
  await a.play();
  const old = b.source;
  context.currentTime += 0.2;
  a.currentTime = 0.5;
  await a.schedule();
  assert(old.stopped);
  assert(Math.abs((b.when - a.when) * 48000 - 24001) < 1e-7);
  a.pause();
  assert(b.paused);
  await a.play();
  a.configure(a.track, { ...a.options, next: null });
  assert(b.paused);
  a.configure(a.track, { ...a.options, next: b, loop: true });
  assert(a.source.loop && b.paused);
});
test("late decoder cannot resurrect a paused or replaced track", async (t) => {
  const f = fixture();
  t.after(f.close);
  const { a, created } = f;
  let resolve;
  a.decode = () => new Promise((done) => (resolve = done));
  const playing = a.play();
  a.pause();
  resolve({ duration: 1 });
  await playing;
  assert.equal(created.length, 0);
  a.decode = async () => null;
  await a.play();
  assert.equal(a.element.paused, false);
});
test("FLAC import reads real Vorbis tags in dB and linear peak units", async () => {
  const { readTrack } = await import("../src/music.js");
  const u32 = (value) => {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(value);
    return b;
  };
  const field = (s) =>
    Buffer.concat([u32(Buffer.byteLength(s)), Buffer.from(s)]);
  const tags = [
    "REPLAYGAIN_TRACK_GAIN=-5.75 dB",
    "REPLAYGAIN_TRACK_PEAK=0.932",
    "REPLAYGAIN_ALBUM_GAIN=+2.5 dB",
    "REPLAYGAIN_ALBUM_PEAK=1.02",
  ];
  const comments = Buffer.concat([
    field("Melo test"),
    u32(tags.length),
    ...tags.map(field),
  ]);
  const streamInfo = Buffer.alloc(34);
  streamInfo.writeUInt16BE(4096, 0);
  streamInfo.writeUInt16BE(4096, 2);
  streamInfo.writeBigUInt64BE(
    (48000n << 44n) | (1n << 41n) | (15n << 36n) | 48000n,
    10,
  );
  const file = new File(
    [
      "fLaC",
      Uint8Array.of(0, 0, 0, 34),
      streamInfo,
      Uint8Array.of(132, 0, 0, comments.length),
      comments,
    ],
    "tags.flac",
    { type: "audio/flac" },
  );
  assert.deepEqual((await readTrack(file)).replayGain, {
    trackGain: -5.75,
    trackPeak: 0.932,
    albumGain: 2.5,
    albumPeak: 1.02,
  });
});
