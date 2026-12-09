import { validateMove } from "./solitare.js";

const piles = [
  ...Array.from({ length: 7 }, (_, index) => `pile${index + 1}`),
  ...Array.from({ length: 4 }, (_, index) => `stack${index + 1}`),
  "draw",
  "discard",
];

// Normalize MongoDB subdocuments and numeric/string ranks to the same format.
const copyBoard = (board) =>
  Object.fromEntries(
    piles.map((name) => {
      if (!Array.isArray(board?.[name])) throw new Error("Incomplete board");
      return [
        name,
        board[name].map(({ suit, value, up }) => ({
          suit,
          value: String(value),
          up: Boolean(up),
        })),
      ];
    }),
  );
const sameCard = (left, right) =>
  left?.suit === right?.suit && String(left?.value) === String(right?.value);

// Games created before initialState was recorded can still be recovered when
// their complete legal history is present. Reverse identities first, then restore
// the standard deal's visibility. Forward validation verifies the reconstruction.
const recoverInitialDeal = (current, moves) => {
  const board = copyBoard(current);
  for (const move of [...moves].reverse()) {
    const source = board[move.src],
      destination = board[move.dst];
    const count = move.cards?.length;
    if (
      !source ||
      !destination ||
      source === destination ||
      !count ||
      destination.length < count
    )
      throw new Error("Incomplete history");
    const cards = destination.slice(-count);
    if (!cards.every((card, index) => sameCard(card, move.cards[index])))
      throw new Error("History does not match board");
    destination.splice(-count);
    const stockMove =
      (move.src === "draw" && move.dst === "discard") ||
      (move.src === "discard" && move.dst === "draw");
    source.push(...(stockMove ? cards.reverse() : cards));
  }
  if (
    board.draw.length !== 24 ||
    board.discard.length ||
    [1, 2, 3, 4].some((i) => board[`stack${i}`].length)
  )
    throw new Error("Incomplete initial deal");
  const cards = Object.values(board).flat();
  if (
    cards.length !== 52 ||
    new Set(cards.map((card) => `${card.suit}:${card.value}`)).size !== 52
  )
    throw new Error("Invalid initial deck");
  for (let i = 1; i <= 7; i++) {
    const pile = board[`pile${i}`];
    if (pile.length !== i) throw new Error("Incomplete tableau deal");
    pile.forEach((card, index) => {
      card.up = index === pile.length - 1;
    });
  }
  board.draw.forEach((card) => {
    card.up = false;
  });
  return board;
};

// Pure read-only replay: every recorded move goes through the same rule engine
// used during play, and the final board must match the saved current state.
export const replayGame = async (game, moves, number) => {
  if (!Number.isSafeInteger(number) || number < 0 || number > moves.length)
    throw new Error("Invalid replay index");
  if (game.moves > moves.length) throw new Error("Missing moves");
  let state = game.initialState
    ? copyBoard(game.initialState)
    : recoverInitialDeal(game.state, moves);
  let selected = number === 0 ? copyBoard(state) : null;
  for (let index = 0; index < moves.length; index++) {
    state = await validateMove(state, moves[index], game.drawCount || 1);
    if (index + 1 === number) selected = copyBoard(state);
  }
  if (
    JSON.stringify(copyBoard(state)) !== JSON.stringify(copyBoard(game.state))
  )
    throw new Error("History does not reproduce saved state");
  return selected;
};
