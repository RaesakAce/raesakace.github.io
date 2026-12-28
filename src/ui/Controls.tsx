import { Timer } from "./round/Timer";
import type { Live } from "../session/live";
import { useEffect } from "react";
import { Check, Radio, X, Zap } from "lucide-react";
import {
  clock,
  graceMs,
  passedPlayers,
  now,
  receive,
  toggle,
  uid,
} from "../game";

export function PlayerPad({ live }: { live: Live }) {
  const { game } = live;
  const mine = game.queue.find((b) => b.player === live.session.id);
  const me = game.players.find((p) => p.id === live.session.id);
  const excluded = game.excluded?.includes(live.session.id);
  const can = live.buzzer.canBuzz;
  const touch = live.buzzer.pending ?? mine;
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
          if (e.isPrimary && e.button === 0) live.buzzer.buzz(e.timeStamp);
        }}
        onClick={(e) => {
          if (e.detail === 0) live.buzzer.buzz(e.timeStamp);
        }}
      >
        {mine ? <Check size={56} /> : <Zap size={56} fill="currentColor" />}
        {mine
          ? "Ricevuto"
          : live.buzzer.pending
            ? "Invio…"
            : can
              ? "BUZZ!"
              : excluded
                ? "In pausa"
                : "Attendi"}
      </button>
      <p role="status">
        {excluded
          ? "Hai già risposto. Attendi la prossima apertura."
          : (live.buzzer.message === "Turno superato"
              ? "Apertura precedente"
              : live.buzzer.message) ||
            (touch
              ? "Tocco locale · " + clock(touch.local)
              : game.open
                ? "Apertura " + game.round + " · Buzzer aperto"
                : "Il buzzer è chiuso")}
      </p>
    </section>
  );
}

export function HostSwitch({
  live,
  waiting,
}: {
  live: Live;
  waiting: boolean;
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
  const skip = passedPlayers(game);
  const unavailable =
    !!game.countdown || settling || (!live.online && !live.room.links.size);
  function change(exclude = false) {
    live.room.timer.enableSound();
    toggle(game, now(), exclude);
    live.room.publish();
  }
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
        <b>{game.round ? "Apertura " + game.round : "In attesa"}</b>
      </div>
      <button
        className={"btn " + (game.open ? "red" : "mint")}
        disabled={unavailable}
        onClick={() => change()}
      >
        {game.open ? <X /> : <Zap fill="currentColor" />}
        {game.open
          ? "Chiudi buzzer"
          : settling
            ? "Attendo gli ultimi tocchi…"
            : skip.length
              ? "Riapri a tutti"
              : "Apri buzzer"}
      </button>
      {!game.open && skip.length > 0 && (
        <button
          className="reopen"
          disabled={unavailable || skip.length === game.players.length}
          onClick={() => change(true)}
        >
          Riapri senza {skip.map((p) => p.name).join(", ")}
        </button>
      )}
      {!!game.excluded?.length && game.open && (
        <p className="note">
          Esclusi ·{" "}
          {game.players
            .filter((p) => game.excluded?.includes(p.id))
            .map((p) => p.name)
            .join(", ")}
        </p>
      )}
      <p className="note">
        {game.open
          ? "Chiudi per fermare le prenotazioni e rilanciare i dadi."
          : waiting
            ? "Attendi la sincronizzazione. Riaprendo perderai i tocchi in attesa."
            : game.round
              ? "Riaprendo parti con una nuova coda. I punti restano."
              : "Leggi la domanda e apri quando vuoi dare il via."}
      </p>
      <Timer timer={live.room.timer} />
      {live.demo && game.open && (
        <div className="demo">
          <label>Simula un tocco</label>
          {game.players.map((p) => (
            <button
              key={p.id}
              disabled={
                game.excluded?.includes(p.id) ||
                game.queue.some((b) => b.player === p.id)
              }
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
