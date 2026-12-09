/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import { replayGame } from "./replay.js";
import { validateMove } from "./solitare.js";
import { gameOutcome } from "../shared/endgame.js";

// Monotonic revision prevents stale requests from overwriting an undo/redo branch
// that happens to have the same move count. Older documents begin at revision 0.
export const gameVersion = (game) => ({
  _id: game._id,
  moves: game.moves,
  ...(game.revision
    ? { revision: game.revision }
    : { $or: [{ revision: 0 }, { revision: { $exists: false } }] }),
});

export const historyChange = async (game, moves, direction) => {
  const redo = (game.redo || []).map((entry) =>
    typeof entry.toObject === "function" ? entry.toObject() : entry,
  );
  const history = [...moves];
  const initialState = await replayGame(game, moves, 0);
  let state;
  if (direction === "undo") {
    if (!history.length) throw new Error("No moves to undo");
    state = await replayGame(game, moves, moves.length - 1);
    redo.push(history.pop());
  } else {
    if (!redo.length) throw new Error("No moves to redo");
    const move = redo.pop();
    state = await validateMove(game.state, move, game.drawCount);
    history.push(move);
  }
  const won = gameOutcome(state, game.drawCount) === "won";
  return {
    state,
    initialState,
    history,
    historyMigrated: true,
    redo,
    moves: history.length,
    active: !won,
    won,
    end: won ? new Date() : null,
  };
};

export const historyControls = (game, owner = true) => ({
  canUndo: Boolean(owner && game.moves > 0),
  canRedo: Boolean(owner && game.redo?.length),
});
