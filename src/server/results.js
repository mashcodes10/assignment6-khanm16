// Merge legacy Move documents with the game's embedded history without showing
// a migrated move twice. Equal timestamps retain their original order.
export const prepareMoveHistory = (game, legacyMoves = []) => {
  const moves = [];
  const seen = new Map();
  for (const entry of [
    ...(game.historyMigrated ? [] : legacyMoves),
    ...(game.history || []),
  ]) {
    const move =
      typeof entry.toObject === "function" ? entry.toObject() : { ...entry };
    const id = move._id ? String(move._id) : null;
    if (id && seen.has(id)) moves[seen.get(id)] = move;
    else {
      if (id) seen.set(id, moves.length);
      moves.push(move);
    }
  }
  const timestamp = (date) => {
    if (date === null || date === undefined) return null;
    const value = new Date(date).getTime();
    return Number.isFinite(value) ? value : null;
  };
  moves.sort(
    (a, b) => (timestamp(a.date) ?? Infinity) - (timestamp(b.date) ?? Infinity),
  );
  const start = timestamp(game.start);
  let previous = start;
  return moves.map((move, index) => {
    const date = timestamp(move.date);
    const result = {
      ...move,
      number: index + 1,
      elapsed_ms:
        date !== null && start !== null ? Math.max(0, date - start) : null,
      duration_ms:
        date !== null && previous !== null
          ? Math.max(0, date - previous)
          : null,
    };
    if (date !== null) previous = date;
    return result;
  });
};
