/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import crypto from "node:crypto";
import mongoose from "mongoose";

const clean = (value) =>
  String(value || "")
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, 100);
const sessionAction = (session, action) =>
  new Promise((resolve, reject) =>
    session[action]((error) => (error ? reject(error) : resolve())),
  );

// Tokens are used only during sign-in and never persisted in MongoDB or Redis.
export default (app, { env = process.env, request = fetch } = {}) => {
  const User = mongoose.model("User");
  const callback = env.GITHUB_CALLBACK_URL;
  const configured = Boolean(
    env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && callback,
  );
  app.get("/v1/auth/github/status", (req, res) =>
    res.set("Cache-Control", "no-store").json({ enabled: configured }),
  );
  app.get("/v1/session", (req, res) => {
    res.set("Cache-Control", "no-store");
    res.json({ username: req.session.user?.username || null });
  });
  app.get("/v1/auth/github", async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!configured) return res.redirect("/login?github=unavailable");
    try {
      const state = crypto.randomBytes(32).toString("hex");
      const verifier = crypto.randomBytes(32).toString("base64url");
      req.session.github = { state, verifier, started: Date.now() };
      await sessionAction(req.session, "save");
      const url = new URL("https://github.com/login/oauth/authorize");
      url.search = new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID,
        redirect_uri: callback,
        scope: "user:email",
        state,
        code_challenge: crypto
          .createHash("sha256")
          .update(verifier)
          .digest("base64url"),
        code_challenge_method: "S256",
      }).toString();
      res.redirect(url.href);
    } catch {
      res.redirect("/login?github=failed");
    }
  });
  app.get("/v1/auth/github/callback", async (req, res) => {
    res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
    const pending = req.session.github;
    delete req.session.github;
    try {
      await sessionAction(req.session, "save");
      const state = req.query.state;
      if (
        !configured ||
        !pending ||
        typeof state !== "string" ||
        state.length !== pending.state.length ||
        !crypto.timingSafeEqual(
          Buffer.from(state),
          Buffer.from(pending.state),
        ) ||
        Date.now() - pending.started > 600000
      )
        return res.redirect("/login?github=expired");
      if (req.query.error) return res.redirect("/login?github=denied");
      if (
        typeof req.query.code !== "string" ||
        !req.query.code ||
        req.query.code.length > 512
      )
        return res.redirect("/login?github=failed");
      const response = await request(
        "https://github.com/login/oauth/access_token",
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            client_id: env.GITHUB_CLIENT_ID,
            client_secret: env.GITHUB_CLIENT_SECRET,
            code: req.query.code,
            redirect_uri: callback,
            code_verifier: pending.verifier,
          }),
          signal: AbortSignal.timeout(10000),
        },
      );
      const token = await response.json();
      if (!response.ok || !token.access_token || token.error)
        throw new Error("GitHub token exchange failed");
      const headers = {
        Authorization: `Bearer ${token.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "GrahamCard-Solitaire",
      };
      const profileResponse = await request("https://api.github.com/user", {
        headers,
        signal: AbortSignal.timeout(10000),
      });
      const profile = await profileResponse.json();
      if (
        !profileResponse.ok ||
        !Number.isSafeInteger(profile.id) ||
        profile.id <= 0 ||
        typeof profile.login !== "string"
      )
        throw new Error("Invalid GitHub identity");
      const githubId = String(profile.id);
      let user = await User.findOne({ githubId });
      if (!user) {
        const emailResponse = await request(
          "https://api.github.com/user/emails",
          { headers, signal: AbortSignal.timeout(10000) },
        );
        const emails = emailResponse.ok ? await emailResponse.json() : [];
        const verified = Array.isArray(emails)
          ? emails.find((e) => e.primary && e.verified) ||
            emails.find((e) => e.verified)
          : null;
        const fallbackEmail =
          `${githubId}+${profile.login}@users.noreply.github.com`.toLowerCase();
        let email = verified?.email?.toLowerCase() || fallbackEmail;
        // Email alone never links identities or grants access to a native account.
        if (await User.findOne({ primary_email: email })) email = fallbackEmail;
        const parts = clean(profile.name || profile.login).split(/\s+/);
        const preferred = profile.login.toLowerCase();
        let username =
          /^[a-z0-9]{4,16}$/.test(preferred) && preferred !== "password"
            ? preferred
            : `gh${githubId}`;
        if (await User.findOne({ username })) username = `gh${githubId}`;
        try {
          user = await User.create({
            githubId,
            username,
            primary_email: email,
            first_name: parts.shift(),
            last_name: parts.join(" "),
            city: clean(profile.location),
          });
        } catch (error) {
          if (error.code !== 11000) throw error;
          user = await User.findOne({ githubId });
          if (!user) throw error;
        }
      }
      await sessionAction(req.session, "regenerate");
      req.session.user = { _id: user._id, username: user.username };
      await sessionAction(req.session, "save");
      res.redirect("/login?github=success");
    } catch {
      res.redirect("/login?github=failed");
    }
  });
};
