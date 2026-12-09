import { test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "superagent";
import envConfig from "simple-env-config";
import Game from "../../src/server/models/game.js";
import User from "../../src/server/models/user.js";
import { publicBoard } from "../../src/server/public-board.js";

test("real MongoDB gameplay persists draws, recycling, history, and rejects unauthorized moves", async (t) => {
  const config = await envConfig(
    "./config/config.json",
    process.env.NODE_ENV || "test",
  );
  const url = `${config.url}:${config.port}/v1`;
  await mongoose.connect(config.mongodb);
  const username = `verify${Date.now().toString().slice(-9)}`;
  const password = "Verify1!Test";
  const ids = [];
  t.after(async () => {
    await Game.deleteMany({ _id: { $in: ids } });
    await User.deleteOne({ username });
    await mongoose.disconnect();
  });
  await request
    .post(`${url}/user`)
    .send({ username, password, primary_email: `${username}@example.com` });
  const agent = request.agent();
  await agent.post(`${url}/session`).send({ username, password });
  for (const drawCount of [1, 3]) {
    const created = await agent
      .post(`${url}/game`)
      .send({ game: "klondike", color: "red", draw: `Draw ${drawCount}` });
    const id = created.body.id;
    ids.push(id);
    const endpoint = `${url}/game/${id}`;
    let state = (await agent.get(endpoint)).body.state;
    const original = structuredClone(state);
    const cards = (values) =>
      values.map(({ suit, value }) => ({ suit, value }));
    // Stock cards arrive face-down with no identity; draws omit their cards.
    assert.ok(state.draw.every((card) => !card.up && !card.suit && !card.value));
    let count = 0;
    while (state.draw.length) {
      const move = { src: "draw", dst: "discard" };
      if (!count) {
        const anonymous = await request
          .put(endpoint)
          .send(move)
          .ok(() => true);
        assert.equal(anonymous.status, 401);
        const forged = await agent
          .put(endpoint)
          .send({ ...move, cards: [{ suit: "hearts", value: "bogus" }] })
          .ok(() => true);
        assert.equal(forged.status, 400);
        assert.equal((await Game.findById(id)).moves, 0);
      }
      const result = await agent.put(endpoint).send(move);
      state = result.body.state;
      assert.equal(result.body.moves, ++count);
      const stored = await Game.findById(id);
      assert.deepEqual(publicBoard(stored.state), state);
      assert.equal(stored.history.at(-1).cards.length, Math.min(drawCount, 24 - (count - 1) * drawCount));
      assert.equal(stored.history.length, count);
      assert.equal(stored.history.at(-1).src, "draw");
    }
    assert.equal(state.discard.length, 24);
    const recycled = await agent
      .put(endpoint)
      .send({
        src: "discard",
        dst: "draw",
        cards: cards([...state.discard].reverse()),
      });
    assert.deepEqual(recycled.body.state, original);
    const reloaded = await agent.get(`${endpoint}?moves`);
    assert.equal(reloaded.body.moves.length, count + 1);
    assert.deepEqual(reloaded.body.state, original);
    assert.equal(reloaded.body.moves.at(-1).dst, "draw");
    await agent.delete(`${url}/session`);
    assert.equal(
      (
        await agent
          .put(endpoint)
          .send({ src: "draw", dst: "discard" })
          .ok(() => true)
      ).status,
      401,
    );
    await agent.post(`${url}/session`).send({ username, password });
    const other = new mongoose.Types.ObjectId();
    await Game.updateOne({ _id: id }, { $set: { owner: other } });
    assert.equal(
      (
        await agent
          .put(endpoint)
          .send({ src: "draw", dst: "discard" })
          .ok(() => true)
      ).status,
      403,
    );
  }
});
