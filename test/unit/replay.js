import { test } from "node:test";
import assert from "node:assert/strict";
import { initialState, validateMove } from "../../src/server/solitare.js";
import { replayGame } from "../../src/server/replay.js";

const normalized = (state) =>
  Object.fromEntries(
    Object.entries(state).map(([name, cards]) => [
      name,
      cards.map((card) => ({ ...card, value: String(card.value) })),
    ]),
  );
const place = (state, pile, index, suit, value) => {
  const target = state[pile].at(index);
  const found = Object.values(state)
    .flat()
    .find((card) => card.suit === suit && String(card.value) === String(value));
  const previous = { suit: target.suit, value: target.value };
  target.suit = found.suit;
  target.value = found.value;
  found.suit = previous.suit;
  found.value = previous.value;
};

test("new and legacy replays reproduce draws, revealed cards, foundations, and recycling without mutating the live game", async () => {
  let state = initialState();
  place(state, "pile1", 0, "clubs", 8);
  place(state, "pile2", -1, "hearts", 7);
  place(state, "pile3", -1, "hearts", 2);
  place(state, "draw", -1, "clubs", "ace");
  const initial = structuredClone(state),
    moves = [],
    states = [normalized(state)];
  const play = async (src, dst, cards) => {
    const move = {
      src,
      dst,
      cards: cards.map(({ suit, value }) => ({ suit, value })),
    };
    state = await validateMove(state, move, 1);
    moves.push(move);
    states.push(normalized(state));
  };
  await play("pile2", "pile1", state.pile2.slice(-1));
  await play("draw", "discard", state.draw.slice(-1));
  await play("discard", "stack1", state.discard.slice(-1));
  await play("stack1", "pile3", state.stack1.slice(-1));
  while (state.draw.length) await play("draw", "discard", state.draw.slice(-1));
  await play("discard", "draw", [...state.discard].reverse());
  const game = {
    state,
    moves: moves.length,
    drawCount: 1,
    initialState: initial,
  };
  const before = structuredClone({ game, moves });
  for (const number of [0, 1, 2, 3, 4, moves.length]) {
    assert.deepEqual(await replayGame(game, moves, number), states[number]);
    assert.deepEqual(
      await replayGame({ ...game, initialState: undefined }, moves, number),
      states[number],
    );
  }
  assert.equal(states[0].pile2[0].up, false);
  assert.equal(states[1].pile2[0].up, true);
  assert.deepEqual({ game, moves }, before);
});

test("legacy replay preserves Draw 3 partial draws after recycling", async () => {
  let state = initialState();
  place(state, "draw", -3, "clubs", "ace");
  const moves = [],
    states = [normalized(state)];
  const play = async (src, dst, cards) => {
    const move = {
      src,
      dst,
      cards: cards.map(({ suit, value }) => ({ suit, value })),
    };
    state = await validateMove(state, move, 3);
    moves.push(move);
    states.push(normalized(state));
  };
  await play("draw", "discard", state.draw.slice(-3).reverse());
  await play("discard", "stack1", state.discard.slice(-1));
  while (state.draw.length)
    await play("draw", "discard", state.draw.slice(-3).reverse());
  await play("discard", "draw", [...state.discard].reverse());
  while (state.draw.length)
    await play("draw", "discard", state.draw.slice(-3).reverse());
  assert.equal(moves.at(-1).cards.length, 2);
  const game = { state, moves: moves.length, drawCount: 3 };
  for (const number of [0, 1, 2, 9, moves.length])
    assert.deepEqual(await replayGame(game, moves, number), states[number]);
});

test("replay rejects missing/forged history, mismatched current boards, and invalid indices", async () => {
  const initial = initialState();
  const move = { src: "draw", dst: "discard", cards: initial.draw.slice(-1) };
  const state = await validateMove(initial, move);
  const game = { state, initialState: initial, moves: 1, drawCount: 1 };
  await assert.rejects(replayGame(game, [], 0));
  await assert.rejects(replayGame(game, [move], -1));
  await assert.rejects(replayGame(game, [move], 2));
  await assert.rejects(replayGame({ ...game, state: initial }, [move], 1));
  await assert.rejects(
    replayGame(
      { ...game, initialState: undefined },
      [{ ...move, cards: [{ suit: "invalid", value: 99 }] }],
      1,
    ),
  );
  await assert.rejects(replayGame({ state, moves: 0, drawCount: 1 }, [], 0));
});
