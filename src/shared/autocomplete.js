const rank = (card) =>
  ({ ace: 1, jack: 11, queen: 12, king: 13 })[card?.value] ||
  Number(card?.value);

// Only exposed tableau cards are candidates; drawing and rearranging stay manual.
export const nextFoundationMove = (state) => {
  for (let pile = 1; pile <= 7; pile++) {
    const src = `pile${pile}`;
    const card = state[src]?.at(-1);
    if (!card?.up) continue;
    for (let stack = 1; stack <= 4; stack++) {
      const dst = `stack${stack}`;
      const top = state[dst]?.at(-1);
      if (
        top
          ? top.suit === card.suit && rank(card) === rank(top) + 1
          : rank(card) === 1
      )
        return { src, dst, cards: [{ suit: card.suit, value: card.value }] };
    }
  }
  return null;
};

// Await each server confirmation before finding the next move, including cards
// revealed by the previous move. A rejection stops the run immediately.
export const autocomplete = async (initial, sendMove, onConfirmed, signal) => {
  let state = initial;
  let count = 0;
  while (!signal?.aborted) {
    const move = nextFoundationMove(state);
    if (!move) break;
    const next = await sendMove(move);
    if (signal?.aborted) break;
    if (!next || next[move.dst]?.length !== state[move.dst].length + 1)
      throw new Error(
        "Autocomplete stopped because the saved board did not advance. Reload the game.",
      );
    state = next;
    count++;
    onConfirmed(state, count);
  }
  return count;
};
