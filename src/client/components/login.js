/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useState, useEffect } from "react";
import { GitHubLogin } from "./github-login.js";
import { useNavigate } from "react-router-dom";
import {
  ErrorMessage,
  FormBase,
  FormLabel,
  FormInput,
  FormButton,
} from "./shared.js";

export const Login = (props) => {
  let navigate = useNavigate();
  let [username, setUser] = useState("");
  let [password, setPass] = useState("");
  let [error, setError] = useState("");

  const onSubmit = async (ev) => {
    ev.preventDefault();
    try {
      let res = await fetch("/v1/session", {
        body: JSON.stringify({
          username,
          password,
        }),
        method: "POST",
        credentials: "include",
        headers: {
          "content-type": "application/json",
        },
      });
      const data = await res.json();
      if (res.ok) {
        await props.logIn(data.username);
        navigate(`/profile/${data.username}`);
      } else {
        setError(`Error: ${data.error}`);
      }
    } catch (err) {
      setError(err.message || "Unable to log in. Please try again.");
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
          await props.logIn(session.username);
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
    document.getElementById("username").focus();
  }, []);

  return (
    <div style={{ gridArea: "main" }}>
      <GitHubLogin />
      <ErrorMessage msg={error} />
      <FormBase onSubmit={onSubmit}>
        <FormLabel htmlFor="username">Username:</FormLabel>
        <FormInput
          id="username"
          name="username"
          type="text"
          placeholder="Username"
          value={username}
          onChange={(ev) => setUser(ev.target.value.toLowerCase())}
        />

        <FormLabel htmlFor="password">Password:</FormLabel>
        <FormInput
          id="password"
          name="password"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(ev) => setPass(ev.target.value)}
        />
        <div />
        <FormButton id="submitBtn" type="submit">
          Login
        </FormButton>
      </FormBase>
    </div>
  );
};
