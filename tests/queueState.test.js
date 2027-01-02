import { test } from "node:test";
import assert from "node:assert/strict";
import {
  makeQueue,
  visit,
  target,
  toggleShuffle,
  editQueue,
  reconcile,
} from "../src/queueState.js";
const ids = ["A", "B", "C", "D"];
const step = (q, d, r = 0) => visit(q, target(q, d, r), d);
test("shuffle A → B → A and forward again without another draw", () => {
  let calls = 0;
  const q = makeQueue(ids, "A", true, "", () => {
    calls++;
    return 0.99;
  });
  const b = step(q, 1),
    a = step(b, -1);
  assert.deepEqual(
    [q.current, b.current, a.current, step(a, 1).current],
    ["A", "B", "A", "B"],
  );
  assert.equal(calls, 2);
  assert.equal(a.order, q.order);
});
test("shuffle visits every song once and repeat uses the same permutation", () => {
  let q = makeQueue(ids, "C", true, "", () => 0);
  const order = q.order;
  assert.deepEqual(order, ["C", "B", "D", "A"]);
  for (const id of order.slice(1)) {
    q = step(q, 1);
    assert.equal(q.current, id);
  }
  assert.equal(target(q, 1, 0, true), null);
  assert.equal(target(q, 1, 2, true), "A");
  assert.equal(step(q, 1, 1).current, "C");
  assert.equal(step(step(q, 1, 1), -1).current, "A");
  assert.deepEqual(toggleShuffle(q).order, ids);
});
test("playlist edits, actual history after a jump, removal and clear", () => {
  let q = makeQueue(["C", "A", "B"], "C", false, "list");
  assert.equal(target(q, 1, 0), "A");
  q = visit(q, "B");
  q = editQueue(q, "next", "D");
  assert.equal(step(q, -1).current, "C");
  assert.equal(step(q, 1).current, "D");
  q = editQueue(q, "move", "A", "D");
  assert.deepEqual(q.order, ["C", "B", "D", "A"]);
  q = editQueue(q, "remove", "B");
  assert.equal(q.current, "D");
  assert.equal(target(q, -1, 0), "C");
  q = editQueue(q, "clear");
  assert.deepEqual(reconcile(q, ids).order, ["D"]);
  assert.equal(target(q, 1, 1, true), "D");
});
test("restore permutation, filter missing tracks, retain history across toggle", () => {
  let q = step(
    makeQueue(ids, "A", true, "", () => 0),
    1,
  );
  const saved = JSON.parse(JSON.stringify(q));
  assert.deepEqual(reconcile(saved, ids), q);
  assert.equal(step(toggleShuffle(q), -1).current, "A");
  assert.deepEqual(reconcile(saved, ids.slice(1)).past, []);
  assert.deepEqual(reconcile(saved, []).order, []);
});

test("repeat one suppresses preloading another song but allows manual Next", () => {
  const q = makeQueue(ids, "B");
  assert.equal(target(q, 1, 2, true), "B");
  assert.equal(target(q, 1, 2), "C");
  assert.equal(target(makeQueue(["A"], "A"), 1, 0, true), null);
});

test("deleting the last current item never leaves Previous pointing at itself", () => {
  const q = step(step(step(makeQueue(ids, "A"), 1), 1), 1);
  const rest = reconcile(q, ids.slice(0, 3));
  assert.equal(rest.current, "C");
  assert.equal(target(rest, -1, 0), "B");
});

test("editing after Back replaces forward history and preserves the prior visit", () => {
  let q = step(step(step(makeQueue(ids, "A"), 1), 1), -1);
  q = editQueue(q, "next", "D");
  assert.equal(target(q, 1, 0, true), "D");
  assert.equal(target(q, -1, 0), "A");
  assert.deepEqual(step(q, 1).order, ["A", "B", "D", "C"]);
});
