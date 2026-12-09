/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import styled from "styled-components";
import { BrowserRouter, Navigate, NavLink, Route, Routes } from "react-router-dom";

import "./base.css";
import { Header } from "./components/header.js";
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

const GridBase = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: "hd" "sb" "main" "ft";
  align-content: start;
  min-height: 100vh;
  > * {
    min-width: 0;
  }
  > :not(header) {
    width: calc(100% - 40px);
    max-width: 1180px;
    justify-self: center;
  }
  @media (max-width: 600px) {
    > :not(header) {
      width: calc(100% - 24px);
    }
  }
`;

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

  return (
    <BrowserRouter>
      <GridBase>
        <Header
          user={state.username}
          email={state.primary_email}
          displayName={[state.first_name, state.last_name]
            .filter(Boolean)
            .join(" ")}
          city={state.city}
        />
        <Routes>
          <Route index element={<Landing />} />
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
            element={<Profile currentUser={state.username} />}
          />
          <Route
            path="/edit"
            element={
              <ReqUser user={state}>
                <EditProfile username={state.username} onSaved={logIn} />
              </ReqUser>
            }
          />
          <Route
            path="/start"
            element={
              <ReqUser user={state}>
                <Start />
              </ReqUser>
            }
          />
          <Route path="/game/:id" element={<Game user={state} />} />
          <Route path="/results/:id" element={<Results user={state} />} />
        </Routes>
      </GridBase>
    </BrowserRouter>
  );
};

const root = createRoot(document.getElementById("mainDiv"));
root.render(<MyApp />);
