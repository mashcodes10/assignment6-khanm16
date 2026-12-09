import React, { useEffect, useState } from "react";
import styled from "styled-components";
import { Card } from "./pile.js";

const ReplayBase = styled.section`
  margin: 1.5rem 0;
  padding: 1rem;
  border: 1px solid #cbd9d5;
  border-radius: 8px;
  background: #f4f8f6;
  h2 {
    font-size: 1.1rem;
    font-weight: bold;
  }
`;
const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin: 0.75rem 0;
  button {
    text-decoration: underline;
  }
  button:disabled {
    opacity: 0.45;
    text-decoration: none;
  }
`;
const BoardScroll = styled.div`
  overflow-x: auto;
`;
const Board = styled.div`
  min-width: 620px;
  max-width: 1000px;
  padding: 0.75rem 0;
`;
const Row = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 10px;
  align-items: start;
  margin-bottom: 1.5rem;
`;
const Stack = styled.div`
  position: relative;
  padding-top: 140%;
  border: 1px dashed #8a9d96;
  border-radius: 5px;
`;
const Empty = styled.span`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 0.8rem;
`;
const Label = styled.p`
  font-size: 0.75rem;
  margin: 0 0 0.4rem;
`;

const SnapshotPile = ({ label, cards, tableau = false }) => {
  const visible = tableau ? cards : cards.slice(-1);
  return (
    <div role="group" aria-label={`${label}: ${cards.length} cards`}>
      <Label>
        {label} ({cards.length})
      </Label>
      <Stack
        style={{
          paddingBottom: tableau ? Math.max(0, visible.length - 1) * 24 : 0,
        }}
      >
        {!visible.length && <Empty>Empty</Empty>}
        {visible.map((card, index) => (
          <Card
            key={card.up ? `${card.suit}:${card.value}` : `hidden:${index}`}
            card={card}
            top={tableau ? index * 24 : 0}
            left={0}
            readOnly
          />
        ))}
      </Stack>
    </div>
  );
};

export const MoveReplay = ({ gameId, move, totalMoves, onSelect }) => {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState(null);
    setLoading(true);
    setError("");
    const load = async () => {
      try {
        const response = await fetch(
          `/v1/game/${encodeURIComponent(gameId)}/replay/${move}`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "Unable to load replay.");
        if (!controller.signal.aborted) setState(data.state);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [gameId, move, retry]);

  return (
    <ReplayBase aria-label="Move replay" aria-busy={loading}>
      <h2>
        {move === 0
          ? "Initial deal"
          : `Board after move ${move} of ${totalMoves}`}
      </h2>
      <p>Read-only view. Your live game is unchanged.</p>
      <Controls>
        <button type="button" disabled={move === 0} onClick={() => onSelect(0)}>
          Initial deal
        </button>
        <button
          type="button"
          disabled={move === 0}
          onClick={() => onSelect(move - 1)}
        >
          Previous move
        </button>
        <button
          type="button"
          disabled={move >= totalMoves}
          onClick={() => onSelect(move + 1)}
        >
          Next move
        </button>
        <button type="button" onClick={() => onSelect(null)}>
          Close replay
        </button>
      </Controls>
      {loading && <p role="status">Loading board…</p>}
      {error && (
        <>
          <p role="alert">{error}</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)}>
            Retry replay
          </button>
        </>
      )}
      {state && (
        <BoardScroll
          role="region"
          aria-label={`Board snapshot after move ${move}`}
          tabIndex={0}
        >
          <Board>
            <Row>
              {[1, 2, 3, 4].map((index) => (
                <SnapshotPile
                  key={index}
                  label={`Foundation ${index}`}
                  cards={state[`stack${index}`]}
                />
              ))}
              <div aria-hidden="true" />
              <SnapshotPile label="Stock" cards={state.draw} />
              <SnapshotPile label="Waste" cards={state.discard} />
            </Row>
            <Row>
              {[1, 2, 3, 4, 5, 6, 7].map((index) => (
                <SnapshotPile
                  key={index}
                  label={`Tableau ${index}`}
                  cards={state[`pile${index}`]}
                  tableau
                />
              ))}
            </Row>
          </Board>
        </BoardScroll>
      )}
    </ReplayBase>
  );
};
