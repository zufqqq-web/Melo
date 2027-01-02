import test from "node:test";
import assert from "node:assert/strict";
import { activeProfile, saveProfile, lyricOffset } from "../src/profiles.js";
import { flat, presets } from "../src/listening.js";
import { lyricIndex } from "../src/music.js";

test("different endpoints with identical names keep separate EQ and delay", () => {
  const a = { id: "1", name: "Headphones" },
    b = { id: "2", name: "Headphones" };
  const first = saveProfile({}, a.id, { eq: presets.Бас, delay: 180 });
  const both = saveProfile(first, b.id, { eq: flat, delay: -30 });
  const saved = JSON.parse(JSON.stringify(both));
  assert.deepEqual(activeProfile(saved, a).eq, presets.Бас);
  assert.equal(lyricOffset(-50, activeProfile(saved, a)), 130);
  assert.equal(lyricOffset(-50, activeProfile(saved, b)), -80);
  assert.equal(activeProfile(first, b), null);
  assert.equal(activeProfile(saved, null), null);
  assert.equal(activeProfile({ ...saved, enabled: false }, a), null);
  assert.equal(activeProfile(saveProfile(saved, a.id, null), a), null);
  assert.equal(activeProfile(saved, a).delay, 180);
});
test("positive device delay moves lyric highlighting later and disconnect restores track timing", () => {
  const lines = [{ time: 0 }, { time: 1 }];
  const at = (now, p) => lyricIndex(lines, now - lyricOffset(-50, p) / 1000);
  assert.equal(at(1.1, { delay: 200 }), 0);
  assert.equal(at(1.2, { delay: 200 }), 1);
  assert.equal(at(1.1, null), 1);
});
test("malformed profiles cannot pass invalid gains or timing into playback", () => {
  for (const invalid of [
    { eq: flat, delay: NaN },
    { eq: [0], delay: 50 },
    { eq: flat, delay: -3000 },
    { eq: Array(7).fill(13), delay: 0 },
  ]) {
    assert.equal(
      activeProfile(saveProfile({}, "a", invalid), { id: "a" }),
      null,
    );
  }
});
