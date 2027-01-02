import {
  lookup,
  parseRecord,
  searchLyrics,
  searchLyricsById,
} from "../src/lyricsApi.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  editableLyrics,
  editedLyrics,
  coverLookup,
  trackId,
  parseLrc,
  lyricIndex,
} from "../src/music.js";
test("lyric lookup handles seeks, boundaries and simultaneous lines", () => {
  const lines = [1, 3, 3, 5, 10].map((time) => ({ time }));
  for (const now of [0, 1, 2.9, 3, 5, 11, 4, -1]) {
    assert.equal(
      lyricIndex(lines, now),
      lines.findLastIndex((l) => l.time <= now),
    );
  }
  assert.equal(lyricIndex([], 1), -1);
});
test("LRCLIB ID lookup validates and fetches one exact record", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(url);
    if (url.endsWith("/42"))
      return Response.json({ id: 42, syncedLyrics: "[00:00]Test" });
    if (url.endsWith("/43")) return Response.json({ instrumental: true });
    return new Response(null, { status: 404 });
  });
  for (const id of ["0", "-42", "42/1", "1e2", ""])
    await assert.rejects(searchLyricsById(id), /invalid-id/);
  const [hit] = await searchLyricsById(" #42 ");
  assert.deepEqual(calls, ["https://lrclib.net/api/get/42"]);
  assert.equal(hit.id, 42);
  assert.equal(hit.type, "lines");
  await assert.rejects(searchLyricsById("43"), /no-lyrics/);
  assert.deepEqual(await searchLyricsById("44"), []);
});
test("multiple timestamps, offset and fractions", () => {
  assert.deepEqual(
    parseLrc("[offset:100]\n[00:06.10][00:01,100]Hello\n[ar:test]"),
    [
      { time: 1, text: "Hello" },
      { time: 6, text: "Hello" },
    ],
  );
});
test("LRCLIB fallback chooses synced lyrics of matching length", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(new URL(url));
    return calls.length === 1
      ? new Response(null, { status: 404 })
      : Response.json([
          { trackName: "Title", duration: 200, syncedLyrics: "wrong" },
          { trackName: "Title", duration: 120, plainLyrics: "plain" },
          { trackName: "Title", duration: 121, syncedLyrics: "[00:00]Test" },
        ]);
  });
  const hit = await lookup({
    title: "Title",
    artist: "Artist",
    album: "Album",
    duration: 120,
  });
  assert.equal(hit.syncedLyrics, "[00:00]Test");
  assert.deepEqual(
    calls.map((c) => c.pathname),
    ["/api/get", "/api/search"],
  );
  assert.equal(calls[0].searchParams.get("artist_name"), "Artist");
});

test("LRCLIB word timestamps preserve gaps, missing ends and punctuation", () => {
  const [line] = parseRecord({
    lyricsfile:
      "lines:\n  - text: One two!\n    start_ms: 50\n    end_ms: 3200\n    words:\n      - {text: One, start_ms: 100, end_ms: 1200}\n      - {text: two, start_ms: 1800}",
  });
  assert.deepEqual(line.words, [
    { text: "One", time: 0.1, end: 1.2 },
    { text: " two!", time: 1.8, end: 3.2 },
  ]);
});
test("Enhanced LRC uses embedded offset and final timestamp", () => {
  const [line] = parseLrc(
    "[offset:100]\n[00:01.10]<00:01.10>First <00:02.10>Second<00:03.10>",
  );
  assert.equal(line.time, 1);
  assert.deepEqual(line.words, [
    { time: 1, end: 2, text: "First " },
    { time: 2, end: 3, text: "Second" },
  ]);
});
test("malformed YAML falls back to line sync without artificial word times", () => {
  assert.deepEqual(
    parseRecord({ lyricsfile: "lines: [", syncedLyrics: "[00:02]One two" }),
    [{ text: "One two", time: 2 }],
  );
});

test("folder imports distinguish albums and keep stable IDs", () => {
  const file = { name: "01.wav", size: 10, lastModified: 123 };
  const first = { ...file, webkitRelativePath: "Music/A/01.wav" };
  const second = { ...file, webkitRelativePath: "Music/B/01.wav" };
  assert.notEqual(trackId(first), trackId(second));
  assert.equal(trackId(first), trackId({ ...first }));
  assert.equal(trackId(file), "01.wav-10-123");
});

test("manual search keeps alternate versions and labels usable lyrics", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    const params = new URL(url).searchParams;
    assert.equal(params.get("track_name"), "A & B");
    assert.equal(params.has("artist_name"), false);
    return Response.json([
      { id: 1, duration: 200, syncedLyrics: "[00:00]<00:00>One <00:01>Two" },
      { id: 2, duration: 240, syncedLyrics: "[00:00]Test" },
      { id: 3, plainLyrics: "Text" },
      { id: 4, instrumental: true },
      { id: 5, plainLyrics: "   " },
    ]);
  });
  const hits = await searchLyrics(" A & B ", "  ");
  assert.deepEqual(
    hits.map((h) => h.type),
    ["words", "lines", "plain"],
  );
  assert.equal(hits[0].lyrics.lines[0].words.length, 2);
});

test("cover lookup prioritizes the album, then a unique external picture", () => {
  const f = (path) => ({
    name: path.split("/").pop(),
    webkitRelativePath: path,
  });
  const art = f("Folder/Covers/A.png"),
    album = f("Folder/Album/cover.jpg"),
    track = f("Folder/Album/B.jpg");
  const lookup = coverLookup([art, album, track], true);
  assert.equal(lookup(f("Folder/Album/B.wav")), track);
  assert.equal(lookup(f("Folder/Album/A.wav")), album);
  assert.equal(lookup(f("Folder/Music/A.wav")), art);
});

test("studio round-trips word starts and gaps through editable LRC", () => {
  const raw = "[00:01.125]<00:01.125>One <00:01.700><00:02.000>two<00:02.500>";
  const source = parseLrc(raw);
  const text = editableLyrics({ selectedLyrics: { lines: source } });
  assert.deepEqual(parseLrc(editedLyrics(text).lrc), source);
});
test("studio preserves plain text and rejects partially timed lyrics", () => {
  assert.equal(editedLyrics("One\nTwo").selectedLyrics.plain, "One\nTwo");
  assert.throws(() => editedLyrics("[00:01]One\nTwo"));
});
