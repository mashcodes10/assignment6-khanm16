/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useState, useEffect, useRef } from "react";
import { NavLink, useParams } from "react-router-dom";
import styled from "styled-components";
import { autocomplete, nextFoundationMove } from "../../shared/autocomplete.js";
import { Pile } from "./pile.js";

const CardRow = styled.div`
  position: relative;
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  justify-content: center;
  align-items: flex-start;
  margin: 0 auto 2em;
  min-width: 620px;
  max-width: 1060px;
`;

const CardRowGap = styled.div`
  flex-grow: 2;
`;

const GameBase = styled.div`
  grid-area: main;
  margin: 28px auto;
  padding: 22px;
  border-radius: 20px;
  background: radial-gradient(ellipse at top, #286b55, #164a3d 75%);
  color: #f5f2e5;
  box-shadow:
    0 16px 48px #163a3526,
    inset 0 0 0 1px #ffffff20;
  overflow-x: auto;
  a {
    color: #f5dfae;
  }
  > p {
    font-size: 0.9rem;
  }
  [aria-label="Game history controls"] {
    display: inline-flex;
    gap: 8px;
    margin-right: 8px;
  }
  button {
    background: #f7f2e6;
    color: #164a3d;
  }
  section[role="alertdialog"] {
    background: #fffaf0;
    color: #263f35;
    padding: 20px;
    border-radius: 12px;
    margin: 16px 0;
  }
  h2 {
    margin-top: 0;
    font-size: 1.3rem;
  }
`;

export const Game = () => {
  const { id } = useParams();
  let [state, setState] = useState({
    pile1: [],
    pile2: [],
    pile3: [],
    pile4: [],
    pile5: [],
    pile6: [],
    pile7: [],
    stack1: [],
    stack2: [],
    stack3: [],
    stack4: [],
    draw: [],
    discard: [],
  });
  const [selection, setSelection] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [drawCount, setDrawCount] = useState(1);
  const pending = useRef(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [notice, setNotice] = useState("");
  const autoController = useRef(null);
  const [gameInfo, setGameInfo] = useState({
    active: true,
    canPlay: false,
    endgame: "playing",
    won: false,
  });
  const [dismissedEnd, setDismissedEnd] = useState(false);
  const applyInfo = (data) => {
    setGameInfo({
      active: data.active,
      canPlay: data.canPlay,
      endgame: data.endgame,
      won: data.won,
      canUndo: data.canUndo,
      canRedo: data.canRedo,
    });
    if (data.endgame !== "blocked") setDismissedEnd(false);
  };
  const blocked =
    gameInfo.active && gameInfo.canPlay && gameInfo.endgame === "blocked";

  useEffect(() => () => autoController.current?.abort(), [id]);

  useEffect(() => {
    let cancelled = false;
    setSelection(null);
    pending.current = false;
    setBusy(false);
    setAutoRunning(false);
    setNotice("");
    setError("");
    setDismissedEnd(false);
    setGameInfo({
      active: true,
      canPlay: false,
      endgame: "playing",
      won: false,
    });
    const load = async () => {
      try {
        const response = await fetch(`/v1/game/${id}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!cancelled) {
          setState(data.state || data);
          applyInfo(data);
          setDrawCount(data.drawCount || 1);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    const cancel = (ev) => {
      if (ev.key === "Escape") setSelection(null);
    };
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, []);

  const submit = async (src, dst, cards) => {
    if (pending.current || !gameInfo.canPlay || !gameInfo.active) return;
    const move = {
      cards: cards.map(({ suit, value }) => ({ suit, value })),
      src,
      dst,
    };
    setNotice("");
    pending.current = true;
    setBusy(true);
    setError("");
    setSelection(null);
    try {
      const response = await fetch(`/v1/game/${id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(move),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Move failed");
      setState(data.state);
      applyInfo(data);
    } catch (err) {
      setError(err.message);
      // Keep the last confirmed board; refresh in case another tab changed it.
      try {
        const response = await fetch(`/v1/game/${id}`);
        if (response.ok) {
          const data = await response.json();
          setState(data.state || data);
          applyInfo(data);
        }
      } catch {
        /* The last confirmed board remains visible while offline. */
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const runAutocomplete = async () => {
    if (
      pending.current ||
      !gameInfo.canPlay ||
      !gameInfo.active ||
      !nextFoundationMove(state)
    )
      return;
    const controller = new AbortController();
    autoController.current = controller;
    pending.current = true;
    setBusy(true);
    setAutoRunning(true);
    setSelection(null);
    setError("");
    setNotice("");
    try {
      const count = await autocomplete(
        state,
        async (move) => {
          const response = await fetch(`/v1/game/${id}`, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(move),
            signal: controller.signal,
          });
          const data = await response.json();
          if (!response.ok)
            throw new Error(data.error || "Unable to save autocomplete move");
          applyInfo(data);
          return data.state;
        },
        (board, count) => {
          setState(board);
          setNotice(
            `Moved ${count} card${count === 1 ? "" : "s"} to foundations.`,
          );
        },
        controller.signal,
      );
      if (!controller.signal.aborted)
        setNotice(
          `Autocomplete finished: ${count} card${count === 1 ? "" : "s"} moved to foundations.`,
        );
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err.message);
        try {
          const response = await fetch(`/v1/game/${id}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (response.ok) {
            const data = await response.json();
            setState(data.state);
            applyInfo(data);
          }
        } catch {
          /* Preserve the last server-confirmed board while offline. */
        }
      }
    } finally {
      if (!controller.signal.aborted) {
        pending.current = false;
        setBusy(false);
        setAutoRunning(false);
      }
    }
  };

  const changeHistory = async (direction) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setSelection(null);
    setNotice("");
    setError("");
    try {
      const response = await fetch(`/v1/game/${id}/${direction}`, {
        method: "POST",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Unable to ${direction}`);
      setState(data.state);
      applyInfo(data);
      setDismissedEnd(false);
      setNotice(direction === "undo" ? "Move undone." : "Move redone.");
    } catch (err) {
      setError(err.message);
      try {
        const response = await fetch(`/v1/game/${id}`, { cache: "no-store" });
        if (response.ok) {
          const data = await response.json();
          setState(data.state);
          applyInfo(data);
        }
      } catch {
        /* Keep the last confirmed board while offline. */
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const endGame = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setSelection(null);
    setError("");
    try {
      const response = await fetch(`/v1/game/${id}/end`, {
        method: "POST",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to end game");
      setGameInfo((info) => ({ ...info, ...data, canPlay: false }));
    } catch (err) {
      setError(err.message);
      try {
        const response = await fetch(`/v1/game/${id}`, { cache: "no-store" });
        if (response.ok) {
          const data = await response.json();
          setState(data.state);
          applyInfo(data);
        }
      } catch {
        /* Keep the last confirmed game while offline. */
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const choose = (name, index) => {
    if (busy || !gameInfo.canPlay || !gameInfo.active) return;
    if (name === "draw") {
      setSelection(null);
      if (state.draw.length)
        submit("draw", "discard", state.draw.slice(-drawCount).reverse());
      else if (state.discard.length)
        submit("discard", "draw", [...state.discard].reverse());
      return;
    }
    const card = state[name][index];
    if (card && !card.up) {
      setSelection(null);
      return;
    }
    if (selection) {
      if (selection.src === name) setSelection(null);
      else submit(selection.src, name, selection.cards);
    } else if (
      card &&
      (name.startsWith("pile") || index === state[name].length - 1)
    ) {
      setSelection({ src: name, index, cards: state[name].slice(index) });
    }
  };

  const pile = (name, spacing = 8) => (
    <Pile
      key={name}
      name={name}
      cards={state[name]}
      spacing={spacing}
      selection={selection}
      disabled={busy || !gameInfo.canPlay || !gameInfo.active}
      onClick={(index) => choose(name, index)}
      onDragStart={(ev, index) => {
        const cards = state[name].slice(index);
        if (
          busy ||
          !gameInfo.canPlay ||
          !gameInfo.active ||
          name === "draw" ||
          !cards[0]?.up ||
          (!name.startsWith("pile") && cards.length !== 1)
        ) {
          ev.preventDefault();
          return;
        }
        setSelection({ src: name, index, cards });
        ev.dataTransfer.setData("text/plain", name);
        ev.dataTransfer.effectAllowed = "move";
      }}
      onDrop={() => {
        if (selection && selection.src !== name && name !== "draw")
          submit(selection.src, name, selection.cards);
      }}
      onDragEnd={() => setSelection(null)}
    />
  );

  return (
    <GameBase onClick={() => setSelection(null)} aria-busy={busy}>
      <p>
        <NavLink to={`/results/${id}`}>View results and move history</NavLink>
      </p>
      <div aria-label="Game history controls">
        <button
          type="button"
          disabled={busy || !gameInfo.canUndo}
          onClick={() => changeHistory("undo")}
        >
          Undo
        </button>{" "}
        <button
          type="button"
          disabled={busy || !gameInfo.canRedo}
          onClick={() => changeHistory("redo")}
        >
          Redo
        </button>
      </div>
      {!gameInfo.active && (
        <p role="status">
          {gameInfo.won
            ? "You won! All 52 cards are in the foundations."
            : "This game has ended."}{" "}
          <NavLink to="/start">Start a new game</NavLink>
        </p>
      )}
      {blocked && !busy && !dismissedEnd && (
        <section
          role="alertdialog"
          aria-labelledby="endgame-title"
          aria-describedby="endgame-description"
        >
          <h2 id="endgame-title">No foundation moves available</h2>
          <p id="endgame-description">
            No tableau top or discard card reachable by drawing and recycling
            can move to a foundation. Rearranging the tableau could still unlock
            cards. Would you like to end this game?
          </p>
          <button type="button" onClick={endGame}>
            End game
          </button>{" "}
          <button type="button" onClick={() => setDismissedEnd(true)}>
            Keep playing
          </button>
        </section>
      )}
      {blocked && dismissedEnd && (
        <button
          type="button"
          disabled={busy}
          onClick={() => setDismissedEnd(false)}
        >
          Review end game
        </button>
      )}
      <button
        type="button"
        onClick={runAutocomplete}
        disabled={
          busy ||
          !gameInfo.canPlay ||
          !gameInfo.active ||
          !nextFoundationMove(state)
        }
      >
        {autoRunning ? "Autocompleting…" : "Autocomplete"}
      </button>
      <p>Autocomplete moves all eligible tableau cards to the foundations.</p>
      {notice && <p role="status">{notice}</p>}
      <p role="status">
        {busy
          ? autoRunning
            ? "Moving cards to foundations…"
            : "Saving move…"
          : gameInfo.active
            ? "Select a card, then a destination. Click the stock to draw or recycle."
            : "View Results to review your game."}
      </p>
      {error && <p role="alert">{error}</p>}
      <p className="mobile-table-hint">
        Swipe horizontally on the table to see all piles.
      </p>
      <CardRow>
        {[1, 2, 3, 4].map((i) => pile(`stack${i}`, 0))}
        <CardRowGap />
        {pile("draw", 0)}
        {pile("discard", 0)}
      </CardRow>
      <CardRow>{[1, 2, 3, 4, 5, 6, 7].map((i) => pile(`pile${i}`))}</CardRow>
    </GameBase>
  );
};
