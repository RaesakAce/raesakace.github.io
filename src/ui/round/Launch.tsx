import { useEffect, useReducer } from "react";
import { Zap } from "lucide-react";
import { now } from "../../game";
import type { Live } from "../../session/live";
export function LaunchButton({ live }: { live: Live }) {
  return (
    <div className="launch">
      <button
        className="btn ink"
        disabled={!live.launch.ready || !!live.game.countdown}
        onClick={() => live.launch.start()}
      >
        <Zap size={18} /> Mostra e apri buzzer
      </button>
      <label>
        <input
          type="checkbox"
          checked={!!live.session.countdownEnabled}
          onChange={(e) => {
            live.session.countdownEnabled = e.target.checked;
            live.persist(true);
            live.draw();
          }}
        />{" "}
        Conto alla rovescia di 3 s
      </label>
    </div>
  );
}
export function Countdown({ live }: { live: Live }) {
  const [, tick] = useReducer((n) => n + 1, 0);
  useEffect(() => {
    const t = window.setInterval(tick, 100);
    return () => clearInterval(t);
  }, []);
  const offset = live.guest ? (live.buzzer.best?.offset ?? 0) : 0;
  const seconds = Math.min(
    3,
    Math.ceil((live.game.countdown! - now() - offset) / 1000),
  );
  return (
    <div className="shade countdown">
      <div className="card">
        <b>Preparatevi!</b>
        <strong role="status">{seconds > 0 ? seconds : "…"}</strong>
        {!live.guest && (
          <button className="btn white" onClick={() => live.launch.cancel()}>
            Annulla avvio
          </button>
        )}
      </div>
    </div>
  );
}
