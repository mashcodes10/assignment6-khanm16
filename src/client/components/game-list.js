/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React from "react";
import { NavLink } from "react-router-dom";

const statusOf = (game) =>
  game.active ? "Active" : game.won ? "Won" : "Ended";

const Status = ({ game }) => {
  const status = statusOf(game);
  return <span className={`pill ${status.toLowerCase()}`}>{status}</span>;
};

const when = (game) => new Date(game.start).toLocaleString();
const mode = (game) => `Draw ${game.drawCount || 1}`;
const urlOf = (game) => `/${game.active ? "game" : "results"}/${game.id}`;

export const GameList = ({ games }) => {
  if (!games.length) return <p className="muted">No games yet.</p>;
  return (
    <>
      <div className="table-wrap game-table">
        <table>
          <thead>
            <tr>
              <th scope="col">Status</th>
              <th scope="col">Started</th>
              <th scope="col">Moves</th>
              <th scope="col">Mode</th>
              <th scope="col">Score</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {games.map((game) => (
              <tr key={game.id}>
                <td>
                  <Status game={game} />
                </td>
                <td>{when(game)}</td>
                <td>{game.moves}</td>
                <td>{mode(game)}</td>
                <td>{game.score ?? 0}</td>
                <td style={{ textAlign: "right" }}>
                  {game.active && (
                    <>
                      <NavLink
                        to={urlOf(game)}
                        aria-label={`Resume game started ${when(game)}`}
                      >
                        Resume
                      </NavLink>
                      {" · "}
                    </>
                  )}
                  <NavLink
                    to={`/results/${game.id}`}
                    aria-label={`View results for game started ${when(game)}`}
                  >
                    Results
                  </NavLink>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="game-rows">
        {games.map((game) => (
          <NavLink key={game.id} to={urlOf(game)}>
            <Status game={game} />
            <span>
              <b style={{ fontWeight: 500 }}>{when(game)}</b>
              <small className="muted">
                {game.moves} moves · {mode(game)}
              </small>
            </span>
            <span aria-hidden="true" className="muted" style={{ flex: "none" }}>
              ›
            </span>
          </NavLink>
        ))}
      </div>
    </>
  );
};
