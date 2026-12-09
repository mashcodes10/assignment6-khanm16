import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import User from "../../src/server/models/user.js";
import routes from "../../src/server/api/v1/user.js";

test("profile updates protect identity, validate public text, and handle missing users and DB errors", async (t) => {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.session = req.headers["x-user"] ? { user: { username: "owner" } } : {};
    next();
  });
  routes(app);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/v1/user`;
  const updates = [];
  let missing = false,
    failed = false;
  t.mock.method(User, "findOneAndUpdate", async (query, update, options) => {
    assert.deepEqual(query, { username: "owner" });
    assert.equal(options.runValidators, true);
    assert.equal(options.returnDocument, "after");
    updates.push(update.$set);
    if (failed) throw new Error("simulated database failure");
    return missing ? null : { username: "owner", ...update.$set };
  });
  const put = (body, authorized = true) =>
    fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(authorized ? { "x-user": "owner" } : {}),
      },
      body: JSON.stringify(body),
    });
  assert.equal((await put({ first_name: "Other" }, false)).status, 401);
  assert.equal(
    (await put({ first_name: "<script>alert(1)</script>" })).status,
    400,
  );
  assert.equal((await put({ city: "x".repeat(101) })).status, 400);
  assert.equal(updates.length, 0);
  assert.equal(
    (
      await put({
        first_name: "  Ada  ",
        last_name: "Lovelace",
        city: "London",
        username: "victim",
        primary_email: "other@example.com",
        admin: true,
      })
    ).status,
    204,
  );
  assert.deepEqual(updates[0], {
    first_name: "Ada",
    last_name: "Lovelace",
    city: "London",
  });
  assert.equal(
    (await put({ first_name: "", last_name: "", city: "" })).status,
    204,
  );
  missing = true;
  assert.equal((await put({ city: "Paris" })).status, 404);
  failed = true;
  const error = await put({ city: "Paris" });
  assert.equal(error.status, 500);
  assert.match((await error.json()).error, /Unable to save profile/);
});
