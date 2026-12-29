import { useEffect, useState } from "react";
import { Undo2 } from "lucide-react";
import { clock, now, pass, score, undoScore, type Player } from "../../game";
import type { Live } from "../../session/live";
import { historyLabel } from "../../quiz/themes";

export function QueueActions({ live, player }: { live: Live; player: Player }) {
  const passed = live.game.passed?.includes(player.id);
  const previous = live.director.progress?.previousRound === live.game.round;
  return (
    <div className="queue-actions">
      {[-1, 1, 2].map((n) => {
        const label = n === -1 ? "−1" : "+" + n;
        return (
          <button
            key={n}
            aria-label={label + " · " + player.name}
            onClick={() => {
              score(live.game, player.id, n);
              live.room.publish();
            }}
          >
            {label}
          </button>
        );
      })}
      {!previous && (
        <button
          aria-pressed={!!passed}
          aria-label={(passed ? "Ripristina " : "Passa ") + player.name}
          onClick={() => {
            pass(live.game, player.id);
            live.room.publish();
          }}
        >
          {passed ? "Ripristina" : "Passa"}
        </button>
      )}
    </div>
  );
}

function Undo({ live, id }: { live: Live; id: string }) {
  return (
    <button
      onClick={() => {
        undoScore(live.game, id);
        live.room.publish();
      }}
    >
      <Undo2 size={16} /> Annulla
    </button>
  );
}

export function ScoreNotice({ live }: { live: Live }) {
  const { history } = live.game;
  const entry = history.find((e) => e.points);
  const [visible, show] = useState(false);
  const id = entry?.id;
  useEffect(() => {
    if (!entry) return;
    const left = entry.at + 5000 - now();
    if (left <= 0) return;
    show(true);
    const timeout = window.setTimeout(() => show(false), left);
    return () => clearTimeout(timeout);
  }, [id]);
  if (!id || !visible || history.some((e) => e.reverses === id)) return null;
  return (
    <div role="status" className="score-notice">
      <b>{entry.text}</b>
      <Undo live={live} id={id} />
    </div>
  );
}

export function EventList({ live }: { live: Live }) {
  const { history } = live.game;
  const reversed = new Set(history.map((e) => e.reverses));
  return (
    <>
      <h2>Cronologia</h2>
      {!history.length && <p>Nessun evento.</p>}
      {history.map((e, i) => (
        <div className="event" key={e.id ?? i}>
          <small>{clock(e.at)}</small>
          {historyLabel(e.text)}
          {e.points &&
            e.id &&
            (reversed.has(e.id) ? (
              <small>Assegnazione annullata</small>
            ) : (
              !live.guest && <Undo live={live} id={e.id} />
            ))}
        </div>
      ))}
    </>
  );
}
