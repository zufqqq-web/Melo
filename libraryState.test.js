import test from "node:test";
import assert from "node:assert/strict";
import { createLibrary, mergeBatch, windowRange } from "./libraryState.js";
import { queueFor } from "./listening.js";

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
