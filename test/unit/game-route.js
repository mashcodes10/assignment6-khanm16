import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import Game from "../../src/server/models/game.js";
import "../../src/server/models/user.js";
import routes from "../../src/server/api/v1/game.js";
import { initialState } from "../../src/server/solitare.js";
import { publicBoard } from "../../src/server/public-board.js";

const owner = "507f1f77bcf86cd799439011";
const id = "507f191e810c19729de860ea";

test("move API enforces ownership, validates moves, and atomically saves state and history", async (t) => {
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
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/v1/game/${id}`;
  const game = new Game({
    _id: id,
    owner,
    game: "klondike",
    state: initialState(),
  });
  let found = game,
    saves = 0,
    conflict = false,
    databaseError = false;
  t.mock.method(Game, "findById", async () => {
    if (databaseError) throw new Error("database unavailable");
    return found;
  });
  t.mock.method(Game, "findOneAndUpdate", async (query, update, options) => {
    saves++;
    assert.equal(query.moves, 0);
    assert.equal(options.runValidators, true);
    assert.equal(update.$inc.moves, 1);
    assert.equal(update.$inc.revision, 1);
    assert.deepEqual(update.$set.redo, []);
    assert.equal(String(update.$push.history.user), owner);
    assert.equal(update.$push.history.src, "draw");
    assert.ok(update.$push.history.date instanceof Date);
    assert.equal(update.$set.state.discard.length, 1);
    return conflict ? null : { state: update.$set.state, moves: 1 };
  });
  const valid = {
    src: "draw",
    dst: "discard",
    cards: game.state.draw
      .slice(-1)
      .map(({ suit, value }) => ({ suit, value })),
  };
  const put = (user = owner, body = valid) =>
    fetch(url, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        ...(user ? { "x-user": user } : {}),
      },
      body: JSON.stringify(body),
    });
  const unsupported = await fetch(url.replace(`/${id}`, ""), {
    method: "POST",
    headers: { "content-type": "application/json", "x-user": owner },
    body: JSON.stringify({ game: "pyramid", color: "red" }),
  });
  assert.equal(unsupported.status, 400);
  assert.equal((await put(null)).status, 401);
  assert.equal((await put("507f1f77bcf86cd799439012")).status, 403);
  found = null;
  assert.equal((await put()).status, 404);
  found = game;
  assert.equal((await put(owner, { ...valid, cards: [] })).status, 400);
  assert.equal((await put(owner, { ...valid, src: "pile1" })).status, 400);
  assert.equal(saves, 0);
  const response = await put();
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.state.discard.length, 1);
  assert.deepEqual(body.state.discard[0], { ...valid.cards[0], up: true });
  assert.ok(body.state.draw.every((card) => !card.suit && !card.value));
  // A draw may omit its cards: the server takes them from the hidden stock.
  const pushed = [];
  Game.findOneAndUpdate.mock.mockImplementation(async (query, update) => {
    pushed.push(update.$push.history.cards);
    return { state: update.$set.state, moves: 1 };
  });
  const { cards, ...hiddenDraw } = valid;
  assert.equal((await put(owner, hiddenDraw)).status, 200);
  assert.deepEqual(
    pushed[0].map(({ suit, value }) => ({ suit, value })),
    cards,
  );
  assert.equal((await put(owner, { src: "pile1", dst: "stack1" })).status, 400);
  Game.findOneAndUpdate.mock.mockImplementation(async (query, update) =>
    conflict ? null : { state: update.$set.state, moves: 1 },
  );
  conflict = true;
  assert.equal((await put()).status, 409);
  databaseError = true;
  assert.equal((await put()).status, 500);
});

test("game and profile responses never reveal face-down cards", async (t) => {
  const state = initialState();
  const game = new Game({ _id: id, owner, game: "klondike", state });
  t.mock.method(Game, "findById", async () => game);
  const app = express();
  app.use((req, res, next) => {
    req.session = {};
    next();
  });
  routes(app);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const data = await (
    await fetch(`http://127.0.0.1:${server.address().port}/v1/game/${id}`)
  ).json();
  const expected = publicBoard(game.state);
  assert.deepEqual(data.state, expected);
  for (const [name, cards] of Object.entries(expected))
    assert.deepEqual(data[name], cards);
  const hidden = Object.values(data.state)
    .flat()
    .filter((card) => !card.up);
  assert.equal(hidden.length, 24 + 21);
  assert.ok(hidden.every((card) => Object.keys(card).join() === "up"));
  assert.equal(data.cards_remaining, 52);
});
