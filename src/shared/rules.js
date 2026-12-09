/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

// Klondike placement rules shared by the server (authoritative) and the
// client (so an illegal move is explained without a failed request).

/** Every pile of a Klondike board: tableau, foundations, stock and waste. */
export const PILES = [
  ...Array.from({ length: 7 }, (_, i) => `pile${i + 1}`),
  ...Array.from({ length: 4 }, (_, i) => `stack${i + 1}`),
  "draw",
  "discard",
];

export const rank = (card) =>
  ({ ace: 1, jack: 11, queen: 12, king: 13 })[card.value] || Number(card.value);

export const isRed = (card) => ["hearts", "diamonds"].includes(card.suit);

/** Whether `card` may go on a foundation whose top card is `top` (if any). */
export const fitsFoundation = (card, top) =>
  top
    ? top.suit === card.suit && rank(card) === rank(top) + 1
    : rank(card) === 1;

/** Why nothing may move from pile `src` to pile `dst`, or null if it may. */
export const routeError = (src, dst) => {
  if (src === "draw" || dst === "draw" || dst === "discard")
    return "Invalid destination";
  if (src.startsWith("stack") && !dst.startsWith("pile"))
    return "Foundations may only move back to the tableau";
  return null;
};

/**
 * Why `cards` (bottom first) cannot move from pile `src` onto pile `dst`
 * whose top card is `top`, or null when the placement is legal.
 * Draws and recycling are not card placements and are checked elsewhere.
 */
export const placementError = (cards, src, dst, top) => {
  const route = routeError(src, dst);
  if (route) return route;
  if (!src.startsWith("pile") && cards.length !== 1)
    return "Only the top card may move";
  for (let i = 1; i < cards.length; i++) {
    if (
      isRed(cards[i]) === isRed(cards[i - 1]) ||
      rank(cards[i - 1]) !== rank(cards[i]) + 1
    )
      return "Tableau sequences must descend in alternating colors";
  }
  const first = cards[0];
  if (dst.startsWith("stack")) {
    const fits = cards.length === 1 && fitsFoundation(first, top);
    return fits ? null : "Foundations build from ace to king in one suit";
  }
  const fits = top
    ? top.up && isRed(top) !== isRed(first) && rank(top) === rank(first) + 1
    : rank(first) === 13;
  return fits
    ? null
    : "Tableau piles descend in alternating colors; empty piles require a king";
};
