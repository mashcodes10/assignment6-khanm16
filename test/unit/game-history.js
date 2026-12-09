import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import Game from "../../src/server/models/game.js";
import Move from "../../src/server/models/move.js";
import "../../src/server/models/user.js";
import routes from "../../src/server/api/v1/game.js";
import { historyChange, gameVersion } from "../../src/server/game-history.js";
import { initialState, validateMove } from "../../src/server/solitare.js";
import { prepareMoveHistory } from "../../src/server/results.js";
import { publicBoard } from "../../src/server/public-board.js";

const normalize = (state) => JSON.parse(JSON.stringify(state));
const copy = (state) =>
  Object.fromEntries(
    Object.entries(state).map(([key, cards]) => [
      key,
      cards.map((c) => ({ suit: c.suit, value: String(c.value), up: c.up })),
    ]),
  );
const owner = "507f1f77bcf86cd799439011",
  id = "507f191e810c19729de860ea";
const entry = (move) => ({ ...move, user: owner, game: id, date: new Date() });

test("undo/redo crosses 70 stock moves back to the initial deal and forward again, including recycling and Draw 3", async () => {
  const initial = copy(initialState());
  let game = {
    initialState: initial,
    state: initial,
    drawCount: 3,
    moves: 0,
    history: [],
    redo: [],
    active: true,
  };
  const snapshots = [initial];
  for (let i = 0; i < 70; i++) {
    const move = game.state.draw.length
      ? {
          src: "draw",
          dst: "discard",
          cards: game.state.draw.slice(-3).reverse(),
        }
      : {
          src: "discard",
          dst: "draw",
          cards: [...game.state.discard].reverse(),
        };
    game.state = await validateMove(game.state, move, 3);
    game.history.push(entry(move));
    game.moves++;
    snapshots.push(normalize(game.state));
  }
  for (let i = 69; i >= 0; i--) {
    game = { ...game, ...(await historyChange(game, game.history, "undo")) };
    assert.deepEqual(game.state, snapshots[i]);
    assert.equal(game.moves, i);
    assert.equal(game.redo.length, 70 - i);
  }
  assert.deepEqual(game.state, initial);
  for (let i = 1; i <= 70; i++) {
    game = { ...game, ...(await historyChange(game, game.history, "redo")) };
    assert.deepEqual(game.state, snapshots[i]);
    assert.equal(game.moves, i);
  }
  assert.equal(game.redo.length, 0);
  await assert.rejects(historyChange(game, game.history, "redo"), /No moves/);
});

test("undo restores hidden cards, redo reveals them, and completed games reopen and win again", async () => {
  const initial = copy(initialState());
  // A minimal deterministic near-win board keeps the real full-deck identities.
  const state = Object.fromEntries(Object.keys(initial).map((n) => [n, []]));
  const ranks = [
    "ace",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "jack",
    "queen",
    "king",
  ];
  ["hearts", "clubs", "diamonds", "spades"].forEach(
    (suit, i) =>
      (state[`stack${i + 1}`] = ranks.map((value) => ({
        value,
        suit,
        up: true,
      }))),
  );
  state.pile1 = [state.stack4.pop()];
  const move = entry({ src: "pile1", dst: "stack4", cards: state.pile1 });
  const final = await validateMove(state, move);
  let game = {
    initialState: state,
    state: final,
    drawCount: 1,
    moves: 1,
    history: [move],
    active: false,
    won: true,
    end: new Date(),
  };
  game = { ...game, ...(await historyChange(game, game.history, "undo")) };
  assert.equal(game.active, true);
  assert.equal(game.won, false);
  assert.equal(game.end, null);
  assert.deepEqual(game.state, state);
  game = { ...game, ...(await historyChange(game, game.history, "redo")) };
  assert.equal(game.active, false);
  assert.equal(game.won, true);
  assert.ok(game.end instanceof Date);
  assert.deepEqual(game.state, final);
  const hidden = copy(initialState());
  hidden.pile1 = [
    { suit: "hearts", value: "ace", up: false },
    { suit: "clubs", value: "ace", up: true },
  ];
  const reveal = entry({
    src: "pile1",
    dst: "stack1",
    cards: [hidden.pile1.at(-1)],
  });
  const revealed = await validateMove(hidden, reveal);
  const back = await historyChange(
    { initialState: hidden, state: revealed, moves: 1, drawCount: 1 },
    [reveal],
    "undo",
  );
  assert.equal(back.state.pile1[0].up, false);
  const forward = await historyChange(back, [], "redo");
  assert.equal(forward.state.pile1[0].up, true);
});

test("history endpoints enforce ownership, persist redo, migrate legacy history, and reject stale writes", async (t) => {
  const initial = copy(initialState());
  const move = new Move(
    entry({
      src: "draw",
      dst: "discard",
      cards: initial.draw.slice(-3).reverse(),
    }),
  );
  const state = await validateMove(initial, move, 3);
  let game = new Game({
    _id: id,
    owner,
    game: "klondike",
    state,
    moves: 1,
    drawCount: 3,
  });
  let conflict = false,
    failed = false;
  t.mock.method(Game, "findById", async () => {
    if (failed) throw new Error("private DB error");
    return game;
  });
  t.mock.method(Move, "find", async () => [move]);
  t.mock.method(Game, "findOneAndUpdate", async (query, update, options) => {
    assert.deepEqual(query, gameVersion(game));
    assert.equal(options.runValidators, true);
    assert.equal(update.$inc.revision, 1);
    if (conflict) return null;
    Object.assign(game, update.$set);
    game.revision++;
    return game;
  });
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.session = req.headers["x-user"]
      ? { user: { _id: req.headers["x-user"] } }
      : {};
    next();
  });
  routes(app);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  t.after(() => new Promise((r) => server.close(r)));
  const post = (direction, user = owner) =>
    fetch(
      `http://127.0.0.1:${server.address().port}/v1/game/${id}/${direction}`,
      { method: "POST", headers: user ? { "x-user": user } : {} },
    );
  assert.equal((await post("undo", null)).status, 401);
  assert.equal((await post("undo", "other")).status, 403);
  assert.equal((await post("redo")).status, 409);
  let response = await post("undo");
  assert.equal(response.status, 200);
  let data = await response.json();
  assert.deepEqual(data.state, publicBoard(initial));
  assert.equal(data.canUndo, false);
  assert.equal(data.canRedo, true);
  assert.equal(game.historyMigrated, true);
  assert.equal(game.history.length, 0);
  assert.deepEqual(prepareMoveHistory(game, [move]), []);
  assert.deepEqual(normalize(game.initialState), initial);
  response = await post("redo");
  assert.equal(response.status, 200);
  data = await response.json();
  assert.deepEqual(data.state, publicBoard(state));
  assert.equal(data.canUndo, true);
  assert.equal(data.canRedo, false);
  conflict = true;
  assert.equal((await post("undo")).status, 409);
  conflict = false;
  failed = true;
  assert.equal((await post("undo")).status, 500);
  failed = false;
  game.history[0].cards = [];
  assert.equal((await post("undo")).status, 409);
  game = null;
  assert.equal((await post("undo")).status, 404);
});
