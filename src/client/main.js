/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import "./base.css";
import { Shell } from "./components/shell.js";
import { Landing } from "./components/landing.js";
import { Login } from "./components/login.js";
import { Logout } from "./components/logout.js";
import { Register } from "./components/register.js";
import { Profile } from "./components/profile.js";
import { EditProfile } from "./components/edit-profile.js";
import { Start } from "./components/start.js";
import { Results } from "./components/results.js";
import { Game } from "./components/game.js";

const defaultUser = {
  username: "",
  first_name: "",
  last_name: "",
  primary_email: "",
  city: "",
  games: [],
};

/***
 *
 * @param user
 * @param children
 * @returns {JSX.Element|*}
 * @constructor
 */
const ReqUser = ({ user, children }) =>
  !user || user.username === "" ? (
    <Navigate to={"/login"} replace={true} />
  ) : (
    children
  );

/***
 * Is the user logged in or not
 * @param loggedIn
 * @param username
 * @returns {JSX.Element}
 * @constructor
 */
const CheckRegister = ({ loggedIn, username }) =>
  loggedIn ? (
    <Navigate to={`/profile/${username}`} replace={true} />
  ) : (
    <Register />
  );

/***
 * Main application entry point
 * @returns {JSX.Element}
 * @constructor
 */
const MyApp = () => {
  // If the user has logged in, grab info from sessionStorage
  const data = localStorage.getItem("user");
  let [state, setState] = useState(data ? JSON.parse(data) : defaultUser);

  // Helper to check if the user is logged in or not
  const loggedIn = () => {
    return state.username && state.primary_email;
  };

  // Helper to manage what happens when the user logs in
  const logIn = useCallback(async (username) => {
    const response = await fetch(`/v1/user/${encodeURIComponent(username)}`, {
      cache: "no-store",
    });
    const user = await response.json();
    if (!response.ok) throw new Error(user.error || "Unable to load profile");
    localStorage.setItem("user", JSON.stringify(user));
    setState(user);
    return user;
  }, []);

  // Helper for when a user logs out
  const logOut = useCallback(() => {
    // Wipe localStorage
    localStorage.removeItem("user");
    // Reset user state
    setState(defaultUser);
  }, []);

  const shell = (element) => <Shell user={state}>{element}</Shell>;

  return (
    <BrowserRouter>
      <Routes>
        <Route
          index
          element={
            state.username ? (
              <Navigate to={`/profile/${state.username}`} replace={true} />
            ) : (
              <Landing logIn={logIn} />
            )
          }
        />
        <Route path="/login" element={<Login logIn={logIn} />} />
        <Route path="/logout" element={<Logout logOut={logOut} />} />
        <Route
          path="/register"
          element={
            <CheckRegister loggedIn={loggedIn()} username={state.username} />
          }
        />
        <Route
          path="/profile/:username"
          element={shell(<Profile currentUser={state.username} />)}
        />
        <Route
          path="/edit"
          element={
            <ReqUser user={state}>
              {shell(<EditProfile username={state.username} onSaved={logIn} />)}
            </ReqUser>
          }
        />
        <Route
          path="/start"
          element={<ReqUser user={state}>{shell(<Start />)}</ReqUser>}
        />
        <Route path="/game/:id" element={shell(<Game user={state} />)} />
        <Route path="/results/:id" element={shell(<Results user={state} />)} />
      </Routes>
    </BrowserRouter>
  );
};

const root = createRoot(document.getElementById("mainDiv"));
root.render(<MyApp />);
