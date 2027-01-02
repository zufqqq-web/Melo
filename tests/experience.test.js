import test from "node:test";
import assert from "node:assert/strict";
import {
  lineFill,
  qualityInfo,
  peaks,
  safePeq,
  defaultPeq,
  sleepLevel,
  markRange,
  rateFor,
} from "../src/experience.js";
import {
  withCorrection,
  lyricOffset,
  saveProfile,
  activeProfile,
} from "../src/profiles.js";
import { flat } from "../src/listening.js";

test("per-track corrections survive a device switch and reset independently", () => {
  const original = { eq: flat, delay: 200 };
  const speaker = withCorrection(withCorrection(original, "a", 130), "b", -250);
  const headphones = withCorrection(original, "a", -500);
  const state = JSON.parse(
    JSON.stringify(
      saveProfile(saveProfile({}, "one", speaker), "two", headphones),
    ),
  );
  const first = activeProfile(state, { id: "one" });
  const second = activeProfile(state, { id: "two" });
  assert.equal(lyricOffset(-50, first, "a"), 280);
  assert.equal(lyricOffset(-50, first, "b"), -100);
  assert.equal(lyricOffset(-50, second, "a"), -350);
  assert.equal(lyricOffset(-50, second, "b"), 150);
  const clean = withCorrection(first, "a", 0);
  assert.equal(lyricOffset(-50, clean, "a"), 150);
  assert.equal(lyricOffset(-50, clean, "b"), -100);
  assert.equal(lyricOffset(-50, null, "b"), -50);
  assert.equal(
    lyricOffset(-50, { delay: 0, trackOffsets: { a: "garbage" } }, "a"),
    -50,
  );
});
test("sweep uses LRC line bounds and follows arbitrary seeks", () => {
  const line = { time: 2, text: "abc" };
  assert.equal(lineFill(line, { time: 6 }, 4), 0.5);
  assert.equal(lineFill(line, null, 5, 6), 0.75);
  assert.equal(lineFill(line, null, 7, 6), 1);
  assert.equal(lineFill(line, null, 0, 6), 0);
  assert.equal(lineFill(line, null, 4), 0.5);
});
test("sweep uses word lengths and waits for timed rests", () => {
  const line = {
    time: 0,
    words: [
      { time: 0, end: 1, text: "abc" },
      { time: 2, end: 4, text: "x" },
    ],
  };
  assert.equal(lineFill(line, null, 0.5), 0.375);
  assert.equal(lineFill(line, null, 1.7), 0.75);
  assert.equal(lineFill(line, null, 3), 0.875);
  assert.equal(lineFill(line, null, 4), 1);
});
test("quality badges distinguish source and container", () => {
  const badge = (name, quality) =>
    qualityInfo({ file: { name }, quality }).badge;
  assert.equal(badge("a.FLAC", { bits: 24, sampleRate: 96000 }), "Hi-Res");
  assert.equal(badge("a.flac", { bits: 16, sampleRate: 44100 }), "Lossless");
  assert.equal(badge("a.m4a", { codec: "ALAC" }), "Lossless");
  assert.equal(badge("a.m4a", { bits: 24, sampleRate: 96000 }), "");
  assert.equal(badge("a.wav", { lossless: false }), "");
  assert.equal(badge("a.mp3", { sampleRate: 48000 }), "");
});
test("waveform includes quieter channels and silence", () => {
  const wave = peaks(
    {
      numberOfChannels: 2,
      getChannelData: (i) => (i ? [0, 0, -0.5, 0] : [0.25, 0, 0, 0]),
    },
    2,
  );
  assert.deepEqual(wave, [0.5, 1]);
  assert.deepEqual(
    peaks({ numberOfChannels: 1, getChannelData: () => [0, 0] }, 2),
    [0, 0],
  );
});
test("A/B needs 250 ms, sleep fades in final 15 seconds, invalid settings reset safely", () => {
  const a = markRange(null, 3);
  assert.deepEqual(markRange(a, 3.1), a);
  assert.deepEqual(markRange(a, 5), { a: 3, b: 5 });
  assert.deepEqual(markRange({ a: 3, b: 5 }, 6), { a: 6 });
  assert.deepEqual([20000, 7500, -5].map(sleepLevel), [1, 0.5, 0]);
  assert.deepEqual([0.5, 1.5, 10, NaN].map(rateFor), [0.5, 1.5, 1, 1]);
  assert.equal(safePeq([{ hz: 1 }, null, null]), defaultPeq);
});
