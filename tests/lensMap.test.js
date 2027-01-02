import { test } from "node:test";
import assert from "node:assert/strict";
import { fillLensMap } from "../src/lensMap.js";

test("lens preserves the center and bends only the rim toward the interior", () => {
  const w = 201,
    h = 61;
  const pixels = new Uint8ClampedArray(w * h * 4);
  fillLensMap(pixels, w, h, 999, 12);
  const at = (x, y) => [...pixels.slice((y * w + x) * 4, (y * w + x + 1) * 4)];
  assert.deepEqual(at(100, 30), [128, 128, 128, 255]);
  assert.deepEqual(at(100, 12), at(100, 30));
  assert.ok(at(100, 0)[1] > at(100, 6)[1] && at(100, 6)[1] > 128);
  assert.equal(at(100, 0)[0], 128);
  assert.equal(at(100, 0)[1] + at(100, 60)[1], 256);
  assert.equal(at(0, 30)[0] + at(200, 30)[0], 256);
  assert.ok(at(9, 9)[0] > 128 && at(9, 9)[1] > 128);
});
