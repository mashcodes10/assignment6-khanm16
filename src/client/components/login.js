/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useState, useEffect } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { GitHubLogin } from "./github-login.js";
import { AuthLayout } from "./auth.js";

export const Login = ({
  logIn,
  title = "Welcome back.",
  intro = "Sign in to pick up your saved games where you left them.",
  after,
}) => {
  const navigate = useNavigate();
  const [username, setUser] = useState("");
  const [password, setPass] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (ev) => {
    ev.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/v1/session", {
        body: JSON.stringify({ username, password }),
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
      });
      const data = await res.json();
      if (res.ok) {
        await logIn(data.username);
        navigate(`/profile/${data.username}`);
      } else {
        setError(
          res.status === 401
            ? "Error: unauthorized. Check your username and password."
            : `Error: ${data.error}`,
        );
      }
    } catch (err) {
      setError(err.message || "Unable to log in. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const outcome = new URLSearchParams(window.location.search).get("github");
    if (outcome === "success") {
      fetch("/v1/session", { cache: "no-store" })
        .then((res) => res.json())
        .then(async (session) => {
          if (!session.username)
            throw new Error("Your session expired. Please sign in again.");
          await logIn(session.username);
          navigate(`/profile/${session.username}`, { replace: true });
        })
        .catch((err) => setError(err.message));
    } else if (outcome) {
      const messages = {
        denied: "GitHub sign-in was canceled. You can try again.",
        expired: "GitHub sign-in expired. Please try again.",
        unavailable: "GitHub sign-in is currently unavailable.",
        failed: "Unable to sign in with GitHub. Please try again.",
      };
      setError(messages[outcome] || messages.failed);
    }
  }, []);

  return (
    <AuthLayout title={title} intro={intro} after={after}>
      <form className="stack" onSubmit={onSubmit}>
        <h2>Sign in</h2>
        <GitHubLogin />
        {error && <p role="alert">{error}</p>}
        <div className="field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            name="username"
            autoComplete="username"
            value={username}
            onChange={(ev) => setUser(ev.target.value.toLowerCase())}
          />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(ev) => setPass(ev.target.value)}
          />
        </div>
        <button
          id="submitBtn"
          type="submit"
          className="btn secondary block"
          disabled={busy}
        >
          {busy ? "Logging in…" : "Log in"}
        </button>
        <p className="muted small">
          New here? <NavLink to="/register">Create an account</NavLink>
        </p>
      </form>
    </AuthLayout>
  );
};
