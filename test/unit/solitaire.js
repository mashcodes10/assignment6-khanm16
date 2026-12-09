import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filterGameForProfile,
  initialState,
  validateMove,
} from "../../src/server/solitare.js";
const empty = () =>
  Object.fromEntries(
    [
      "draw",
      "discard",
      ...Array.from({ length: 7 }, (_, i) => `pile${i + 1}`),
      ...Array.from({ length: 4 }, (_, i) => `stack${i + 1}`),
    ].map((n) => [n, []]),
  );
const card = (value, suit = "hearts", up = true) => ({ value, suit, up });
const move = (src, dst, cards) => ({ src, dst, cards });

test("deal has 52 unique cards, seven exposed tableau tops and 24 stock cards", () => {
  const s = initialState(),
    cards = Object.values(s).flat();
  assert.equal(cards.length, 52);
  assert.equal(new Set(cards.map((c) => `${c.suit}:${c.value}`)).size, 52);
  assert.equal(s.draw.length, 24);
  for (let i = 1; i <= 7; i++) {
    assert.equal(s[`pile${i}`].length, i);
    assert.equal(s[`pile${i}`].filter((c) => c.up).length, 1);
    assert.equal(s[`pile${i}`].at(-1).up, true);
  }
});

test("moves a sequence and reveals its source without mutating input", async () => {
  const s = empty();
  s.pile1 = [card(2, "clubs", false), card(7), card(6, "clubs")];
  s.pile2 = [card(8, "spades")];
  const before = structuredClone(s);
  const next = await validateMove(s, move("pile1", "pile2", s.pile1.slice(1)));
  assert.deepEqual(s, before);
  assert.equal(next.pile1[0].up, true);
  assert.equal(next.pile2.length, 3);
});

test("foundation builds by suit from ace; foundations can return to tableau", async () => {
  const s = empty();
  s.discard = [card("ace")];
  const next = await validateMove(s, move("discard", "stack1", s.discard));
  assert.equal(next.stack1.length, 1);
  await assert.rejects(
    validateMove(next, move("stack1", "stack2", next.stack1)),
  );
  next.pile1 = [card(2, "clubs")];
  assert.equal(
    (await validateMove(next, move("stack1", "pile1", next.stack1))).pile1
      .length,
    2,
  );
  s.discard = [card(2)];
  await assert.rejects(validateMove(s, move("discard", "stack1", s.discard)));
  next.discard = [card(2, "clubs")];
  await assert.rejects(
    validateMove(next, move("discard", "stack1", next.discard)),
  );
});

test("only kings fill empty tableau piles", async () => {
  const s = empty();
  s.discard = [card("queen")];
  await assert.rejects(validateMove(s, move("discard", "pile1", s.discard)));
  s.discard = [card("king")];
  assert.equal(
    (await validateMove(s, move("discard", "pile1", s.discard))).pile1.length,
    1,
  );
});

test("rejects face-down, forged, buried, same-color and malformed sequences", async () => {
  const s = empty();
  s.pile1 = [card(7), card(6, "clubs")];
  s.pile2 = [card(8)];
  await assert.rejects(validateMove(s, move("pile1", "pile2", [s.pile1[0]])));
  await assert.rejects(validateMove(s, move("pile1", "pile2", s.pile1)));
  s.pile2 = [card(8, "clubs")];
  s.pile1[0].up = false;
  await assert.rejects(validateMove(s, move("pile1", "pile2", s.pile1)));
  s.pile1 = [card(7), card(5, "clubs")];
  await assert.rejects(validateMove(s, move("pile1", "pile2", s.pile1)));
  await assert.rejects(validateMove(s, move("pile1", "pile2", [card("king")])));
  await assert.rejects(validateMove(s, move("pile1", "pile2", [])));
});

test("draw three, partial draw, and recycle preserve order and visibility", async () => {
  const s = empty();
  s.draw = [
    card(2, "hearts", false),
    card(3, "clubs", false),
    card(4, "spades", false),
    card(5, "diamonds", false),
  ];
  const next = await validateMove(
    s,
    move("draw", "discard", s.draw.slice(-3).reverse()),
    3,
  );
  assert.deepEqual(
    next.discard.map((c) => c.value),
    [5, 4, 3],
  );
  assert.ok(next.discard.every((c) => c.up));
  await assert.rejects(
    validateMove(next, move("discard", "draw", [...next.discard].reverse()), 3),
  );
  const drawn = await validateMove(next, move("draw", "discard", next.draw), 3);
  const recycled = await validateMove(
    drawn,
    move("discard", "draw", [...drawn.discard].reverse()),
    3,
  );
  assert.deepEqual(recycled, s);
  await assert.rejects(
    validateMove(s, move("draw", "discard", [s.draw.at(-1)]), 3),
  );
});

test("profile game summaries omit the board so hidden cards stay private", () => {
  const summary = filterGameForProfile({
    _id: "id",
    active: true,
    state: initialState(),
    moves: 0,
  });
  assert.equal("state" in summary, false);
  assert.equal(summary.id, "id");
});

test("shared placement rules explain illegal moves without a request", async () => {
  const { placementError } = await import("../../src/shared/rules.js");
  const card = (value, suit, up = true) => ({ value, suit, up });
  assert.equal(
    placementError([card(7, "spades")], "discard", "pile2", card(5, "clubs")),
    "Tableau piles descend in alternating colors; empty piles require a king",
  );
  assert.equal(
    placementError([card(4, "hearts")], "pile7", "pile6", card(5, "spades")),
    null,
  );
  assert.equal(
    placementError([card("ace", "spades")], "pile1", "stack1"),
    null,
  );
  assert.equal(
    placementError([card(2, "spades")], "pile1", "stack1"),
    "Foundations build from ace to king in one suit",
  );
  assert.equal(
    placementError([card("king", "hearts")], "pile5", "pile1"),
    null,
  );
  assert.equal(
    placementError([card("ace", "clubs")], "stack1", "stack2"),
    "Foundations may only move back to the tableau",
  );
  assert.equal(
    placementError([card(9, "hearts")], "pile2", "discard"),
    "Invalid destination",
  );
});
