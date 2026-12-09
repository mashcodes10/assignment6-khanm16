import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import session from "express-session";
import User from "../../src/server/models/user.js";
import routes from "../../src/server/api/v1/github.js";

test("GitHub OAuth validates state, uses PKCE, creates profiles, and signs returning users in without linking native accounts", async (t) => {
  const app = express();
  app.use(
    session({ secret: "test-secret", resave: false, saveUninitialized: false }),
  );
  const users = [];
  let calls = 0,
    denyToken = false;
  t.mock.method(
    User,
    "findOne",
    async (query) =>
      users.find((u) =>
        Object.entries(query).every(([key, value]) => u[key] === value),
      ) || null,
  );
  t.mock.method(User, "create", async (data) => {
    const user = new User(data);
    await user.validate();
    users.push(user);
    return user;
  });
  const env = {
    GITHUB_CLIENT_ID: "client-id",
    GITHUB_CLIENT_SECRET: "client-secret",
    GITHUB_CALLBACK_URL: "https://example.com/v1/auth/github/callback",
  };
  routes(app, {
    env,
    request: async (url, options) => {
      calls++;
      if (url.endsWith("access_token")) {
        assert.equal(
          options.body.get("client_secret"),
          env.GITHUB_CLIENT_SECRET,
        );
        assert.equal(options.body.get("code_verifier").length, 43);
        return Response.json(
          denyToken
            ? { error: "bad_verification_code" }
            : { access_token: "test-token" },
        );
      }
      assert.equal(options.headers.Authorization, "Bearer test-token");
      return Response.json(
        url.endsWith("/emails")
          ? [{ email: "native@example.com", primary: true, verified: true }]
          : {
              id: 123456,
              login: "nativeuser",
              name: "Ada Lovelace",
              location: "London",
            },
      );
    },
  });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = "";
  const get = async (path) => {
    const res = await fetch(base + path, {
      redirect: "manual",
      headers: { cookie },
    });
    if (res.headers.get("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    return res;
  };
  const start = async () => {
    const res = await get("/v1/auth/github");
    const url = new URL(res.headers.get("location"));
    assert.equal(url.origin, "https://github.com");
    assert.equal(url.searchParams.get("scope"), "user:email");
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
    assert.equal(url.searchParams.get("code_challenge").length, 43);
    assert.equal(url.searchParams.get("redirect_uri"), env.GITHUB_CALLBACK_URL);
    return url.searchParams.get("state");
  };
  const finish = (state) =>
    get(`/v1/auth/github/callback?code=valid-code&state=${state}`);
  assert.deepEqual(await (await get("/v1/auth/github/status")).json(), {
    enabled: true,
  });
  assert.equal(
    (await finish("forged")).headers.get("location"),
    "/login?github=expired",
  );
  let state = await start();
  assert.equal(
    (await finish("x".repeat(64))).headers.get("location"),
    "/login?github=expired",
  );
  assert.equal(calls, 0);
  assert.equal(
    (await finish(state)).headers.get("location"),
    "/login?github=expired",
  );
  state = await start();
  assert.equal(
    (
      await get(`/v1/auth/github/callback?error=access_denied&state=${state}`)
    ).headers.get("location"),
    "/login?github=denied",
  );
  users.push({ username: "nativeuser", primary_email: "native@example.com" });
  state = await start();
  const oldCookie = cookie;
  assert.equal(
    (await finish(state)).headers.get("location"),
    "/login?github=success",
  );
  assert.notEqual(cookie, oldCookie);
  assert.equal(users.length, 2);
  assert.equal(users[1].username, "gh123456");
  assert.equal(users[1].githubId, "123456");
  assert.equal(
    users[1].primary_email,
    "123456+nativeuser@users.noreply.github.com",
  );
  assert.equal(users[1].first_name, "Ada");
  assert.equal(users[1].last_name, "Lovelace");
  assert.equal(users[1].city, "London");
  assert.equal(users[1].authenticate("anything"), false);
  assert.equal(users[1].hash, undefined);
  assert.deepEqual(await (await get("/v1/session")).json(), {
    username: "gh123456",
  });
  assert.equal(
    (await finish(state)).headers.get("location"),
    "/login?github=expired",
  );
  state = await start();
  assert.equal(
    (await finish(state)).headers.get("location"),
    "/login?github=success",
  );
  assert.equal(users.length, 2);
  denyToken = true;
  state = await start();
  assert.equal(
    (await finish(state)).headers.get("location"),
    "/login?github=failed",
  );
});

test("native credentials remain required and GitHub identities have a unique sparse index", async () => {
  await assert.rejects(
    new User({
      username: "nativeuser",
      primary_email: "test@example.com",
    }).validate(),
  );
  const native = new User({
    username: "nativeuser",
    primary_email: "test@example.com",
    password: "Secret123!",
  });
  await native.validate();
  assert.equal(native.authenticate("Secret123!"), true);
  assert.equal(native.authenticate("wrong"), false);
  assert.ok(
    User.schema
      .indexes()
      .some(
        ([keys, options]) =>
          keys.githubId === 1 && options.unique && options.sparse,
      ),
  );
});
