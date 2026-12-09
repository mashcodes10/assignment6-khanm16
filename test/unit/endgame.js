import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import Game from "../../src/server/models/game.js";
import "../../src/server/models/user.js";
import routes from "../../src/server/api/v1/game.js";
import { gameOutcome } from "../../src/shared/endgame.js";
const card = (value, suit = "hearts", up = true) => ({ value, suit, up });
const board = () =>
  Object.fromEntries(
    [
      ...Array.from({ length: 7 }, (_, i) => `pile${i + 1}`),
      ...Array.from({ length: 4 }, (_, i) => `stack${i + 1}`),
      "draw",
      "discard",
    ].map((n) => [n, []]),
  );
const ranks = ["ace", 2, 3, 4, 5, 6, 7, 8, 9, 10, "jack", "queen", "king"];
const winning = () => {
  const state = board();
  ["hearts", "clubs", "diamonds", "spades"].forEach(
    (s, i) => (state[`stack${i + 1}`] = ranks.map((v) => card(v, s))),
  );
  return state;
};

test("endgame considers exposed tableau, current waste, future draws, and recycling without mutating state", () => {
  const state = board();
  state.pile1 = [card(7)];
  assert.equal(gameOutcome(state), "blocked");
  state.pile1 = [card("ace")];
  assert.equal(gameOutcome(state), "playing");
  state.pile1 = [card("ace", "hearts", false), card(7)];
  state.discard = [card(4), card("ace", "clubs")];
  assert.equal(gameOutcome(state), "playing");
  state.discard = [card("ace", "clubs"), card(4)];
  assert.equal(gameOutcome(state, 1), "playing"); // Buried waste ace becomes reachable after recycle.
  state.discard = [];
  state.draw = [card("ace", "clubs", false), card(4), card(6), card(8)];
  const copy = structuredClone(state);
  assert.equal(gameOutcome(state, 1), "playing");
  assert.equal(gameOutcome(state, 3), "playing"); // Partial final draw exposes the ace.
  assert.deepEqual(state, copy);
  state.draw = [card(4), card("ace", "clubs", false), card(6)];
  assert.equal(gameOutcome(state, 3), "blocked"); // Middle of an unchanged Draw 3 batch is unusable.
  assert.equal(gameOutcome(state, 1), "playing");
  state.draw = [];
  state.discard = [card(4), card(6), card("ace", "clubs"), card(8)];
  assert.equal(gameOutcome(state, 3), "playing"); // Waste rebuilt by recycling; top of first batch is ace.
});

test("endgame wins only with all four complete foundations", () => {
  const state = winning();
  assert.equal(gameOutcome(state), "won");
  state.stack4.pop();
  state.pile1 = [card("king", "spades")];
  assert.equal(gameOutcome(state), "playing");
  state.pile1 = [];
  assert.equal(gameOutcome(state), "blocked");
});

test("end endpoint enforces ownership, rechecks moves, saves completion atomically, and handles retries and failures", async (t) => {
  const owner = "507f1f77bcf86cd799439011",
    id = "507f191e810c19729de860ea";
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
  let game = new Game({ _id: id, owner, game: "klondike", state: board() }),
    writes = 0,
    conflict = false,
    failed = false;
  t.mock.method(Game, "findById", async () => {
    if (failed) throw new Error("db down");
    return game;
  });
  t.mock.method(Game, "findOneAndUpdate", async (query, update, options) => {
    writes++;
    assert.equal(query.active, true);
    assert.equal(query.moves, game.moves);
    assert.equal(options.runValidators, true);
    assert.equal(update.$set.active, false);
    assert.ok(update.$set.end instanceof Date);
    assert.equal(update.$push, undefined);
    assert.equal(update.$inc.moves, undefined);
    assert.equal(update.$inc.revision, 1);
    if (conflict) return null;
    Object.assign(game, update.$set);
    return game;
  });
  const post = (user = owner, path = id) =>
    fetch(`http://127.0.0.1:${server.address().port}/v1/game/${path}/end`, {
      method: "POST",
      headers: user ? { "x-user": user } : {},
    });
  assert.equal((await post(null)).status, 401);
  assert.equal((await post("other")).status, 403);
  assert.equal((await post(owner, "bad-id")).status, 404);
  game.state.pile1 = [card("ace")];
  assert.equal((await post()).status, 409);
  assert.equal(writes, 0);
  game.state.pile1 = [];
  const response = await post();
  assert.equal(response.status, 200);
  assert.equal((await response.json()).won, false);
  assert.equal(game.moves, 0);
  assert.equal((await post()).status, 200);
  assert.equal(writes, 1);
  game.active = true;
  game.state = winning();
  assert.equal((await (await post()).json()).won, true);
  game.active = true;
  conflict = true;
  assert.equal((await post()).status, 409);
  failed = true;
  assert.equal((await post()).status, 500);
  failed = false;
  game = null;
  assert.equal((await post()).status, 404);
});

test("final winning move saves board, history, win flag and end time together and rejects further moves", async (t) => {
  const owner = "507f1f77bcf86cd799439011",
    id = "507f191e810c19729de860ea";
  const state = winning();
  state.stack4.pop();
  state.pile1 = [card("king", "spades")];
  const game = new Game({ _id: id, owner, game: "klondike", state });
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.session = { user: { _id: owner } };
    next();
  });
  routes(app);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  t.after(() => new Promise((r) => server.close(r)));
  t.mock.method(Game, "findById", async () => game);
  t.mock.method(Game, "findOneAndUpdate", async (query, update) => {
    assert.equal(query.active, true);
    assert.equal(update.$set.active, false);
    assert.equal(update.$set.won, true);
    assert.ok(update.$set.end instanceof Date);
    assert.equal(update.$set.state.stack4.length, 13);
    assert.equal(update.$inc.moves, 1);
    assert.equal(update.$push.history.src, "pile1");
    Object.assign(game, update.$set);
    game.moves++;
    return game;
  });
  const move = {
    src: "pile1",
    dst: "stack4",
    cards: [{ suit: "spades", value: "king" }],
  };
  const put = () =>
    fetch(`http://127.0.0.1:${server.address().port}/v1/game/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(move),
    });
  const response = await put();
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.active, false);
  assert.equal(data.won, true);
  assert.equal(data.endgame, "won");
  assert.equal(data.canPlay, false);
  assert.equal((await put()).status, 400);
});
