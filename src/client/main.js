/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import { useCallback, useState } from "preact/hooks";
import { render } from "preact";
import { BrowserRouter, Navigate, Route, Routes } from "./router.js";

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

const toProfile = (username) => (
  <Navigate to={`/profile/${username}`} replace={true} />
);

// Pages that need a signed-in user send everyone else to the login page.
const ReqUser = ({ user, children }) =>
  user.username ? children : <Navigate to="/login" replace={true} />;

const MyApp = () => {
  // The signed-in user's profile is kept in localStorage across reloads.
  const data = localStorage.getItem("user");
  const [state, setState] = useState(data ? JSON.parse(data) : defaultUser);

  // Load the user's profile after they sign in or edit it.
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

  const logOut = useCallback(() => {
    localStorage.removeItem("user");
    setState(defaultUser);
  }, []);

  const shell = (element) => <Shell user={state}>{element}</Shell>;

  return (
    <BrowserRouter>
      <Routes>
        <Route
          index
          element={state.username ? toProfile(state.username) : <Landing />}
        />
        <Route path="/login" element={<Login logIn={logIn} />} />
        <Route path="/logout" element={<Logout logOut={logOut} />} />
        <Route
          path="/register"
          element={state.username ? toProfile(state.username) : <Register />}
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
        <Route path="/game/:id" element={shell(<Game />)} />
        <Route path="/results/:id" element={shell(<Results user={state} />)} />
      </Routes>
    </BrowserRouter>
  );
};

render(<MyApp />, document.getElementById("mainDiv"));
