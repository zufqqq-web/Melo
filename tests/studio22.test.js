import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTheme, paletteVars } from "../src/paletteStudio.js";
import {
  albumCovers,
  duplicates,
  dailyTotals,
  playlistFile,
  matchPlaylist,
} from "../src/collectionTools.js";
import { interlude, translations, duet } from "../src/verses.js";
import { parseLrc } from "../src/music.js";
const tracks = ["One", "Two", "Three"].map((title, i) => ({
  id: i,
  title,
  album: "X",
  artist: "Artist",
  file: { path: "C:\\Music\\" + title + ".wav" },
}));
test("portable palette validates fields and cannot change desktop settings", () => {
  const read = (palette) => parseTheme({ format: "melo-theme/1", palette });
  assert.deepEqual(read({ tray: true, bg: "solid" }), { bg: "solid" });
  for (const p of [
    { first: "url(http://oops)" },
    { font: "untrusted" },
    { bg: "image" },
    { radius: 500 },
    { image: "https://example.org/" },
  ])
    assert.throws(() => read(p));
  assert.equal(
    paletteVars(read({ accent: "#ffffff" }))["--on-accent"],
    "#111111",
  );
});
test("M3U8 round trip preserves order and refuses ambiguous basenames and remote entries", () => {
  const source = playlistFile(tracks.toReversed());
  assert.deepEqual(matchPlaylist(source, tracks).ids, [2, 1, 0]);
  assert.deepEqual(
    matchPlaylist("One.wav\nTwo.wav\nhttps://music/Three.wav", [
      ...tracks,
      { id: 4, file: { path: "D:/One.wav" } },
    ]),
    { ids: [1], skipped: 2 },
  );
});
test("album matching skips manual edits and different artists", () => {
  const art = { ...tracks[0], cover: {} };
  assert.deepEqual(
    albumCovers([
      art,
      tracks[1],
      { ...tracks[2], edited: true },
      { ...tracks[2], artist: "Y" },
    ]).map((t) => t.id),
    [1],
  );
  assert.equal(
    duplicates([...tracks, { ...tracks[0], title: " ONE " }]).length,
    2,
  );
});
test("calendar does not spread legacy totals over the measured days", () => {
  assert.deepEqual(
    [
      ...dailyTotals({
        totals: {
          a: { seconds: 900, days: { 1: [2, 5] } },
          b: { days: { 1: [1, 10] } },
        },
      }),
    ],
    [[1, { plays: 3, seconds: 15 }]],
  );
});
test("duets keep word times, translations align and interludes stop on seek", () => {
  const l = parseLrc("[00:05]A: <00:05>Hello<00:06>\n[00:12]B: Test").map(duet);
  assert.deepEqual(
    l.map((t) => t.side),
    ["left", "right"],
  );
  assert.equal(l[0].words.at(-1).time, 5);
  assert.equal(l[0].text, "Hello");
  assert.deepEqual(translations("[00:12]Пример", l), [undefined, "Пример"]);
  assert.equal(interlude(l, -1, 2), true);
  assert.equal(interlude(l, 0, 7), true);
  assert.equal(interlude(l, 1, 12), false);
});
