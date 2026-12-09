import { nextFoundationMove } from "./autocomplete.js";

const rank = (card) =>
  ({ ace: 1, jack: 11, queen: 12, king: 13 })[card?.value] ||
  Number(card?.value);
const canBuild = (state, card) =>
  card &&
  [1, 2, 3, 4].some((i) => {
    const top = state[`stack${i}`].at(-1);
    return top
      ? top.suit === card.suit && rank(card) === rank(top) + 1
      : rank(card) === 1;
  });

// Check every waste top reachable by drawing and recycling, respecting Draw 3.
// Tableau rearrangements and moving foundation cards back are intentionally ignored.
export const gameOutcome = (state, drawCount = 1) => {
  if ([1, 2, 3, 4].every((i) => state[`stack${i}`].length === 13)) return "won";
  if (nextFoundationMove(state)) return "playing";
  let stock = [...state.draw],
    waste = [...state.discard];
  const seen = new Set();
  while (true) {
    if (canBuild(state, waste.at(-1))) return "playing";
    const key = JSON.stringify([stock, waste]);
    if (seen.has(key)) return "blocked";
    seen.add(key);
    if (stock.length) {
      const count = Math.min(drawCount === 3 ? 3 : 1, stock.length);
      waste.push(...stock.splice(-count).reverse());
    } else if (waste.length) {
      stock = waste.reverse();
      waste = [];
    } else return "blocked";
  }
};
