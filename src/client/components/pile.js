/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import { isRed } from "../../shared/rules.js";
import { cardName, plural } from "../../shared/format.js";

const SUITS = { hearts: "♥", diamonds: "♦", clubs: "♣", spades: "♠" };
const RANKS = { ace: "A", jack: "J", queen: "Q", king: "K" };

const pileNames = {
  draw: "Stock",
  discard: "Waste",
};
export const pileLabel = (name = "") =>
  pileNames[name] ||
  (/^pile[1-7]$/.test(name)
    ? `Tableau ${name.slice(4)}`
    : /^stack[1-4]$/.test(name)
      ? `Foundation ${name.slice(5)}`
      : name || "Unknown pile");

// A card drawn with CSS. `offset` is how it overlaps the card above it:
// "down" after a face-down card, "up" after a face-up card.
export const Card = ({
  card,
  offset,
  selected,
  interactive = false,
  disabled = false,
  label,
  focusable = false,
  onClick,
  onDragStart,
  onDragEnd,
}) => {
  const classes = [
    "card",
    card.up ? (isRed(card) ? "red" : "") : "down",
    offset === "down" ? "ad" : offset === "up" ? "au" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const name = label || (card.up ? cardName(card) : "Face-down card");
  const active = interactive && !disabled;
  const keyboard = active && (card.up || focusable);
  return (
    <div
      className={classes}
      role={interactive ? "button" : "img"}
      aria-label={name}
      aria-pressed={interactive && card.up ? Boolean(selected) : undefined}
      aria-disabled={interactive ? disabled : undefined}
      tabIndex={keyboard ? 0 : undefined}
      draggable={active && card.up ? true : undefined}
      onClick={active ? onClick : undefined}
      onKeyDown={
        keyboard
          ? (ev) => {
              if (ev.key === "Enter" || ev.key === " ") {
                ev.preventDefault();
                onClick(ev);
              }
            }
          : undefined
      }
      onDragStart={active ? onDragStart : undefined}
      onDragEnd={active ? onDragEnd : undefined}
    >
      {card.up ? (
        <>
          <span className="rk" aria-hidden="true">
            {RANKS[card.value] || card.value}
            <i>{SUITS[card.suit]}</i>
          </span>
          <span className="big" aria-hidden="true">
            {SUITS[card.suit]}
          </span>
        </>
      ) : null}
    </div>
  );
};

// Tableau piles fan every card; foundations, stock and waste show the top card.
export const Pile = ({
  name,
  cards = [],
  fan = false,
  emptyMark = "",
  selection,
  disabled,
  onClick,
  onDragStart,
  onDrop,
  onDragEnd,
}) => {
  const label = pileLabel(name);
  const shown = fan
    ? cards.map((card, index) => ({ card, index }))
    : cards.length
      ? [{ card: cards[cards.length - 1], index: cards.length - 1 }]
      : [];
  return (
    <div
      className={`pile${disabled ? " disabled" : ""}`}
      data-pile={name}
      onClick={(ev) => {
        ev.stopPropagation();
        if (!disabled) onClick(-1);
      }}
      onDragOver={(ev) => {
        ev.preventDefault();
        ev.dataTransfer.dropEffect = disabled ? "none" : "move";
      }}
      onDrop={(ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (!disabled) onDrop();
      }}
    >
      {shown.length ? (
        shown.map(({ card, index }, i) => (
          <Card
            key={card.up ? `${card.suit}:${card.value}` : `hidden:${index}`}
            card={card}
            offset={i === 0 ? undefined : shown[i - 1].card.up ? "up" : "down"}
            interactive
            focusable={name === "draw"}
            disabled={disabled}
            label={
              name === "draw"
                ? `Stock, ${plural(cards.length, "card")}. Draw`
                : card.up
                  ? `${cardName(card)}, ${label}`
                  : undefined
            }
            selected={selection?.src === name && index >= selection.index}
            onClick={(ev) => {
              ev.stopPropagation();
              onClick(index);
            }}
            onDragStart={(ev) => onDragStart(ev, index)}
            onDragEnd={onDragEnd}
          />
        ))
      ) : (
        <button
          type="button"
          className="slot"
          aria-label={`${label}, empty${name === "draw" ? ". Recycle the waste" : ""}`}
          disabled={disabled}
          onClick={(ev) => {
            ev.stopPropagation();
            if (!disabled) onClick(-1);
          }}
        >
          <span aria-hidden="true">{emptyMark}</span>
        </button>
      )}
    </div>
  );
};

// A read-only pile (replays and the landing demo): tableau piles fan out,
// other piles show only their top card.
export const StaticPile = ({ name, cards, fan = false, emptyMark = "" }) => {
  const shown = fan ? cards : cards.slice(-1);
  return (
    <div
      className="pile"
      role={name ? "group" : undefined}
      aria-label={
        name ? `${pileLabel(name)}: ${plural(cards.length, "card")}` : undefined
      }
    >
      {shown.length ? (
        shown.map((card, i) => (
          <Card
            key={card.up ? `${card.suit}:${card.value}` : `hidden:${i}`}
            card={card}
            offset={i === 0 ? undefined : shown[i - 1].up ? "up" : "down"}
          />
        ))
      ) : (
        <div className="slot" aria-hidden="true">
          {emptyMark}
        </div>
      )}
    </div>
  );
};
