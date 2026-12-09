import { test } from "node:test";
import assert from "node:assert/strict";
import {
  autocomplete,
  nextFoundationMove,
} from "../../src/shared/autocomplete.js";
import { validateMove } from "../../src/server/solitare.js";

const board = () =>
  Object.fromEntries(
    [
      ...Array.from({ length: 7 }, (_, i) => `pile${i + 1}`),
      ...Array.from({ length: 4 }, (_, i) => `stack${i + 1}`),
      "draw",
      "discard",
    ].map((name) => [name, []]),
  );
const card = (value, suit = "hearts", up = true) => ({ value, suit, up });

test("autocomplete awaits each validated move, reveals cards, revisits piles, and stops at a fixed point", async () => {
  const state = board();
  state.pile1 = [card(3), card(2)];
  state.pile2 = [card("ace", "hearts", false), card("ace", "clubs")];
  state.pile3 = [card("ace", "diamonds")];
  state.pile4 = [card("ace", "spades")];
  state.pile5 = [card(9)];
  state.discard = [card(2, "clubs")];
  state.draw = [card(2, "diamonds", false)];
  const original = structuredClone(state);
  let saved = state,
    inFlight = false;
  const history = [];
  const snapshots = [];
  const count = await autocomplete(
    state,
    async (move) => {
      assert.equal(inFlight, false);
      inFlight = true;
      const next = await validateMove(saved, move);
      history.push(move);
      saved = next;
      inFlight = false;
      return next;
    },
    (next, n) => {
      assert.equal(n, history.length);
      snapshots.push(next);
    },
  );
  assert.equal(count, 6);
  assert.equal(snapshots.length, 6);
  assert.equal(saved.stack1.length, 1);
  assert.equal(saved.stack2.length, 3);
  assert.equal(saved.discard.length, 1);
  assert.equal(saved.draw.length, 1);
  assert.equal(nextFoundationMove(saved), null);
  assert.deepEqual(state, original);
  assert.ok(
    history.every(
      (m) =>
        m.src.startsWith("pile") &&
        m.dst.startsWith("stack") &&
        m.cards.length === 1,
    ),
  );
});

test("autocomplete respects face-down tops, buried cards, suit/rank rules, and all four foundations", () => {
  const state = board();
  state.pile1 = [card("ace", "hearts", false)];
  state.pile2 = [card("ace"), card(7)];
  state.pile3 = [card(3, "clubs")];
  state.stack1 = [card("ace", "clubs")];
  state.stack2 = [card("ace", "hearts")];
  state.stack3 = [card("ace", "diamonds")];
  state.stack4 = [card("ace", "spades")];
  assert.equal(nextFoundationMove(state), null);
  state.pile3 = [card(2, "spades")];
  assert.equal(nextFoundationMove(state).dst, "stack4");
});

test("autocomplete stops on server rejection, abort, or a non-advancing response", async () => {
  const state = board();
  state.pile1 = [card("ace")];
  state.pile2 = [card("ace", "clubs")];
  let confirmed = 0,
    sent = 0;
  await assert.rejects(
    autocomplete(
      state,
      async () => {
        sent++;
        throw new Error("not the game owner");
      },
      () => confirmed++,
    ),
    /not the game owner/,
  );
  assert.equal(sent, 1);
  assert.equal(confirmed, 0);
  await assert.rejects(
    autocomplete(
      state,
      async () => state,
      () => confirmed++,
    ),
    /did not advance/,
  );
  const controller = new AbortController();
  controller.abort();
  assert.equal(
    await autocomplete(
      state,
      async () => {
        throw new Error("must not send");
      },
      () => confirmed++,
      controller.signal,
    ),
    0,
  );
  assert.equal(confirmed, 0);
});
