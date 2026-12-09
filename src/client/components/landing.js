/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import React from "react";
import { NavLink } from "react-router-dom";
import { Brand } from "./shell.js";
import { Card } from "./pile.js";
import { GitHubIcon, useGitHubEnabled } from "./github-login.js";

// Sample cards for the decorative table. "x" is face-down.
const SUITS = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };
const VALUES = { A: "ace", J: "jack", Q: "queen", K: "king" };
const parse = (code) =>
  code === "x"
    ? { up: false }
    : {
        up: true,
        value: VALUES[code.slice(0, -1)] || code.slice(0, -1),
        suit: SUITS[code.slice(-1)],
      };
const TABLEAU = [
  "Ks Qh Jc 10d",
  "x 7c",
  "x x 9h 8s",
  "x x x Qd",
  "x x x 6s 5h",
  "x x x x x 10c",
  "x x x x x 4d 3c",
].map((pile) => pile.split(" ").map(parse));
const FOUNDATIONS = ["2h", "As", "", ""];

const Stack = ({ cards }) => (
  <div className="pile">
    {cards.map((card, i) => (
      <Card
        key={i}
        card={card}
        offset={i === 0 ? undefined : cards[i - 1].up ? "up" : "down"}
      />
    ))}
  </div>
);

const Slot = ({ mark = "" }) => (
  <div className="pile">
    <div className="slot">{mark}</div>
  </div>
);

const DemoTable = () => (
  <div className="demo-table" aria-hidden="true">
    <div className="board">
      <div className="board-row">
        {FOUNDATIONS.map((code, i) =>
          code ? (
            <Stack key={i} cards={[parse(code)]} />
          ) : (
            <Slot key={i} mark="A" />
          ),
        )}
        <div className="spacer" />
        <Stack cards={[{ up: false }]} />
        <Stack cards={[parse("8d")]} />
      </div>
      <div className="board-row">
        {TABLEAU.map((cards, i) => (
          <Stack key={i} cards={cards} />
        ))}
      </div>
    </div>
    <div className="saved-badge">
      <span className="dot" />
      <b>Saved</b>
      <span className="muted">move 42 · 6:12</span>
    </div>
  </div>
);

const Mini = ({ codes }) => (
  <div className="mini mini-felt">
    {codes.map((code, i) => (
      <Card key={i} card={parse(code)} />
    ))}
  </div>
);

const features = [
  {
    title: "Unlimited undo",
    body: "Step back to the deal and forward again. Every step is saved.",
    demo: (
      <div className="stack" style={{ gap: 14 }}>
        <div className="actions">
          <span className="btn secondary sm">Undo</span>
          <span className="btn secondary sm">Redo</span>
        </div>
        <div className="timeline">
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className={i < 6 ? "on" : undefined} />
          ))}
        </div>
        <span className="muted small">Move 6 of 10 · Redo keeps the rest</span>
      </div>
    ),
  },
  {
    title: "Replay any game",
    body: "Open Results and walk through the board one move at a time.",
    demo: (
      <div className="replay-strip">
        {[
          ["x", "7c"],
          ["7c", "6h"],
          ["As", "6h"],
        ].map((codes, i) => (
          <div key={i}>
            <Mini codes={codes} />
            <span className="muted small">Move {i + 1}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    title: "Autocomplete",
    body: "When the table is solved, send every card home in one click.",
    demo: (
      <div className="actions">
        <div className="mini">
          {["Qh", "Qs", "Jd", "Kc"].map((code) => (
            <Card key={code} card={parse(code)} />
          ))}
        </div>
        <span className="muted small">← 6 cards home</span>
      </div>
    ),
  },
];

// Falls back to registration only once GitHub sign-in is known to be off.
const GitHubButton = ({ enabled }) =>
  enabled === false ? (
    <NavLink to="/register" className="btn lg">
      Create an account
    </NavLink>
  ) : (
    <a href="/v1/auth/github" className="btn dark lg">
      <GitHubIcon />
      Continue with GitHub
    </a>
  );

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

export const Landing = () => {
  const github = useGitHubEnabled();
  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand />
        <nav aria-label="Account">
          <a href="#how" className="how-link">
            How it works
          </a>
          <NavLink to="/login" className="login-link">
            Log in
          </NavLink>
          <NavLink to="/register" className="btn sm">
            Create account
          </NavLink>
        </nav>
      </header>
      <main>
        <section className="landing-hero">
          <div className="copy">
            <p className="eyebrow accent">Klondike solitaire</p>
            <h1>
              Deal. Play.
              <br />
              Pick up later.
            </h1>
            <p className="lead">
              Every move is checked by the server and saved the moment you make
              it, so a game is never lost.
            </p>
            <div className="actions">
              <GitHubButton enabled={github} />
              <NavLink to="/login" className="btn secondary lg">
                Log in
              </NavLink>
            </div>
            <span className="muted small">
              Free · Draw 1 or Draw 3 · Works on your phone
            </span>
          </div>
          <DemoTable />
        </section>
        <section
          id="how"
          className="landing-section"
          aria-labelledby="how-title"
        >
          <p className="eyebrow accent">Built for long games</p>
          <h2 id="how-title" className="section-title">
            Play like it’s paper. Save like it’s software.
          </h2>
          <div className="feature-cards">
            {features.map((feature) => (
              <div key={feature.title} className="feature-card">
                <div className="demo" aria-hidden="true">
                  {feature.demo}
                </div>
                <h3>{feature.title}</h3>
                <p className="muted">{feature.body}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="cta-band" aria-labelledby="cta-title">
          <div>
            <h2 id="cta-title">Your table is waiting.</h2>
            <p>Sign in and your first deal is one click away.</p>
          </div>
          <div className="actions">
            <GitHubButton enabled={github} />
            <NavLink to="/register" className="btn ghost lg">
              Create account
            </NavLink>
          </div>
        </section>
        <Checklist />
      </main>
      <footer className="landing-footer">
        <span>GrahamCard · Klondike solitaire</span>
        <span>Rules checked on the server · Games saved after every move</span>
      </footer>
    </div>
  );
};
