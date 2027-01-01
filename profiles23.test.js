import { lyricWindow } from "./verses.js";
import test from "node:test";
import assert from "node:assert/strict";
import { migrateDesign, patchTheme, resolveDesign } from "./themeProfiles.js";
import { parseTheme } from "./paletteStudio.js";
import { readSessionKey, positionWriter } from "./preferences.js";
import {
  createLibrary,
  filterTracks,
  windowRange,
  trackIndex,
  mergeBatch,
} from "./libraryState.js";
import { makeQueue, reconcile, toggleShuffle } from "./queueState.js";
test("legacy wallpapers migrate once and stay separate across style, scheme, palette and track changes", () => {
  const d = migrateDesign({
    style: "glass",
    mode: "light",
    theme: "mint",
    scale: 110,
    snow: true,
    studio: { mint: { bg: "gradient" }, cover: { bg: "solid" } },
  });
  assert.equal(migrateDesign(d), d);
  assert.equal(resolveDesign(d).bg, "gradient");
  assert.equal(resolveDesign(d, { theme: "cover" }).bg, "solid");
  assert.equal(resolveDesign({ ...d, style: "material" }).bg, undefined);
  const auto = { ...d, mode: "auto" };
  const dark = resolveDesign(auto, null, false);
  assert.equal(dark.bg, undefined);
  const modified = patchTheme(auto, dark.key, {
    glow: false,
    bg: "solid",
    scale: 90,
  });
  assert.equal(resolveDesign(modified, null, true).scale, 110);
  assert.equal(resolveDesign(modified, null, true).glow, true);
  assert.equal(resolveDesign(modified, { mode: "dark" }, true).glow, false);
  assert.equal(resolveDesign(modified, null, false).scale, 90);
  assert.equal(
    resolveDesign(patchTheme(modified, dark.key, {}, true), null, true).bg,
    "gradient",
  );
});
test("portable appearance accepts visual settings only", () => {
  const read = (palette) => parseTheme({ format: "melo-theme/1", palette });
  assert.deepEqual(
    read({ glow: false, align: "center", scale: 90, speed: 2 }),
    { glow: false, align: "center", scale: 90 },
  );
  for (const value of [{ glow: 1 }, { align: "bad" }, { scale: 0 }])
    assert.throws(() => read(value));
});
test("corrupt keys are preserved independently even if quarantine has no space", () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const map = new Map([
    ["queue", "{"],
    ["position", "NaN"],
    ["valid", "42"],
  ]);
  try {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (k) => map.get(k) ?? null,
        setItem(k, v) {
          if (k === "position.invalid") throw Error();
          map.set(k, v);
        },
      },
    });
    assert.equal(readSessionKey("queue", null, Array.isArray).writable, true);
    assert.equal(map.get("queue.invalid"), "{");
    assert.equal(
      readSessionKey("position", null, Number.isFinite).writable,
      false,
    );
    assert.equal(readSessionKey("valid", null, Number.isFinite).value, 42);
  } finally {
    if (before) Object.defineProperty(globalThis, "localStorage", before);
    else delete globalThis.localStorage;
  }
});
test("PCM progress is throttled, explicit pause and seek checkpoints are immediate", () => {
  let clock = 0;
  const writes = [];
  const tick = positionWriter(
    (x) => writes.push(x),
    () => clock,
  );
  for (; clock < 60000; clock += 200) tick(clock / 1000);
  assert.equal(writes.length, 24);
  tick(60, true);
  tick(2, true);
  assert.deepEqual(writes.slice(-2), [60, 2]);
});
test("10,000 tracks: import, indexing, search, virtualization, shuffle, recovery and deletion", async (t) => {
  const tracks = Array.from({ length: 10000 }, (_, i) => ({
    id: String(i),
    title: "Track " + i,
    artist: "Artist " + (i % 20),
    album: "Album " + (i % 50),
    file: { name: i + ".wav" },
    favorite: i % 5 === 0,
  }));
  const start = performance.now();
  const db = new Map();
  const store = createLibrary(
    async (rows) => {
      for (const [id, v] of rows) db.set(id, v);
    },
    async (id) => db.delete(id),
    () => {},
  );
  await store.commit((old) => mergeBatch(old, tracks, new Map()));
  const all = store.items();
  assert.equal(db.size, 10000);
  assert.equal(trackIndex(all).get("9999").title, "Track 9999");
  assert.equal(filterTracks(all, "ARTIST 15", true).length, 500);
  assert.equal(filterTracks(all, "Track 9999").length, 1);
  const [first, end] = windowRange(all.length, 360000, 720);
  assert.equal(end - first, 20);
  const q = toggleShuffle(
    makeQueue(
      all.map((x) => x.id),
      "9999",
    ),
  );
  await store.remove("9999");
  const next = reconcile(
    JSON.parse(JSON.stringify(q)),
    store.items().map((x) => x.id),
  );
  assert.equal(new Set(next.order).size, 9999);
  assert.ok(!next.order.includes("9999"));
  t.diagnostic(
    "In-memory workload: " + Math.round(performance.now() - start) + " ms",
  );
});

test("lyric window keeps the active row and fills both ends", () => {
  for (let n = 1; n < 24; n++)
    for (let limit = 0; limit <= 11; limit++)
      for (let active = 0; active < n; active++) {
        const [first, last] = lyricWindow(n, active, limit);
        assert.ok(first >= 0 && first <= active && last > active && last <= n);
        assert.equal(last - first, Math.min(limit || n, n));
      }
});
test("lyrics layout survives export and rejects invalid ranges", () => {
  const read = (palette) => parseTheme({ format: "melo-theme/1", palette });
  const layout = { scale: 180, lyricGap: 0, lineCount: 1, lineHeight: 110 };
  assert.deepEqual(read(layout), layout);
  for (const bad of [
    { lineCount: 1.5 },
    { lineCount: 12 },
    { lineHeight: 105 },
    { lyricGap: -1 },
    { lyricGap: 49 },
  ])
    assert.throws(() => read(bad));
});
