import type { Live } from "../live";
import { useEffect } from "react";
import { Check, Dices, Radio, X, Zap } from "lucide-react";
import { Die } from "../art";
import { clock, graceMs, now, receive, roll, toggle, uid } from "../game";

export function Dice({ live }: { live: Live }) {
  const { game, guest } = live;
  return (
    <div className="card dice yellow">
      <div key={game.rolls} className={game.rolls ? "toss" : ""}>
        <Die />
      </div>
      <div className="grow">
        <label>Modalità {game.rolls ? "· tiro " + game.rolls : ""}</label>
        <h2>{game.mode || "Da estrarre"}</h2>
      </div>
      {!guest && (
        <button
          className="btn ink"
          disabled={game.open}
          onClick={() => {
            roll(game);
            live.room.publish();
          }}
        >
          <Dices />
          Lancia
        </button>
      )}
    </div>
  );
}
export function PlayerPad({ live }: { live: Live }) {
  const { game } = live;
  const mine = game.queue.find((b) => b.player === live.session.id);
  const me = game.players.find((p) => p.id === live.session.id);
  const can = live.canBuzz;
  const touch = live.pending ?? mine;
  return (
    <section className="card pad">
      <div className="between">
        <b className="player-name">{me?.name || live.session.name}</b>
        <b className="player-score">{me?.score ?? 0} pt</b>
      </div>
      <button
        className={"bigbuzz " + (mine ? "hit" : "")}
        aria-label="Prenotati"
        disabled={!can}
        onPointerDown={(e) => {
          if (e.isPrimary && e.button === 0) live.buzz(e.timeStamp);
        }}
        onClick={(e) => {
          if (e.detail === 0) live.buzz(e.timeStamp);
        }}
      >
        {mine ? <Check size={56} /> : <Zap size={56} fill="currentColor" />}
        {mine
          ? "Ricevuto"
          : live.pending
            ? "Invio…"
            : can
              ? "BUZZ!"
              : "Attendi"}
      </button>
      <p role="status">
        {live.message ||
          (touch
            ? "Tocco locale · " + clock(touch.local)
            : game.open
              ? "Turno " + game.round + " · Buzzer aperto"
              : "Il buzzer è chiuso")}
      </p>
    </section>
  );
}

export function HostSwitch({
  live,
  waiting,
  onToggle,
}: {
  live: Live;
  waiting: boolean;
  onToggle: () => void;
}) {
  const { game } = live;
  const settling = !game.open && now() < game.closed + graceMs;
  useEffect(() => {
    if (!settling) return;
    const timer = window.setTimeout(
      live.draw,
      Math.ceil(game.closed + graceMs - now()) + 1,
    );
    return () => clearTimeout(timer);
  }, [live, settling, game.closed]);
  function demoTap(id: string) {
    const t = now();
    receive(game, {
      id: uid(),
      round: game.round,
      roundId: game.roundId,
      local: t,
      time: t,
      player: id,
      error: 5,
    });
    live.room.publish();
  }
  return (
    <section className="card switch">
      <div className="between">
        <h2>
          <Radio /> Buzzer
        </h2>
        <b>{game.round ? "Turno " + game.round : "In attesa"}</b>
      </div>
      <button
        className={"btn " + (game.open ? "red" : "mint")}
        disabled={settling || (!live.online && !live.room.links.size)}
        onClick={() => {
          toggle(game);
          onToggle();
          live.room.publish();
        }}
      >
        {game.open ? <X /> : <Zap fill="currentColor" />}
        {game.open
          ? "Chiudi buzzer"
          : settling
            ? "Attendo gli ultimi tocchi…"
            : "Apri buzzer"}
      </button>
      <p className="note">
        {game.open
          ? "Chiudi per fermare le prenotazioni e lanciare il dado."
          : waiting
            ? "Attendi la sincronizzazione dei tocchi prima di riaprire."
            : game.round
              ? "Riaprendo parti con una nuova coda. I punti restano."
              : "Leggi la domanda e apri quando vuoi dare il via."}
      </p>
      {live.demo && game.open && (
        <div className="demo">
          <label>Simula un tocco</label>
          {game.players.map((p) => (
            <button
              key={p.id}
              disabled={game.queue.some((b) => b.player === p.id)}
              onClick={() => demoTap(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
