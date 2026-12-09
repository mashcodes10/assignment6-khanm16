import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import Game from "../../src/server/models/game.js";
import User from "../../src/server/models/user.js";
import Move from "../../src/server/models/move.js";
import routes from "../../src/server/api/v1/game.js";
import { initialState } from "../../src/server/solitare.js";

const owner = "507f1f77bcf86cd799439011";
const id = "507f191e810c19729de860ea";
const firstMove = "507f191e810c19729de860eb";
const lastMove = "507f191e810c19729de860ec";

test("results API exposes all ordered moves with public usernames, plus safe empty/error states", async (t) => {
  const app = express();
  routes(app);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/v1/game/`;
  const game = new Game({
    _id: id,
    owner,
    game: "klondike",
    state: initialState(),
    moves: 2,
    start: new Date("2026-12-09T10:00:00.500Z"),
    history: [
      {
        _id: lastMove,
        user: owner,
        game: id,
        src: "draw",
        dst: "discard",
        cards: [],
        date: new Date("2026-12-09T10:00:30Z"),
      },
    ],
  });
  let found = game,
    unavailable = false,
    users = [{ _id: owner, username: "player" }];
  let legacy = [
    {
      _id: firstMove,
      user: owner,
      src: "draw",
      dst: "discard",
      cards: [],
      date: new Date("2026-12-09T10:00:10Z"),
    },
    game.history[0],
  ];
  t.mock.method(Game, "findById", async () => {
    if (unavailable) throw new Error("private database details");
    return found;
  });
  t.mock.method(Move, "find", async (query) => {
    assert.equal(query.game, id);
    return legacy;
  });
  t.mock.method(User, "find", (query, projection) => {
    assert.deepEqual(query, { _id: { $in: [owner] } });
    assert.equal(projection, "username");
    return { lean: async () => users };
  });
  const response = await fetch(base + id + "?moves=true");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const data = await response.json();
  assert.equal(data.owner, "player");
  assert.equal(data.start, Date.parse("2026-12-09T10:00:00.500Z"));
  assert.equal(data.game, "klondike");
  assert.equal(data.moves.length, 2);
  assert.deepEqual(
    data.moves.map((move) => move._id),
    [firstMove, lastMove],
  );
  assert.deepEqual(
    data.moves.map((move) => move.elapsed_ms),
    [9500, 29500],
  );
  assert.deepEqual(
    data.moves.map((move) => move.duration_ms),
    [9500, 20000],
  );
  assert.ok(data.moves.every((move) => move.player === "player"));
  assert.equal(typeof (await (await fetch(base + id)).json()).moves, "number");
  users = [];
  assert.equal(
    (await (await fetch(base + id + "?moves")).json()).moves[0].player,
    null,
  );
  game.history = [];
  game.moves = 0;
  legacy = [];
  assert.deepEqual(
    (await (await fetch(base + id + "?moves")).json()).moves,
    [],
  );
  found = null;
  assert.equal((await fetch(base + id + "?moves")).status, 404);
  assert.equal((await fetch(base + "bad-id?moves")).status, 404);
  unavailable = true;
  const failed = await fetch(base + id + "?moves");
  assert.equal(failed.status, 500);
  assert.doesNotMatch((await failed.json()).error, /private database details/);
});
