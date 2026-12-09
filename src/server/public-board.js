const piles = [
  ...Array.from({ length: 7 }, (_, index) => `pile${index + 1}`),
  ...Array.from({ length: 4 }, (_, index) => `stack${index + 1}`),
  "draw",
  "discard",
];

// The client only ever sees what a player at the table could see: face-down
// cards keep their position but not their suit or value. The server keeps the
// full board for validation, replay, and history.
export const publicBoard = (board) => {
  const plain = typeof board?.toJSON === "function" ? board.toJSON() : board;
  return Object.fromEntries(
    piles.map((name) => [
      name,
      (plain?.[name] || []).map((card) =>
        card.up
          ? { suit: card.suit, value: card.value, up: true }
          : { up: false },
      ),
    ]),
  );
};
