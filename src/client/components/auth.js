/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import { Brand } from "./shell.js";
import { Card } from "./pile.js";

const fanCards = [
  { suit: "spades", value: "king", up: true },
  { suit: "hearts", value: "ace", up: true },
  { suit: "diamonds", value: "7", up: true },
];

/** A labelled text input with an optional hint underneath. */
export const Field = ({
  id,
  label,
  value,
  onChange,
  type = "text",
  hint,
  ...rest
}) => (
  <div className="field">
    <label htmlFor={id}>{label}</label>
    <input
      id={id}
      name={id}
      type={type}
      value={value}
      onInput={onChange}
      aria-describedby={hint ? `${id}-hint` : undefined}
      {...rest}
    />
    {hint && (
      <span id={`${id}-hint`} className="muted small">
        {hint}
      </span>
    )}
  </div>
);

const Fan = () => (
  <div className="fan" aria-hidden="true">
    {fanCards.map((card) => (
      <Card key={card.suit} card={card} />
    ))}
  </div>
);

const Features = () => (
  <div className="features">
    <div>
      <b>Draw 1 or Draw 3</b>
      <span>Classic Klondike rules, checked on the server.</span>
    </div>
    <div>
      <b>Unlimited undo</b>
      <span>Step back to the deal and forward again.</span>
    </div>
    <div>
      <b>Replay every move</b>
      <span>Review any game, one board at a time.</span>
    </div>
  </div>
);

// Split layout for signed-out screens: the table on the left, a form on the right.
export const AuthLayout = ({ title, intro, children, after }) => (
  <>
    <div className="auth">
      <div className="auth-hero">
        <Brand />
        <div className="copy">
          <Fan />
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
        <Features />
      </div>
      <div className="auth-side">
        <div className="auth-card panel">{children}</div>
      </div>
    </div>
    {after}
  </>
);
