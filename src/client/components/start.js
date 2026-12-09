/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useState } from "react";
import { useNavigate } from "../router.js";

// Draw-mode picker plus Start; used on the profile page and on /start.
export const NewGame = ({ compact = false }) => {
  const navigate = useNavigate();
  const [draw, setDraw] = useState("Draw 1");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (ev) => {
    ev.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/v1/game", {
        body: JSON.stringify({ game: "klondike", color: "red", draw }),
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to start game");
      navigate(`/game/${data.id}`);
    } catch (err) {
      setError(`Error: ${err.message}`);
      setBusy(false);
    }
  };

  return (
    <form className="panel new-game" aria-label="New game" onSubmit={onSubmit}>
      <div className="text">
        <h2>New game</h2>
        <span className="muted small">
          Klondike · {compact ? "pick a draw mode" : "deal a fresh table"}
        </span>
      </div>
      <div className="segmented" role="group" aria-label="Draw mode">
        {["Draw 1", "Draw 3"].map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={draw === option}
            onClick={() => setDraw(option)}
          >
            {option}
          </button>
        ))}
      </div>
      <button id="startBtn" type="submit" className="btn" disabled={busy}>
        {busy ? "Dealing…" : "Start game"}
      </button>
      {error && (
        <p role="alert" style={{ width: "100%" }}>
          {error}
        </p>
      )}
    </form>
  );
};

export const Start = () => (
  <>
    <div className="page-head">
      <div>
        <h1>New game</h1>
        <span className="muted">
          Draw 1 turns one card at a time; Draw 3 turns three.
        </span>
      </div>
    </div>
    <NewGame />
  </>
);

export default Start;
