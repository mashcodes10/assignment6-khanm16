import React, { useEffect, useState } from "react";
import { NavLink, useParams } from "react-router-dom";
import { MoveReplay } from "./move-replay.js";
import { pileLabel } from "./pile.js";

const duration = (milliseconds) => {
  if (milliseconds === null || !Number.isFinite(milliseconds)) return "—";
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours ? `${hours}h ` : ""}${hours || minutes ? `${minutes}m ` : ""}${seconds % 60}s`;
};
const timestamp = (date) => {
  const time = new Date(date).getTime();
  return date !== null && date !== undefined && Number.isFinite(time)
    ? time
    : null;
};
const dateLabel = (date) =>
  timestamp(date) === null ? "Unknown" : new Date(date).toLocaleString();
const moveLabel = (move) => {
  if (move.src === "draw" && move.dst === "discard")
    return `Draw ${move.cards?.length || 0} card${move.cards?.length === 1 ? "" : "s"}`;
  if (move.src === "discard" && move.dst === "draw")
    return "Recycle waste into stock";
  return `${pileLabel(move.src)} → ${pileLabel(move.dst)}`;
};

export const Results = ({ user }) => {
  const { id } = useParams();
  const [game, setGame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [selectedMove, setSelectedMove] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setGame(null);
    setSelectedMove(null);
    const load = async () => {
      try {
        const response = await fetch(
          `/v1/game/${encodeURIComponent(id)}?moves`,
          { cache: "no-store" },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(
            response.status === 404
              ? "Game not found."
              : data.error || "Unable to load results.",
          );
        if (!Array.isArray(data.moves))
          throw new Error("Move history is unavailable.");
        if (!cancelled) {
          setGame(data);
          setNow(Date.now());
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Unable to load results.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, version]);

  useEffect(() => {
    if (!game?.active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [game?.active]);

  const started = game ? timestamp(game.start) : null;
  const finished =
    game && !game.active
      ? (timestamp(game.end) ?? timestamp(game.moves.at(-1)?.date) ?? started)
      : now;
  const elapsed =
    started !== null && finished !== null
      ? Math.max(0, finished - started)
      : null;
  const isOwner = game && game.owner === user?.username;

  return (
    <section className="stack" aria-busy={loading} style={{ gap: 24 }}>
      <div className="page-head">
        <div>
          <h1>Game results</h1>
          {game && (
            <span className="muted small">
              {game.owner ? (
                <NavLink to={`/profile/${game.owner}`}>{game.owner}</NavLink>
              ) : (
                "Deleted player"
              )}{" "}
              · {game.game === "klondike" ? "Klondike" : game.game} · Started{" "}
              {dateLabel(game.start)}
              {!game.active && <> · Ended {dateLabel(finished)}</>}
            </span>
          )}
        </div>
        <nav className="actions" aria-label="Results navigation">
          <NavLink to={user?.username ? `/profile/${user.username}` : "/"}>
            Back to {user?.username ? "your profile" : "home"}
          </NavLink>
          {isOwner && (game.active || game.canUndo || game.canRedo) && (
            <NavLink to={`/game/${id}`} className="btn sm">
              {game.active ? "Resume game" : "Open board to undo"}
            </NavLink>
          )}
          <button
            type="button"
            className="btn secondary sm"
            disabled={loading}
            onClick={() => setVersion((value) => value + 1)}
          >
            Refresh results
          </button>
        </nav>
      </div>
      {loading && <p role="status">Loading results…</p>}
      {error && <p role="alert">{error}</p>}
      {game && (
        <>
          <dl className="tiles" style={{ margin: 0 }}>
            {[
              [
                "Status",
                game.won ? "Won" : game.active ? "In progress" : "Ended",
              ],
              ["Duration", duration(elapsed)],
              ["Moves", game.moves.length],
              ["Mode", `Draw ${game.drawCount || 1}`],
              ["On foundations", `${52 - (game.cards_remaining ?? 52)} / 52`],
            ].map(([label, value]) => (
              <div className="tile" key={label}>
                <dt>
                  <span>{label}</span>
                </dt>
                <dd style={{ margin: 0 }}>
                  <b>{value}</b>
                </dd>
              </div>
            ))}
          </dl>
          <div className="results-grid">
            <section
              className="panel"
              aria-label="Move history"
              style={{ padding: 8 }}
            >
              {game.moves.length === 0 ? (
                <p style={{ padding: 16 }}>
                  No moves yet. Moves will appear here after you play.
                </p>
              ) : (
                <div
                  className="table-wrap"
                  role="region"
                  aria-label="Moves"
                  tabIndex={0}
                >
                  <table>
                    <caption className="visually-hidden">
                      Every saved move, in chronological order
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Move</th>
                        <th scope="col">Player</th>
                        <th scope="col">Details</th>
                        <th scope="col">After start</th>
                        <th scope="col">Since previous</th>
                      </tr>
                    </thead>
                    <tbody>
                      {game.moves.map((move, index) => (
                        <tr
                          key={move._id || index}
                          data-selected={selectedMove === index + 1}
                        >
                          <td>
                            <button
                              type="button"
                              className="move-num"
                              aria-label={`Show board after move ${index + 1}`}
                              aria-pressed={selectedMove === index + 1}
                              onClick={() => setSelectedMove(index + 1)}
                            >
                              {move.number || index + 1}
                            </button>
                          </td>
                          <td>
                            {move.player ? (
                              <NavLink to={`/profile/${move.player}`}>
                                {move.player}
                              </NavLink>
                            ) : (
                              "Deleted player"
                            )}
                          </td>
                          <td>
                            {moveLabel(move)}
                            <small>
                              {(move.cards || [])
                                .map((card) => `${card.value} of ${card.suit}`)
                                .join(", ") || "No card details recorded"}
                            </small>
                            <small>{dateLabel(move.date)}</small>
                          </td>
                          <td>{duration(move.elapsed_ms)}</td>
                          <td>{duration(move.duration_ms)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            {selectedMove !== null ? (
              <MoveReplay
                gameId={id}
                move={selectedMove}
                totalMoves={game.moves.length}
                onSelect={setSelectedMove}
              />
            ) : (
              <section className="panel replay" aria-label="Move replay">
                <h2>Replay</h2>
                <p className="muted">
                  Choose a move number to see the board after it, or start from
                  the deal.
                </p>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => setSelectedMove(0)}
                >
                  View initial deal
                </button>
              </section>
            )}
          </div>
        </>
      )}
    </section>
  );
};

export default Results;
