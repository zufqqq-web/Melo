import test from "node:test";
import assert from "node:assert/strict";
import { recordListen, emptyLog } from "../src/listening.js";
import { insights, smartGroups } from "../src/insights.js";
import { makeQueue } from "../src/queueState.js";
import { presence } from "../src/presence.js";
const a = {
  id: "a",
  title: "Rain",
  artist: "Sky",
  album: "One",
  order: 1,
  favorite: true,
  file: {},
};
const b = { ...a, id: "b", title: "Wind", artist: "sky", order: 2 };
const c = { ...a, id: "c", artist: "North", favorite: false, order: 3 };
const tracks = [a, b, c],
  byId = new Map(tracks.map((t) => [t.id, t]));
const now = new Date(2026, 11, 30, 12).getTime(),
  day = 86400000;
let log = recordListen(emptyLog, a, 24, true, now - 32 * day);
log = recordListen(log, b, 3, true, now - day);
log = recordListen(log, b, 4, false, now - day);
log = recordListen(log, c, 6, true, now);
log = recordListen(log, c, 9, true, now - 10 * day);
test("rolling periods, album and artist grouping and exact durations", () => {
  const week = insights(log, byId, "week", now);
  assert.deepEqual(
    [week.seconds, week.count, week.tracks.length, week.partial],
    [13, 2, 2, false],
  );
  const month = insights(log, byId, "month", now);
  assert.equal(month.tracks[0].title, c.title);
  assert.equal(month.seconds, 22);
  const year = insights(log, byId, "year", now);
  assert.deepEqual(year, insights(log, byId, "all", now));
  assert.deepEqual(
    [year.artists.length, year.albums.length, year.count, year.seconds],
    [2, 2, 4, 46],
  );
  assert.equal(insights(emptyLog, byId, "all", now).tracks.length, 0);
});
test("1.7 history never borrows lifetime seconds for a week", () => {
  const old = {
    totals: { a: { id: "a", seconds: 500, count: 10 } },
    history: [{ id: "a", at: now }],
  };
  const week = insights(old, byId, "week", now);
  assert.equal(week.partial, true);
  assert.equal(week.seconds, 0);
  assert.equal(week.count, 1);
  const next = recordListen(old, a, 8, true, now);
  assert.equal(insights(next, byId, "week", now).seconds, 8);
  assert.equal(insights(next, byId, "all", now).seconds, 508);
});
test("daily summaries retain more than 500 plays and respect year boundary", () => {
  let history = recordListen(emptyLog, a, 5, true, now - 370 * day);
  for (let i = 0; i < 510; i++)
    history = recordListen(history, a, 1, true, now);
  assert.equal(history.history.length, 500);
  assert.equal(insights(history, byId, "year", now).count, 510);
  assert.equal(insights(history, byId, "all", now).count, 511);
});
test("smart groups respect favorites, missing tracks and frozen queue", () => {
  const groups = smartGroups(tracks, byId, log, "week", now);
  assert.deepEqual(
    groups.map((g) => g.items.map((t) => t.id)),
    [["c", "a", "b"], ["c", "b", "a"], ["a"], ["b"]],
  );
  const queue = makeQueue(
    groups[2].items.map((t) => t.id),
    "a",
    false,
    groups[2].title,
  );
  const fresh = recordListen(log, a, 1, true, now);
  assert.equal(
    smartGroups(tracks, byId, fresh, "week", now)[2].items.length,
    0,
  );
  assert.deepEqual(queue.order, ["a"]);
  assert.deepEqual(
    smartGroups([b], new Map([["b", b]]), log, "week", now)[0].items,
    [b],
  );
});
test("Discord seeking, switching songs, pausing and local image privacy", () => {
  const id = "1587766228909559860",
    audio = { currentTime: 20, duration: 80 };
  const p = presence(
    id,
    { ...a, discordImage: "file:///private.jpg" },
    audio,
    100000,
  );
  assert.deepEqual(
    [p.start, p.end, p.image, p.title],
    [80, 160, undefined, "Rain"],
  );
  const q = presence(
    id,
    { ...b, discordImage: "https://example.org/art.png" },
    { ...audio, currentTime: 60 },
    100000,
  );
  assert.deepEqual(
    [q.title, q.start, q.image],
    ["Wind", 40, "https://example.org/art.png"],
  );
  assert.equal(presence(id, a, { ...audio, paused: true }), null);
  assert.equal(presence("", a, audio), null);
  assert.equal(presence(id, {}, audio), null);
});
test("legacy dates survive eviction without creating duplicate plays", () => {
  let history = {
    totals: { a: { id: "a", seconds: 80, count: 1 } },
    history: [{ id: "a", at: now - day }],
  };
  for (let i = 0; i < 505; i++)
    history = recordListen(history, b, 2, true, now);
  const week = insights(history, byId, "week", now);
  assert.equal(week.partial, true);
  assert.equal(week.count, 506);
  assert.equal(week.seconds, 1010);
  assert.equal(history.totals.a.lastAt, now - day);
});

import { localDay, trackingStart, trackingLabel } from "../src/insights.js";
test("first measured day is independent of legacy history and survives a restart", () => {
  const old = {
    history: [{ id: "a", at: now - 3 * day }],
    totals: { a: { id: "a", count: 4, seconds: 3720 } },
  };
  assert.equal(trackingStart(old), null);
  assert.equal(recordListen(old, a, 0, true, now), old);
  assert.equal(insights(old, byId, "week", now).seconds, 0);
  assert.equal(insights(old, byId, "all", now).seconds, 3720);
  const first = recordListen(old, a, 19, true, now);
  const next = recordListen(
    JSON.parse(JSON.stringify(first)),
    a,
    41,
    false,
    now + day,
  );
  assert.equal(trackingStart(next), localDay(now));
  assert.equal(insights(next, byId, "week", now + day).seconds, 60);
  assert.equal(insights(next, byId, "all", now + day).seconds, 3780);
  assert.equal(next.totals.a.count, 5);
  assert.equal(old.totals.a.seconds, 3720);
  const later = recordListen(next, a, 2, true, now + 400 * day);
  assert.equal(trackingStart(later), localDay(now));
  assert.equal(insights(later, byId, "year", now + 400 * day).seconds, 2);
});
test("early 1.8 profiles recover start only from measured time, never old play dates", () => {
  const preview = {
    history: [],
    legacyCutoff: 0,
    totals: {
      a: {
        id: "a",
        count: 3,
        seconds: 900,
        days: {
          [localDay(now) - 5]: [2, 0, true],
          [localDay(now) - 1]: [1, 12],
        },
      },
    },
  };
  assert.equal(trackingStart(preview), localDay(now) - 1);
  assert.equal(
    recordListen(preview, b, 5, true, now).durationStartDay,
    localDay(now) - 1,
  );
  assert.equal(insights(preview, byId, "year", now).seconds, 12);
  assert.match(trackingLabel(localDay(new Date(2026, 0, 1, 0, 1))), /01.*2026/);
});
