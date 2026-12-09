/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useState, useEffect, useRef } from "react";
import { NavLink, useParams } from "../router.js";
import { autocomplete, nextFoundationMove } from "../../shared/autocomplete.js";
import { placementError } from "../../shared/rules.js";
import { Pile } from "./pile.js";

const emptyBoard = () => ({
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

const initialInfo = {
  active: true,
  canPlay: false,
  endgame: "playing",
  won: false,
  canUndo: false,
  canRedo: false,
  moves: 0,
  start: null,
  end: null,
};

const time = (value) => {
  if (value === null || value === undefined) return null;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
};

export const clock = (ms) => {
  if (ms === null || !Number.isFinite(ms)) return "—";
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};

export const Game = () => {
  const { id } = useParams();
  const [state, setState] = useState(emptyBoard);
  const [selection, setSelection] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [drawCount, setDrawCount] = useState(1);
  const pending = useRef(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [notice, setNotice] = useState("");
  const autoController = useRef(null);
  const [gameInfo, setGameInfo] = useState(initialInfo);
  const [dismissedEnd, setDismissedEnd] = useState(false);
  const [now, setNow] = useState(Date.now());
  const keepPlaying = useRef(null);

  const applyInfo = (data) => {
    setGameInfo((info) => ({
      ...info,
      active: data.active,
      canPlay: data.canPlay,
      endgame: data.endgame,
      won: data.won,
      canUndo: data.canUndo,
      canRedo: data.canRedo,
      moves: typeof data.moves === "number" ? data.moves : info.moves,
      start: data.start !== undefined ? time(data.start) : info.start,
      end: time(data.end),
    }));
    if (data.endgame !== "blocked") setDismissedEnd(false);
  };
  const blocked =
    gameInfo.active && gameInfo.canPlay && gameInfo.endgame === "blocked";
  const showBlocked = blocked && !busy && !dismissedEnd;

  useEffect(() => () => autoController.current?.abort(), [id]);

  useEffect(() => {
    if (!gameInfo.active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [gameInfo.active]);

  useEffect(() => {
    if (showBlocked) keepPlaying.current?.focus();
  }, [showBlocked]);

  const reload = async (signal) => {
    try {
      const response = await fetch(`/v1/game/${id}`, {
        cache: "no-store",
        signal,
      });
      if (response.ok) {
        const data = await response.json();
        setState(data.state);
        applyInfo(data);
      }
    } catch {
      /* Keep the last server-confirmed board while offline. */
    }
  };

  useEffect(() => {
    let cancelled = false;
    setSelection(null);
    pending.current = false;
    setBusy(false);
    setAutoRunning(false);
    setNotice("");
    setError("");
    setDismissedEnd(false);
    setGameInfo(initialInfo);
    const load = async () => {
      try {
        const response = await fetch(`/v1/game/${id}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load game");
        if (!cancelled) {
          setState(data.state);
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
    // Explain an illegal card move here instead of sending a doomed request;
    // the server still validates every move.
    const recycle = src === "discard" && dst === "draw";
    if (cards && !recycle) {
      const illegal = placementError(cards, src, dst, state[dst].at(-1));
      if (illegal) {
        setSelection(null);
        setNotice("");
        setError(illegal);
        return;
      }
    }
    // Draws send no cards: the stock is face-down, so the server supplies them.
    const move = {
      ...(cards
        ? { cards: cards.map(({ suit, value }) => ({ suit, value })) }
        : {}),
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
      await reload();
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
        await reload(controller.signal);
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
      await reload();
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
      setGameInfo((info) => ({
        ...info,
        active: data.active,
        won: data.won,
        end: time(data.end),
        canPlay: false,
      }));
    } catch (err) {
      setError(err.message);
      await reload();
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const playable = !busy && gameInfo.canPlay && gameInfo.active;

  const choose = (name, index) => {
    if (!playable) return;
    if (name === "draw") {
      setSelection(null);
      if (state.draw.length) submit("draw", "discard", null);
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

  const pile = (name, fan = false, emptyMark = "") => (
    <Pile
      key={name}
      name={name}
      cards={state[name]}
      fan={fan}
      emptyMark={emptyMark}
      selection={selection}
      disabled={!playable}
      onClick={(index) => choose(name, index)}
      onDragStart={(ev, index) => {
        const cards = state[name].slice(index);
        if (
          !playable ||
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

  const elapsed =
    gameInfo.start === null
      ? null
      : (gameInfo.active ? now : (gameInfo.end ?? now)) - gameInfo.start;
  const selected = selection
    ? selection.cards.map((card) => `${card.value} of ${card.suit}`).join(", ")
    : "";
  const status = busy
    ? autoRunning
      ? "Moving cards to foundations…"
      : "Saving move…"
    : !gameInfo.active
      ? "View Results to review this game."
      : !gameInfo.canPlay
        ? "You are viewing someone else's game."
        : selection
          ? `Selected ${selected}. Choose a destination, or press Escape to cancel.`
          : "Select a card, then a destination. Click the stock to draw or recycle.";

  return (
    <>
      <div className="toolbar" aria-busy={busy}>
        <div className="title">
          <b>Klondike</b>
          <span className="muted small">
            Draw {drawCount} · {gameInfo.moves} move
            {gameInfo.moves === 1 ? "" : "s"} ·{" "}
            <span aria-label="Elapsed time">{clock(elapsed)}</span>
          </span>
        </div>
        <div className="actions" aria-label="Game history controls">
          <button
            type="button"
            className="btn secondary sm"
            disabled={busy || !gameInfo.canUndo}
            onClick={() => changeHistory("undo")}
          >
            Undo
          </button>
          <button
            type="button"
            className="btn secondary sm"
            disabled={busy || !gameInfo.canRedo}
            onClick={() => changeHistory("redo")}
          >
            Redo
          </button>
          <button
            type="button"
            className="btn sm"
            onClick={runAutocomplete}
            disabled={!playable || !nextFoundationMove(state)}
            title="Move every eligible tableau card to the foundations"
          >
            {autoRunning ? "Autocompleting…" : "Autocomplete"}
          </button>
        </div>
        <NavLink to={`/results/${id}`}>View results and move history</NavLink>
      </div>
      {!gameInfo.active && (
        <section className="panel new-game" aria-label="Game over">
          <div className="text">
            <h2>{gameInfo.won ? "You won." : "This game has ended."}</h2>
            <span className="muted">
              {gameInfo.won
                ? `All 52 cards are in the foundations, in ${gameInfo.moves} moves and ${clock(elapsed)}.`
                : "Undo reopens it if you want to keep going."}
            </span>
          </div>
          <NavLink to="/start" className="btn">
            Start a new game
          </NavLink>
          <NavLink to={`/results/${id}`} className="btn secondary">
            View results
          </NavLink>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="felt" onClick={() => setSelection(null)}>
        <div className="board">
          <div className="board-row">
            {[1, 2, 3, 4].map((i) => pile(`stack${i}`, false, "A"))}
            <div className="spacer" />
            {pile("draw", false, state.discard.length ? "↻" : "")}
            {pile("discard")}
          </div>
          <div className="board-row">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => pile(`pile${i}`, true, "K"))}
          </div>
        </div>
        {showBlocked && (
          <div className="felt-overlay" onClick={(ev) => ev.stopPropagation()}>
            <section
              className="dialog"
              role="alertdialog"
              aria-labelledby="endgame-title"
              aria-describedby="endgame-description"
            >
              <h2 id="endgame-title">No foundation moves available</h2>
              <p id="endgame-description" className="muted">
                No tableau top or discard card reachable by drawing and
                recycling can move to a foundation. Rearranging the tableau
                could still unlock cards. Would you like to end this game?
              </p>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  ref={keepPlaying}
                  onClick={() => setDismissedEnd(true)}
                >
                  Keep playing
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={endGame}
                >
                  End game
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
      <div className="actions">
        <p role="status" className="muted small" style={{ flex: 1 }}>
          {status}
        </p>
        {blocked && dismissedEnd && (
          <button
            type="button"
            className="btn secondary sm"
            disabled={busy}
            onClick={() => setDismissedEnd(false)}
          >
            Review end game
          </button>
        )}
      </div>
      {notice && (
        <p role="status" className="small">
          {notice}
        </p>
      )}
    </>
  );
};
