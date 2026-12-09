import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import Game from "../../src/server/models/game.js";
import "../../src/server/models/user.js";
import Move from "../../src/server/models/move.js";
import routes from "../../src/server/api/v1/game.js";
import { initialState, validateMove } from "../../src/server/solitare.js";
import { publicBoard } from "../../src/server/public-board.js";

const id = "507f191e810c19729de860ea",
  owner = "507f1f77bcf86cd799439011";
test("read-only replay API returns the selected board for current and older games and never writes", async (t) => {
  const initial = initialState();
  const move = {
    src: "draw",
    dst: "discard",
    cards: initial.draw.slice(-3).reverse(),
    user: owner,
    game: id,
  };
  const state = await validateMove(initial, move, 3);
  const game = new Game({
    _id: id,
    owner,
    game: "klondike",
    initialState: initial,
    state,
    moves: 1,
    drawCount: 3,
    history: [move],
  });
  const before = game.toObject();
  let found = game,
    failed = false;
  t.mock.method(Game, "findById", async () => {
    if (failed) throw new Error("database unavailable");
    return found;
  });
  t.mock.method(Move, "find", async () => []);
  t.mock.method(Game.prototype, "save", () => {
    throw new Error("Replay must never save");
  });
  t.mock.method(Game, "findOneAndUpdate", () => {
    throw new Error("Replay must never update");
  });
  const app = express();
  routes(app);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/v1/game/${id}/replay/`;
  const response = await fetch(base + "1");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const result = await response.json();
  assert.deepEqual(result.state, publicBoard(game.state));
  assert.ok(result.state.draw.every((card) => !card.suit && !card.value));
  assert.equal(result.move, 1);
  assert.equal(result.totalMoves, 1);
  assert.deepEqual(
    (await (await fetch(base + "0")).json()).state,
    publicBoard(game.initialState),
  );
  assert.deepEqual(game.toObject(), before);
  game.initialState = undefined;
  assert.deepEqual(
    (await (await fetch(base + "1")).json()).state,
    publicBoard(game.state),
  );
  assert.equal((await fetch(base + "2")).status, 404);
  for (const value of ["-1", "1.5", "bogus", "999999999999999999999"])
    assert.equal((await fetch(base + value)).status, 400);
  game.moves = 2;
  assert.equal((await fetch(base + "1")).status, 409);
  found = null;
  assert.equal((await fetch(base + "0")).status, 404);
  failed = true;
  assert.equal((await fetch(base + "0")).status, 500);
});

test("initial deal is an independent persisted game field", () => {
  const initial = initialState();
  const game = new Game({
    owner,
    game: "klondike",
    state: initial,
    initialState: initial,
  });
  game.state.draw.pop();
  assert.equal(game.initialState.draw.length, 24);
  assert.equal(game.state.draw.length, 23);
  assert.equal(game.toObject().initialState.draw.length, 24);
});
