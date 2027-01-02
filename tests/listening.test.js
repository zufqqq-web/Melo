import test from "node:test";
import assert from "node:assert/strict";
import {
  groupTracks,
  toggleTrack,
  queueFor,
  recordListen,
  emptyLog,
  bands,
  presets,
  equalizer,
} from "../src/listening.js";

test("equalizer routes the media through each band and restores unity gain", () => {
  const nodes = [];
  const source = {},
    output = {};
  function audioNode() {
    const node = {
      connect(target) {
        this.next = target;
        return target;
      },
      gain: {
        setTargetAtTime(value) {
          this.value = value;
        },
      },
      frequency: {
        setTargetAtTime(v) {
          this.value = v;
        },
      },
      Q: {
        setTargetAtTime(v) {
          this.value = v;
        },
      },
    };
    nodes.push(node);
    return node;
  }
  const original = globalThis.AudioContext;
  try {
    globalThis.AudioContext = class {
      destination = output;
      currentTime = 0;
      createAnalyser = () => ({});
      createGain = audioNode;
      createBiquadFilter = audioNode;
      createMediaElementSource(media) {
        assert.equal(media, source);
        return {
          connect(target) {
            source.next = target;
          },
        };
      }
    };
    const graph = equalizer(source);
    const [trim, ...filters] = nodes.slice(0, 8);
    const parametric = nodes.slice(8, -1);
    assert.equal(source.next, graph.input(source));
    assert.equal(source.next.next, trim);
    [trim, ...filters, ...parametric].forEach((node, i, chain) =>
      assert.equal(node.next, chain[i + 1] || output),
    );
    assert.deepEqual(
      filters.map((f) => f.frequency.value),
      bands,
    );
    const routes = new Set([output]);
    const last = parametric.at(-1);
    last.connect = (node) => routes.add(node);
    last.disconnect = (node) => routes.delete(node);
    const branch = graph.spectrum();
    assert.deepEqual([...routes], [output, branch.analyser]);
    branch.disconnect();
    assert.deepEqual([...routes], [output]);
    graph.set(presets.Бас, [
      { hz: 56, q: 2, db: 4 },
      { hz: 600, q: 0.6, db: -3 },
      { hz: 6500, q: 4, db: 0 },
    ]);
    assert.equal(parametric[0].frequency.value, 56);
    assert.equal(parametric[1].Q.value, 0.6);
    assert.equal(parametric[1].gain.value, -3);
    assert.deepEqual(
      filters.map((f) => f.gain.value),
      presets.Бас,
    );
    assert.ok(trim.gain.value < 1);
    graph.set(presets.Ровный);
    assert.equal(trim.gain.value, 1);
    assert.ok(filters.every((f) => f.gain.value === 0));
  } finally {
    if (original === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = original;
  }
});

const a = { id: "a", artist: "Море", album: "Свет", title: "Закат" };
const b = { id: "b", artist: "море", album: "Свет", title: "Берег" };
const c = { id: "c", artist: "Город", album: "Свет", title: "Окна" };
test("artist grouping ignores case and separates same-titled albums by artist", () => {
  for (const kind of ["artists", "albums"]) {
    const groups = groupTracks([a, b, c], kind);
    assert.equal(groups.length, 2);
    assert.deepEqual(groups.find((g) => g.items.includes(a)).items, [a, b]);
  }
});
test("playlist membership, order and missing files", () => {
  const start = ["b", "c"];
  const ids = toggleTrack(toggleTrack(start, "a"), "c");
  assert.deepEqual(start, ["b", "c"]);
  assert.deepEqual(queueFor([a, b, c], ["missing", ...ids]), [b, a]);
  assert.deepEqual(queueFor([a], ["missing"]), [a]);
});
test("pausing a track does not duplicate its history entry", () => {
  const one = recordListen(emptyLog, a, 4, true, 50);
  const more = recordListen(one, a, 3, false, 51);
  assert.equal(more.history.length, 1);
  assert.equal(more.totals.a.count, 1);
  assert.equal(more.totals.a.seconds, 7);
  const next = recordListen(more, b, 6, true, 60);
  assert.deepEqual(
    next.history.map((t) => t.id),
    ["b", "a"],
  );
  assert.equal(one.totals.a.seconds, 4);
});
test("all equalizer presets use valid gains and include neutral reset", () => {
  for (const gains of Object.values(presets)) {
    assert.equal(gains.length, bands.length);
    assert.ok(gains.every((x) => x >= -12 && x <= 12));
  }
  assert.ok(presets["Ровный"].every((x) => x === 0));
});

import { spectrumBins } from "../src/spectrumBins.js";
test("spectrum uses distinct bands below Nyquist at common sample rates", () => {
  for (const rate of [8000, 44100, 48000, 96000, 192000]) {
    const bins = spectrumBins(rate, 4096, 144);
    assert.equal(bins.length, 145);
    assert.ok(bins[0] > 0 && bins.at(-1) <= 2048);
    assert.ok(bins.slice(1).every((v, i) => v > bins[i]));
  }
});
