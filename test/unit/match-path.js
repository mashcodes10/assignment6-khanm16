import test from "node:test";
import assert from "node:assert/strict";
import { matchPath } from "../../src/client/match-path.js";

test("matchPath returns decoded params for a matching path", () => {
  assert.deepEqual(matchPath("/profile/:username", "/profile/sam%20lee"), {
    username: "sam lee",
  });
  assert.deepEqual(matchPath("/game/:id", "/game/abc/"), { id: "abc" });
  assert.deepEqual(matchPath("/start", "/start"), {});
});

test("matchPath rejects other paths and malformed encodings", () => {
  assert.equal(matchPath("/start", "/edit"), null);
  assert.equal(matchPath("/game/:id", "/game"), null);
  assert.equal(matchPath("/game/:id", "/game/a/b"), null);
  assert.equal(matchPath("/profile/:username", "/profile/%E0%A4%A"), null);
});
