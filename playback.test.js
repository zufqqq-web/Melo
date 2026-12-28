import test from "node:test";
import assert from "node:assert/strict";
import { createDecks, successor } from "./playback.js";
import { restoreProfile, rotate } from "./recovery.js";
const songs = ["a", "b", "c"].map((id) => ({ id, file: id }));
test("preloading respects shuffle, repeat and the end of the queue", () => {
  assert.equal(successor(songs, "a", 0, false), songs[1]);
  assert.equal(successor(songs, "c", 0, false), null);
  assert.equal(successor(songs, "c", 1, false), songs[0]);
  assert.equal(successor(songs, "b", 2, true, 0), null);
  assert.equal(successor(songs, "a", 0, true, 0.99), songs[2]);
});
function fixture() {
  const elements = [0, 1].map(() => ({
    currentTime: 0,
    duration: 20,
    readyState: 4,
    paused: true,
    play() {
      this.paused = false;
      return Promise.resolve();
    },
    pause() {
      this.paused = true;
    },
    load() {
      this.currentTime = 0;
    },
    removeAttribute() {
      delete this.src;
    },
  }));
  const released = [];
  const deck = createDecks(
    elements,
    (x) => x,
    (x) => released.push(x),
  );
  const a = deck.select(songs[0], false);
  deck.prepare(songs[1]);
  a.play();
  a.currentTime = 18;
  return { deck, a, b: elements[1], released };
}
test("crossfade hands off the playing element without seeking back", () => {
  const { deck, a, b, released } = fixture();
  deck.mix(4, 0.6);
  assert.ok(Math.abs(a.volume ** 2 + b.volume ** 2 - 0.36) < 1e-6);
  assert.equal(b.paused, false);
  b.currentTime = 2;
  assert.equal(deck.select(songs[1], true), b);
  assert.equal(b.currentTime, 2);
  assert.equal(b.volume, 0.6);
  assert.ok(a.paused);
  deck.close();
  assert.deepEqual(released, ["a", "b"]);
});
test("pause, seek and disabling crossfade stop the second stream", () => {
  const { deck, a, b } = fixture();
  for (const action of ["paused", "seeking", "off"]) {
    deck.mix(4, 0.8);
    assert.ok(!b.paused);
    a[action] = true;
    deck.mix(action === "off" ? 0 : 4, 0.8);
    assert.ok(b.paused);
    assert.equal(a.volume, 0.8);
    a[action] = false;
  }
  assert.equal(b.src, "b");
  assert.equal(deck.select(songs[1], true), b);
});
test("snapshot rotation keeps three most recent generations including legacy latest", () => {
  let index = [{ slot: "latest", at: 1 }];
  for (let at = 2; at <= 10; at++) index = rotate(index, at);
  assert.deepEqual(
    index.map((t) => t.at),
    [10, 9, 8],
  );
  assert.equal(new Set(index.map((t) => t.slot)).size, 3);
});
test("a failed library transaction rolls back preferences and clears the journal", async () => {
  const original = { settings: { volume: 0.7 }, values: [] };
  let current = original,
    journal = null;
  const io = {
    read: () => null,
    settings: () => original.settings,
    prepare: (value) => (journal = value),
    apply: (value) => (current = value),
    commit: () => {
      throw Error("quota");
    },
    clear: () => (journal = null),
  };
  const copy = {
    settings: { offsets: {}, volume: 0.3 },
    design: {},
    lists: [],
    eq: [],
    tracks: songs,
  };
  await assert.rejects(restoreProfile(copy, io), /quota/);
  assert.equal(current.settings, original.settings);
  assert.ok(current.values.every(([, v]) => v === null));
  assert.equal(journal, null);
  await assert.rejects(
    restoreProfile({ ...copy, tracks: [] }, io),
    /Invalid snapshot/,
  );
});

test("zero fade starts the buffered file at end without waiting for render", () => {
  const { deck, a, b } = fixture();
  deck.mix(0, 0.4);
  assert.ok(b.paused);
  a.ended = true;
  deck.advance();
  assert.equal(b.paused, false);
  assert.equal(b.volume, 0.4);
  assert.equal(deck.select(songs[1], true), b);
});
