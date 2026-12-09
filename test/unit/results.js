import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareMoveHistory } from "../../src/server/results.js";

test("results merge legacy and embedded history chronologically, deduplicate IDs, and calculate fixed timing", () => {
  const game = {
    start: "2026-12-09T10:00:00Z",
    history: [
      { _id: "b", date: "2026-12-09T10:00:30Z", src: "pile1" },
      { _id: "c", date: "2026-12-09T10:01:00Z", src: "discard" },
    ],
  };
  const legacy = [
    { _id: "b", date: "2026-12-09T10:00:30Z", src: "old" },
    { _id: "a", date: "2026-12-09T10:00:10Z", src: "draw" },
  ];
  const before = structuredClone({ game, legacy });
  const moves = prepareMoveHistory(game, legacy);
  assert.deepEqual(
    moves.map((move) => move._id),
    ["a", "b", "c"],
  );
  assert.deepEqual(
    moves.map((move) => move.number),
    [1, 2, 3],
  );
  assert.deepEqual(
    moves.map((move) => move.elapsed_ms),
    [10000, 30000, 60000],
  );
  assert.deepEqual(
    moves.map((move) => move.duration_ms),
    [10000, 20000, 30000],
  );
  assert.equal(moves[1].src, "pile1");
  assert.deepEqual({ game, legacy }, before);
});

test("results preserve equal-time moves and handle missing legacy timestamps without NaN", () => {
  const moves = prepareMoveHistory({
    start: null,
    history: [
      { _id: "1", date: "2026-12-09T10:00:00Z" },
      { _id: "2", date: "2026-12-09T10:00:00Z" },
      { _id: "3", date: null },
    ],
  });
  assert.deepEqual(
    moves.map((move) => move._id),
    ["1", "2", "3"],
  );
  assert.equal(moves[0].elapsed_ms, null);
  assert.equal(moves[0].duration_ms, null);
  assert.equal(moves[1].duration_ms, 0);
  assert.equal(moves[2].duration_ms, null);
  assert.deepEqual(prepareMoveHistory({}), []);
});
