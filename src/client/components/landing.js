/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React from "react";
import { Login } from "./login.js";

const Checklist = () => (
  <section className="checklist" aria-labelledby="checklist-title">
    <p className="eyebrow">Ready for Derby Day</p>
    <h2 id="checklist-title">What to test</h2>
    <ul>
      <li>Native account registration and login.</li>
      <li>
        Register or log in with Continue with GitHub. Your GitHub profile is
        imported automatically; log out and sign in again to check your saved
        account.
      </li>
      <li>
        Edit your name and city from Edit profile; check the profile and the
        sidebar update.
      </li>
      <li>Start Klondike with Draw 1 or Draw 3 from New game.</li>
      <li>
        Select a face-up card, then click its destination, or drag a sequence.
        Keyboard: focus a card and press Enter.
      </li>
      <li>
        Build foundations from ace to king in suit; build tableau piles in
        descending, alternating colors. Empty tableau piles accept kings.
      </li>
      <li>Draw from the stock and recycle it when empty.</li>
      <li>
        Click Autocomplete whenever it is enabled to move all eligible tableau
        cards to foundations.
      </li>
      <li>
        When no foundation moves are reachable, choose Keep playing or End game.
        Moving all 52 cards to foundations records a win.
      </li>
      <li>Press Escape or click the table to cancel a selection.</li>
      <li>
        Use Undo back to the initial deal and Redo forward again; a new move
        after Undo clears Redo. Reload to check everything was saved.
      </li>
      <li>
        Open Results to inspect every saved move. Choose a move to replay its
        board, or step through from the initial deal.
      </li>
    </ul>
  </section>
);

export const Landing = ({ logIn }) => (
  <Login
    logIn={logIn}
    title="Klondike, kept simple."
    intro="Saved as you play, checked by the server, replayable move by move."
    after={<Checklist />}
  />
);
