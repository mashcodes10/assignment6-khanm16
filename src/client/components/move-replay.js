import { useEffect, useState } from "preact/hooks";
import { Card, pileLabel } from "./pile.js";

// Read-only snapshot: tableau piles fan out, other piles show their top card.
const SnapshotPile = ({ name, cards, fan = false, emptyMark = "" }) => {
  const shown = fan ? cards : cards.slice(-1);
  return (
    <div
      className="pile"
      role="group"
      aria-label={`${pileLabel(name)}: ${cards.length} card${cards.length === 1 ? "" : "s"}`}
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

export const MoveReplay = ({ gameId, move, totalMoves, onSelect }) => {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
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
        if (!controller.signal.aborted) {
          setState(null);
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [gameId, move, retry]);

  return (
    <section
      className="panel replay"
      aria-label="Move replay"
      aria-busy={loading}
    >
      <div className="page-head">
        <h2>
          {move === 0
            ? "Initial deal"
            : `Board after move ${move} of ${totalMoves}`}
        </h2>
        <span className="muted small">Read-only</span>
      </div>
      {error && (
        <>
          <p role="alert">{error}</p>
          <button
            type="button"
            className="btn secondary sm"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry replay
          </button>
        </>
      )}
      {state && (
        <div
          className="replay-board"
          role="region"
          aria-label={`Board snapshot ${move === 0 ? "at the initial deal" : `after move ${move}`}`}
          tabIndex={0}
          style={{ opacity: loading ? 0.6 : 1 }}
        >
          <div className="board sm">
            <div className="board-row">
              {[1, 2, 3, 4].map((i) => (
                <SnapshotPile
                  key={i}
                  name={`stack${i}`}
                  cards={state[`stack${i}`]}
                  emptyMark="A"
                />
              ))}
              <div className="spacer" />
              <SnapshotPile name="draw" cards={state.draw} />
              <SnapshotPile name="discard" cards={state.discard} />
            </div>
            <div className="board-row">
              {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                <SnapshotPile
                  key={i}
                  name={`pile${i}`}
                  cards={state[`pile${i}`]}
                  fan
                />
              ))}
            </div>
          </div>
        </div>
      )}
      {loading && !state && <p role="status">Loading board…</p>}
      <div className="actions">
        <button
          type="button"
          className="btn secondary sm"
          disabled={move === 0}
          onClick={() => onSelect(0)}
        >
          Initial deal
        </button>
        <button
          type="button"
          className="btn secondary sm"
          disabled={move === 0}
          onClick={() => onSelect(move - 1)}
        >
          Previous move
        </button>
        <button
          type="button"
          className="btn secondary sm"
          disabled={move >= totalMoves}
          onClick={() => onSelect(move + 1)}
        >
          Next move
        </button>
        <button
          type="button"
          className="btn secondary sm"
          onClick={() => onSelect(null)}
        >
          Close replay
        </button>
      </div>
    </section>
  );
};
