import test from "node:test";
import assert from "node:assert/strict";
import { createLibrary, mergeBatch, windowRange } from "../src/libraryState.js";
import { queueFor } from "../src/listening.js";

function fixture() {
  const disk = new Map();
  let visible = [];
  const store = createLibrary(
    async (entries) => {
      if (entries.some(([, t]) => t.fail)) throw Error("quota");
      for (const [id, t] of entries) disk.set(id, structuredClone(t));
    },
    async (id) => disk.delete(id),
    (items) => (visible = items),
  );
  return { store, disk, read: () => visible };
}
test("refresh after a studio edit preserves user data and updates technical metadata", async () => {
  const { store, read, disk } = fixture();
  const item = { id: "a", title: "old", duration: 3 };
  const snapshot = new Map([["a", item]]);
  store.replace([item]);
  await Promise.all([
    store.edit("a", {
      edited: true,
      title: "studio",
      lrc: "line",
      favorite: true,
    }),
    store.commit((current) =>
      mergeBatch(current, [{ ...item, title: "tags", duration: 9 }], snapshot),
    ),
  ]);
  assert.deepEqual(read(), [disk.get("a")]);
  assert.deepEqual(read()[0], {
    ...item,
    title: "studio",
    duration: 9,
    edited: true,
    lrc: "line",
    favorite: true,
  });
});
test("failed batch is invisible and does not block the next import", async () => {
  const { store, read, disk } = fixture();
  await assert.rejects(
    store.commit(() => [{ id: "a" }, { id: "b", fail: true }]),
  );
  assert.deepEqual(read(), []);
  assert.equal(disk.size, 0);
  await store.commit(() => [{ id: "b" }]);
  assert.deepEqual(read(), [{ id: "b" }]);
});
test("late metadata cannot reinsert a deleted playlist track", async () => {
  const { store, read, disk } = fixture();
  const items = [{ id: "a" }, { id: "b" }];
  await store.commit(() => items);
  const original = new Map(disk);
  await store.remove("a");
  await store.commit((current) => mergeBatch(current, items, original));
  assert.deepEqual(queueFor(read(), ["a", "b"]), [{ id: "b" }]);
  assert.equal(disk.has("a"), false);
});
test("queue renders a bounded window including last track", () => {
  const [first, end] = windowRange(10000, 720000 - 500, 500);
  assert.equal(end, 10000);
  assert.ok(end - first <= 18);
  assert.deepEqual(windowRange(0, 0, 500), [0, 0]);
});

test("large refresh publishes once and keeps track themes edited during import", async () => {
  let writes = 0,
    visible = [];
  const store = createLibrary(
    async () => writes++,
    async () => {},
    (items) => (visible = items),
  );
  const items = Array.from({ length: 20000 }, (_, id) => ({
    id: String(id),
    title: "old",
  }));
  store.replace(items);
  const original = new Map(items.map((t) => [t.id, t]));
  await store.edit("103", { visual: { theme: "iris" } });
  const batch = items.map((t) => ({ ...t, title: "new" }));
  await store.commit((current) => mergeBatch(current, batch, original));
  assert.equal(writes, 2);
  assert.equal(visible.length, 20000);
  assert.deepEqual(visible[103], {
    id: "103",
    title: "new",
    visual: { theme: "iris" },
  });
});

test("native batches stay invisible until Rust confirms saved file grants", async () => {
  const { scanLibrary } = await import("../src/nativeImport.js");
  const { store, read, disk } = fixture();
  const scan = async (source, receive) => {
    receive([{ id: "a" }], 1, 2);
    receive([{ id: "b" }], 2, 2);
    assert.equal(read().length, 0);
    if (source === "failed") throw Error("grant storage failed");
    return { folders: [], total: 2 };
  };
  await assert.rejects(
    scanLibrary("failed", [], store, () => {}, scan),
    /grant storage/,
  );
  assert.equal(disk.size, 0);
  const { first, count } = await scanLibrary(
    "files",
    [],
    store,
    () => {},
    scan,
  );
  assert.equal(first.id, "a");
  assert.equal(count, 2);
  assert.equal(disk.size, 2);
});

import { readLocal, readPreferences } from "../src/preferences.js";
test("explicit LRC replaces studio lyrics but not concurrent edits or metadata", () => {
  const old = {
    id: "a",
    edited: true,
    title: "Studio",
    lrc: "old",
    selectedLyrics: { plain: "text" },
  };
  const original = new Map([["a", old]]);
  const incoming = [
    { ...old, title: "Tags", lrc: "new", selectedLyrics: null },
  ];
  const explicit = new Set(["a"]);
  assert.deepEqual(mergeBatch([old], incoming, original), [old]);
  assert.deepEqual(mergeBatch([old], incoming, original, explicit), [
    { ...old, lrc: "new", selectedLyrics: null },
  ]);
  const edited = { ...old, lrc: "latest" };
  assert.deepEqual(mergeBatch([edited], incoming, original, explicit), [
    edited,
  ]);
});
test("a failed preference read blocks autosave, an empty profile permits it", async () => {
  let warnings = 0;
  const warn = () => warnings++;
  assert.deepEqual(
    await readPreferences(async () => {
      throw Error("read");
    }, warn),
    { settings: null, writable: false },
  );
  assert.deepEqual(await readPreferences(async () => null, warn), {
    settings: null,
    writable: true,
  });
  assert.equal(warnings, 1);
});
test("invalid local settings are protected from fallback writes", (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (key) => (key === "broken" ? "{" : null) },
  });
  assert.deepEqual(readLocal("broken", {}), { value: {}, writable: false });
  assert.equal(readLocal("missing", {}).writable, true);
});

import { filterTracks, trackIndex } from "../src/libraryState.js";
import { groupTracks } from "../src/listening.js";
test("10,000 tracks: search, edits, group membership, reordering and bounded render windows", () => {
  const tracks = Array.from({ length: 10000 }, (_, i) => ({
    id: String(i),
    title: "Track " + i,
    artist: "Artist " + (i % 500),
    album: "Album " + i,
    favorite: i % 10 === 0,
  }));
  const index = trackIndex(tracks);
  assert.equal(trackIndex(tracks), index);
  assert.equal(index.get("9999"), tracks.at(-1));
  assert.equal(filterTracks(tracks, ""), tracks);
  assert.equal(filterTracks(tracks, "", true).length, 1000);
  assert.equal(filterTracks(tracks, "  TRACK 9999 ")[0], tracks.at(-1));
  const edited = tracks.with(9999, { ...tracks.at(-1), title: "Updated" });
  assert.equal(filterTracks(edited, "updated").length, 1);
  assert.equal(filterTracks(edited, "track 9999").length, 0);
  assert.equal(trackIndex(edited).get("9999").title, "Updated");
  assert.equal(groupTracks(tracks, "artists").length, 500);
  assert.equal(groupTracks(tracks, "albums").length, 10000);
  const reversed = queueFor(tracks, tracks.map((t) => t.id).reverse());
  assert.equal(reversed[0], tracks.at(-1));
  for (let top = 0; top < 720000; top += 257) {
    const [start, end] = windowRange(10000, top, 792);
    assert.ok(
      start <= Math.floor(top / 72) && end <= 10000 && end - start <= 22,
    );
    assert.ok(end >= Math.min(10000, Math.ceil((top + 720) / 72)));
  }
});
