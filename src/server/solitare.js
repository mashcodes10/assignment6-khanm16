/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

import { PILES, placementError, routeError } from "../shared/rules.js";

// A freshly shuffled 52-card deck.
export const shuffleCards = () => {
  let cards = [];
  ["spades", "clubs", "hearts", "diamonds"].forEach((suit) => {
    ["ace", 2, 3, 4, 5, 6, 7, 8, 9, 10, "jack", "queen", "king"].forEach(
      (value) => {
        cards.push({ suit: suit, value: value });
      },
    );
  });
  // Now shuffle
  let deck = [];
  while (cards.length > 0) {
    // Find a random number between 0 and cards.length - 1
    const index = Math.floor(Math.random() * cards.length);
    deck.push(cards[index]);
    cards.splice(index, 1);
  }
  return deck;
};

export const initialState = () => {
  // Deal a shuffled deck: pile N gets N cards with only the top one face up.
  const state = Object.fromEntries(PILES.map((name) => [name, []]));
  const deck = shuffleCards();
  // Setup the piles
  for (let i = 1; i <= 7; ++i) {
    let card = deck.splice(0, 1)[0];
    card.up = true;
    state[`pile${i}`].push(card);
    for (let j = i + 1; j <= 7; ++j) {
      card = deck.splice(0, 1)[0];
      card.up = false;
      state[`pile${j}`].push(card);
    }
  }
  // Finally, get the draw right
  state.draw = deck.map((card) => {
    card.up = false;
    return card;
  });
  return state;
};

export const filterGameForProfile = (game) => ({
  active: game.active,
  score: game.score,
  won: game.won,
  id: game._id,
  game: game.game || "klondike",
  drawCount: game.drawCount || 1,
  start: game.start,
  end: game.end,
  moves: game.moves,
});

// State arrays run from the bottom of each pile to its exposed top.
export const validateMove = async (currentState, move, drawCount = 1) => {
  const fail = (message) => {
    throw new Error(message);
  };
  if (
    !move ||
    !PILES.includes(move.src) ||
    !PILES.includes(move.dst) ||
    move.src === move.dst ||
    !Array.isArray(move.cards)
  )
    fail("Invalid move request");
  const state = Object.fromEntries(
    PILES.map((name) => [
      name,
      currentState[name].map((card) => ({
        suit: card.suit,
        value: card.value,
        up: card.up,
      })),
    ]),
  );
  const src = state[move.src],
    dst = state[move.dst];
  const same = (a, b) =>
    a && b && a.suit === b.suit && String(a.value) === String(b.value);
  const matches = (cards) =>
    cards.length === move.cards.length &&
    cards.every((c, i) => same(c, move.cards[i]));
  if (move.src === "draw" && move.dst === "discard") {
    const cards = src.slice(-drawCount).reverse();
    if (!cards.length || !matches(cards)) fail("Draw does not match the stock");
    src.splice(-cards.length);
    dst.push(...cards.map((c) => ({ ...c, up: true })));
    return state;
  }
  if (move.src === "discard" && move.dst === "draw") {
    if (dst.length || !src.length || !matches([...src].reverse()))
      fail("Stock can only be recycled when empty");
    dst.push(...src.reverse().map((c) => ({ ...c, up: false })));
    state.discard = [];
    return state;
  }
  const route = routeError(move.src, move.dst);
  if (route) fail(route);
  const cards = src.slice(-move.cards.length);
  if (!cards.length || !matches(cards) || cards.some((c) => !c.up))
    fail("Only exposed cards may move");
  const error = placementError(cards, move.src, move.dst, dst.at(-1));
  if (error) fail(error);
  src.splice(-cards.length);
  dst.push(...cards);
  if (move.src.startsWith("pile") && src.length) src.at(-1).up = true;
  return state;
};
