/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React from "react";
import styled from "styled-components";
import { NavLink } from "react-router-dom";

const LandingBase = styled.div`
  grid-area: main;
  max-width: 1180px;
  margin: 1rem auto 4rem;
  padding: 0 12px;
  line-height: 1.7;
  h1 {
    color: #183c38;
  }
  a {
    color: #165e50;
    font-weight: 600;
  }
`;

export const Landing = () => (
  <LandingBase>
    <div className="hero">
      <div>
        <p className="eyebrow">A quiet moment. A classic game.</p>
        <h1>Klondike Solitaire</h1>
        <p>
          A classic game, saved as you play. Register or log in, open your
          profile, and start a new Klondike game.
        </p>
        <p className="hero-actions">
          <NavLink className="primary" to="/register">
            Create an account
          </NavLink>
          <NavLink to="/login">Log in</NavLink>
        </p>
      </div>
      <div className="card-art" aria-hidden="true">
        <div className="art-card">
          A<span>♥</span>
        </div>
        <div className="art-card">
          K<span>♠</span>
        </div>
        <div className="art-card">
          7<span>♦</span>
        </div>
      </div>
    </div>
    <section className="checklist">
      <p className="eyebrow">Ready for Derby Day</p>
      <h2>What to test</h2>
      <ul>
        <li>Native account registration and login.</li>
        <li>
          Register or log in with Continue with GitHub. Your GitHub profile is
          imported automatically; log out and sign in again to check your saved
          account.
        </li>
        <li>
          Edit your name and city from your profile; check the saved profile and
          header.
        </li>
        <li>Start Klondike with Draw 1 or Draw 3.</li>
        <li>
          Select a face-up card, then click its destination, or drag a sequence.
        </li>
        <li>
          Build foundations from ace to king in suit; build tableau piles in
          descending, alternating colors. Empty tableau piles accept kings.
        </li>
        <li>Draw from the stock and recycle it when empty.</li>
        <li>
          Click Autocomplete whenever it is enabled to move all eligible tableau
          cards to foundations. Check Results to see each saved move.
        </li>
        <li>
          When no foundation moves are reachable, choose Keep playing or End
          game. Tableau rearrangements may still unlock cards. Moving all 52
          cards to foundations automatically records a win.
        </li>
        <li>Press Escape or click the background to cancel selection.</li>
        <li>Reload a game to check that its state was saved.</li>
        <li>
          Use Undo back to the initial deal and Redo forward again. Reload to
          check that history is saved. A new move after Undo clears Redo.
          Finished games can be reopened from Results to undo.
        </li>
        <li>
          Open Results from your profile or game to inspect every saved move.
          Click a move to replay its board, or step through the initial deal and
          moves.
        </li>
      </ul>
      <p>Every move is validated and saved by the server.</p>
    </section>
  </LandingBase>
);
