/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React, { useState, useEffect, useRef } from "react";
import { NavLink, useParams } from "react-router";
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
  margin-bottom: 2em;
`;

const CardRowGap = styled.div`
  flex-grow: 2;
`;

const GameBase = styled.div`
  grid-row: 2;
  grid-column: sb / main;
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

  useEffect(() => () => autoController.current?.abort(), [id]);

  useEffect(() => {
    let cancelled = false;
    setSelection(null);
    pending.current = false;
    setBusy(false);
    setAutoRunning(false);
    setNotice("");
    setError("");
    const load = async () => {
      try {
        const response = await fetch(`/v1/game/${id}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!cancelled) {
          setState(data.state || data);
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
    if (pending.current) return;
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
    } catch (err) {
      setError(err.message);
      // Keep the last confirmed board; refresh in case another tab changed it.
      try {
        const response = await fetch(`/v1/game/${id}`);
        if (response.ok) {
          const data = await response.json();
          setState(data.state || data);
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
    if (pending.current || !nextFoundationMove(state)) return;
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
          if (response.ok) setState((await response.json()).state);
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

  const choose = (name, index) => {
    if (busy) return;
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
      disabled={busy}
      onClick={(index) => choose(name, index)}
      onDragStart={(ev, index) => {
        const cards = state[name].slice(index);
        if (
          busy ||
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
      <button
        type="button"
        onClick={runAutocomplete}
        disabled={busy || !nextFoundationMove(state)}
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
          : "Select a card, then a destination. Click the stock to draw or recycle."}
      </p>
      {error && <p role="alert">{error}</p>}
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
