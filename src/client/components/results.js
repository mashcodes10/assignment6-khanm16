import React, { useEffect, useState } from "react";
import { NavLink, useParams } from "react-router-dom";
import styled from "styled-components";
import { MoveReplay } from "./move-replay.js";

const ResultsBase = styled.section`
  grid-area: main;
  min-width: 0;
  padding: 1.5rem;
  h1 {
    margin-bottom: 0.5rem;
  }
  a {
    color: #165e50;
  }
`;
const Actions = styled.nav`
  display: flex;
  gap: 1rem;
  align-items: center;
  flex-wrap: wrap;
  margin: 1rem 0;
`;
const Summary = styled.dl`
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 0.5rem 1rem;
  dt {
    font-weight: bold;
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
`;
const TableScroll = styled.div`
  overflow-x: auto;
  margin: 1rem 0;
`;
const MovesTable = styled.table`
  border-collapse: collapse;
  width: 100%;
  min-width: 580px;
  text-align: left;
  caption {
    text-align: left;
    padding: 0.75rem 0;
    font-weight: bold;
  }
  th,
  td {
    padding: 0.75rem;
    border-bottom: 1px solid #ddd;
    vertical-align: top;
  }
  thead {
    background: #f1f5f4;
  }
  tbody tr:nth-child(even) {
    background: #fafafa;
  }
  small {
    display: block;
    margin-top: 0.3rem;
  }
  tbody tr {
    cursor: pointer;
  }
  tbody tr[data-selected="true"] {
    background: #dceee5;
  }
  button {
    text-decoration: underline;
    font-weight: bold;
  }
`;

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
const pileLabel = (name = "") => {
  if (name === "draw") return "Stock";
  if (name === "discard") return "Waste";
  if (/^pile[1-7]$/.test(name)) return `Tableau ${name.slice(4)}`;
  if (/^stack[1-4]$/.test(name)) return `Foundation ${name.slice(5)}`;
  return name || "Unknown pile";
};
const moveLabel = (move) => {
  if (move.src === "draw" && move.dst === "discard")
    return `Draw ${move.cards?.length || 0} card(s)`;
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

  return (
    <ResultsBase aria-busy={loading}>
      <h1>Game results</h1>
      <Actions aria-label="Results navigation">
        <NavLink to={user?.username ? `/profile/${user.username}` : "/"}>
          Back to {user?.username ? "your profile" : "home"}
        </NavLink>
        {game &&
          game.owner === user?.username &&
          (game.active || game.canUndo || game.canRedo) && (
            <NavLink to={`/game/${id}`}>
              {game.active ? "Resume game" : "Open board to undo"}
            </NavLink>
          )}
        <button
          type="button"
          disabled={loading}
          onClick={() => setVersion((value) => value + 1)}
        >
          Refresh results
        </button>
      </Actions>
      {loading && <p role="status">Loading results…</p>}
      {error && <p role="alert">{error}</p>}
      {game && (
        <>
          <Summary>
            <dt>Player</dt>
            <dd>
              {game.owner ? (
                <NavLink to={`/profile/${game.owner}`}>{game.owner}</NavLink>
              ) : (
                "Deleted player"
              )}
            </dd>
            <dt>Game</dt>
            <dd>{game.game === "klondike" ? "Klondike" : game.game}</dd>
            <dt>Status</dt>
            <dd>{game.won ? "Won" : game.active ? "In progress" : "Ended"}</dd>
            <dt>Started</dt>
            <dd>{dateLabel(game.start)}</dd>
            {!game.active && (
              <>
                <dt>Ended</dt>
                <dd>{dateLabel(finished)}</dd>
              </>
            )}
            <dt>Duration</dt>
            <dd>{duration(elapsed)}</dd>
            <dt>Recorded moves</dt>
            <dd>{game.moves.length}</dd>
            <dt>Score</dt>
            <dd>{game.score ?? 0}</dd>
            <dt>Cards remaining</dt>
            <dd>{game.cards_remaining ?? "—"}</dd>
            <dt>Draw mode</dt>
            <dd>Draw {game.drawCount || 1}</dd>
          </Summary>
          <p>Click a move to view the board after it.</p>
          <button type="button" onClick={() => setSelectedMove(0)}>
            View initial deal
          </button>
          {selectedMove !== null && (
            <MoveReplay
              gameId={id}
              move={selectedMove}
              totalMoves={game.moves.length}
              onSelect={setSelectedMove}
            />
          )}
          {game.moves.length === 0 ? (
            <p>No moves yet. Moves will appear here after you play.</p>
          ) : (
            <TableScroll role="region" aria-label="Move history" tabIndex={0}>
              <MovesTable>
                <caption>Every saved move, in chronological order</caption>
                <thead>
                  <tr>
                    <th scope="col">Move</th>
                    <th scope="col">Player</th>
                    <th scope="col">Details</th>
                    <th scope="col">After start</th>
                    <th scope="col">Time since previous move</th>
                  </tr>
                </thead>
                <tbody>
                  {game.moves.map((move, index) => (
                    <tr
                      key={move._id || index}
                      data-selected={selectedMove === index + 1}
                      onClick={(event) => {
                        if (!event.target.closest("a, button"))
                          setSelectedMove(index + 1);
                      }}
                    >
                      <th scope="row">
                        <button
                          type="button"
                          aria-label={`Show board after move ${index + 1}`}
                          aria-pressed={selectedMove === index + 1}
                          onClick={() => setSelectedMove(index + 1)}
                        >
                          {move.number || index + 1}
                        </button>
                      </th>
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
                          {pileLabel(move.src)} → {pileLabel(move.dst)}
                        </small>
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
              </MovesTable>
            </TableScroll>
          )}
        </>
      )}
    </ResultsBase>
  );
};

export default Results;
