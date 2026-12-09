/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useState, useEffect } from "react";
import { NavLink, useParams } from "react-router-dom";
import { GameList } from "./game-list.js";
import { NewGame } from "./start.js";
import { displayName, initials } from "./shell.js";

export const Profile = ({ currentUser }) => {
  const { username } = useParams();
  const [state, setState] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setError("");
    const load = async () => {
      try {
        const response = await fetch(
          `/v1/user/${encodeURIComponent(username)}`,
          { cache: "no-store" },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "Unable to load profile");
        if (!cancelled) setState(data);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (error) return <p role="alert">{error}</p>;
  if (!state) return <p role="status">Loading profile…</p>;

  const isUser = state.username === currentUser;
  const games = state.games || [];
  const won = games.filter((game) => game.won).length;
  const finished = games.filter((game) => !game.active).length;
  const meta = [`@${state.username}`, state.city, isUser && state.primary_email]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <section className="profile-head" aria-label="Profile">
        <span className="avatar lg" aria-hidden="true">
          {initials(state)}
        </span>
        <div className="who">
          <h1>{displayName(state)}</h1>
          <span className="muted">
            {meta}
            {isUser && (
              <>
                {" · "}
                <NavLink to="/edit">Edit profile</NavLink>
              </>
            )}
          </span>
        </div>
        <div className="stats">
          <div>
            <b>{games.length}</b>
            <span>Games</span>
          </div>
          <div>
            <b>{won}</b>
            <span>Won</span>
          </div>
          <div>
            <b>{finished ? `${Math.round((won / finished) * 100)}%` : "—"}</b>
            <span>Win rate</span>
          </div>
        </div>
      </section>
      {isUser && <NewGame compact />}
      <section className="stack" aria-labelledby="games-title">
        <h2 id="games-title">
          {isUser ? "Your games" : "Games"} ({games.length})
        </h2>
        <GameList games={games} />
      </section>
    </>
  );
};
