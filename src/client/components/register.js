/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import { GitHubLogin } from "./github-login.js";
import { AuthLayout } from "./auth.js";
import { validPassword, validUsername } from "../../shared/index.js";

const Field = ({
  id,
  label,
  value,
  onChange,
  type = "text",
  hint,
  ...rest
}) => (
  <div className="field">
    <label htmlFor={id}>{label}</label>
    <input
      id={id}
      name={id}
      type={type}
      value={value}
      onChange={onChange}
      aria-describedby={hint ? `${id}-hint` : undefined}
      {...rest}
    />
    {hint && (
      <span id={`${id}-hint`} className="muted small">
        {hint}
      </span>
    )}
  </div>
);

export const Register = () => {
  const [state, setState] = useState({
    username: "",
    first_name: "",
    last_name: "",
    city: "",
    primary_email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  const onChange = (ev) => {
    const { name, value } = ev.target;
    setError("");
    setState({ ...state, [name]: value });
    const invalid =
      name === "username"
        ? validUsername(value)
        : name === "password"
          ? validPassword(value)
          : null;
    if (invalid) setError(`Error: ${invalid.error}`);
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    if (error !== "") return;
    setBusy(true);
    try {
      const res = await fetch("/v1/user", {
        method: "POST",
        body: JSON.stringify(state),
        credentials: "include",
        headers: { "content-type": "application/json" },
      });
      if (res.ok) {
        setDone(`${state.username} registered. You can now log in.`);
      } else {
        const err = await res.json();
        setError(`Error: ${err.error}`);
      }
    } catch {
      setError("Unable to register. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Pull up a chair."
      intro="One account keeps every game, so you can stop mid-hand and pick it up anywhere."
    >
      {done ? (
        <div className="stack" id="notification">
          <h2>Account created</h2>
          <p role="status">{done}</p>
          <NavLink to="/login" className="btn block">
            Go to log in
          </NavLink>
        </div>
      ) : (
        <form className="stack" onSubmit={onSubmit}>
          <h2>Create your account</h2>
          <GitHubLogin />
          {error && <p role="alert">{error}</p>}
          <div className="row2">
            <Field
              id="username"
              label="Username"
              value={state.username}
              onChange={onChange}
              autoComplete="username"
              autoFocus
            />
            <Field
              id="primary_email"
              label="Email"
              type="email"
              value={state.primary_email}
              onChange={onChange}
              autoComplete="email"
            />
          </div>
          <Field
            id="password"
            label="Password"
            type="password"
            value={state.password}
            onChange={onChange}
            autoComplete="new-password"
            hint="At least 8 characters with a number, upper and lower case, and one of @ ! # $ % ^"
          />
          <div className="row2">
            <Field
              id="first_name"
              label="First name"
              value={state.first_name}
              onChange={onChange}
              autoComplete="given-name"
            />
            <Field
              id="last_name"
              label="Last name"
              value={state.last_name}
              onChange={onChange}
              autoComplete="family-name"
            />
          </div>
          <Field
            id="city"
            label="City"
            value={state.city}
            onChange={onChange}
            autoComplete="address-level2"
          />
          <button
            id="submitBtn"
            type="submit"
            className="btn secondary block"
            disabled={busy}
          >
            {busy ? "Creating account…" : "Create account"}
          </button>
          <p className="muted small">
            Already have an account? <NavLink to="/login">Log in</NavLink>
          </p>
        </form>
      )}
    </AuthLayout>
  );
};
