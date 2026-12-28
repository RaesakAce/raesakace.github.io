import { useEffect, useReducer, useState } from "react";
import {
  Pause,
  Play,
  RotateCcw,
  Timer as Icon,
  ChevronDown,
} from "lucide-react";
import type { RoundTimer, TimerSettings } from "../../session/timer";
export function Timer({ timer }: { timer: RoundTimer }) {
  const [expanded, setExpanded] = useState(false);
  const [, tick] = useReducer((x) => x + 1, 0);
  const running = timer.running;
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(tick, 150);
    return () => clearInterval(t);
  }, [running]);
  const seconds = Math.ceil(timer.remaining / 1000);
  const options = timer.settings;
  const format = (n: number) => String(n).padStart(2, "0");
  return (
    <div className={"host-timer" + (!seconds ? " expired" : "")}>
      <div className="timer-line">
        <button
          aria-expanded={expanded}
          aria-label="Impostazioni timer"
          onClick={() => setExpanded(!expanded)}
        >
          <Icon size={18} />
          <strong>
            {format(Math.floor(seconds / 60))}:{format(seconds % 60)}
          </strong>
          <ChevronDown size={16} />
        </button>
        <button
          aria-label={running ? "Pausa timer" : "Avvia timer"}
          onClick={() => {
            timer.enableSound();
            running ? timer.pause() : timer.start();
          }}
        >
          {running ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button aria-label="Ripristina timer" onClick={() => timer.reset()}>
          <RotateCcw size={17} />
        </button>
        <button onClick={() => timer.add()}>+5 s</button>
      </div>
      {!seconds && <b role="status">Tempo scaduto</b>}
      {expanded && (
        <div className="timer-setup">
          <div className="timer-line">
            {[5, 10, 15, 30].map((n) => (
              <button
                key={n}
                aria-pressed={options.seconds === n}
                onClick={() => timer.configure({ seconds: n })}
              >
                {n} s
              </button>
            ))}
          </div>
          <label>
            Avvio{" "}
            <select
              value={options.start}
              onChange={(e) =>
                timer.configure({
                  start: e.target.value as TimerSettings["start"],
                })
              }
            >
              <option value="manual">Manuale</option>
              <option value="open">All’apertura</option>
              <option value="first">Alla prima prenotazione</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={options.close}
              onChange={(e) => timer.configure({ close: e.target.checked })}
            />{" "}
            Chiudi buzzer allo scadere
          </label>
          <label>
            <input
              type="checkbox"
              checked={options.sound}
              onChange={(e) => timer.configure({ sound: e.target.checked })}
            />{" "}
            Segnale acustico
          </label>
        </div>
      )}
      {!expanded && (options.close || options.start !== "manual") && (
        <small>
          {[
            options.start === "open"
              ? "Avvio all’apertura"
              : options.start === "first"
                ? "Avvio alla prima prenotazione"
                : "",
            options.close ? "Chiusura automatica" : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      )}
    </div>
  );
}
