/* Copyright G. Hemingway, @2026 - All rights reserved */
"use strict";

export const shuffleCards = (includeJokers = false) => {
  /* Return an array of 52 cards (if jokers is false, 54 otherwise). Carefully follow the instructions in the README */
  let cards = [];
  ["spades", "clubs", "hearts", "diamonds"].forEach((suit) => {
    ["ace", 2, 3, 4, 5, 6, 7, 8, 9, 10, "jack", "queen", "king"].forEach(
      (value) => {
        cards.push({ suit: suit, value: value });
      },
    );
  });
  // Add in jokers here
  if (includeJokers) {
    /*...*/
  }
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
  /* Use the above function.  Generate and return an initial state for a game */
  let state = {
    pile1: [],
    pile2: [],
    pile3: [],
    pile4: [],
    pile5: [],
    pile6: [],
    pile7: [],
    stack1: [],
    stack2: [],
    stack3: [],
    stack4: [],
    draw: [],
    discard: [],
  };

  // Get the shuffled deck and distribute it to the players
  const deck = shuffleCards(false);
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
  winner: game.winner,
});

export const filterMoveForResults = (move) => ({
  ...(typeof move.toObject === "function" ? move.toObject() : move),
});

// State arrays run from the bottom of each pile to its exposed top.
export const validateMove = async (currentState, move, drawCount = 1) => {
  const names = [
    ...Array.from({ length: 7 }, (_, i) => `pile${i + 1}`),
    ...Array.from({ length: 4 }, (_, i) => `stack${i + 1}`),
    "draw",
    "discard",
  ];
  const fail = (message) => {
    throw new Error(message);
  };
  if (
    !move ||
    !names.includes(move.src) ||
    !names.includes(move.dst) ||
    move.src === move.dst ||
    !Array.isArray(move.cards)
  )
    fail("Invalid move request");
  const state = Object.fromEntries(
    names.map((name) => [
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
  const rank = (card) =>
    ({ ace: 1, jack: 11, queen: 12, king: 13 })[card.value] ||
    Number(card.value);
  const red = (card) => ["hearts", "diamonds"].includes(card.suit);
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
  if (move.src === "draw" || ["draw", "discard"].includes(move.dst))
    fail("Invalid destination");
  if (move.src.startsWith("stack") && !move.dst.startsWith("pile"))
    fail("Foundations may only move back to the tableau");
  const cards = src.slice(-move.cards.length);
  if (!cards.length || !matches(cards) || cards.some((c) => !c.up))
    fail("Only exposed cards may move");
  if (!move.src.startsWith("pile") && cards.length !== 1)
    fail("Only the top card may move");
  for (let i = 1; i < cards.length; i++) {
    if (
      red(cards[i]) === red(cards[i - 1]) ||
      rank(cards[i - 1]) !== rank(cards[i]) + 1
    )
      fail("Tableau sequences must descend in alternating colors");
  }
  const first = cards[0],
    top = dst.at(-1);
  if (move.dst.startsWith("stack")) {
    if (
      cards.length !== 1 ||
      (top
        ? top.suit !== first.suit || rank(first) !== rank(top) + 1
        : rank(first) !== 1)
    )
      fail("Foundations build from ace to king in one suit");
  } else if (
    top
      ? !top.up || red(top) === red(first) || rank(top) !== rank(first) + 1
      : rank(first) !== 13
  ) {
    fail(
      "Tableau piles descend in alternating colors; empty piles require a king",
    );
  }
  src.splice(-cards.length);
  dst.push(...cards);
  if (move.src.startsWith("pile") && src.length) src.at(-1).up = true;
  return state;
};
