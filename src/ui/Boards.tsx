import type { Live } from "../session/live";
import { Clock3, Minus, Plus, Radio, Trophy, Users } from "lucide-react";
import { maxPlayers, clock, possibleTies, score, type Game } from "../game";
import { playerStatus } from "./Network";

export function Queue({ game, waiting }: { game: Game; waiting: string[] }) {
  return (
    <section className="card list">
      <h2>
        <Clock3 /> Prenotazioni <small>{game.queue.length}</small>
      </h2>
      {waiting.length > 0 && (
        <p role="status" className="note">
          Tocchi in sincronizzazione · {waiting.join(", ")}
        </p>
      )}
      {!game.queue.length && !waiting.length && (
        <div className="empty">
          <Radio />
          {game.open
            ? "In attesa del primo tocco…"
            : "Qui vedrai chi si prenota per primo."}
        </div>
      )}
      {game.queue.map((b, i) => {
        const ties = possibleTies(game.queue, i);
        return (
          <div className="row" key={b.id}>
            <span className={"rank " + (!i ? "yellow" : "")}>{i + 1}</span>
            <div className="grow">
              <strong>
                {game.players.find((p) => p.id === b.player)?.name}
              </strong>
              <div className="times">
                {clock(b.time)} · ±{b.error} ms
                <br />
                Locale {clock(b.local)}
              </div>
              {!game.open && b.time > game.closed && (
                <small className="tie">
                  Al limite della chiusura · da verificare{" "}
                </small>
              )}
              {ties.length > 0 && (
                <small className="tie">
                  Possibile pari con{" "}
                  {ties
                    .map(
                      (other) =>
                        game.players.find((p) => p.id === other.player)?.name,
                    )
                    .join(", ")}
                </small>
              )}
            </div>
            <b className="gap">
              {i
                ? "+" + Math.round(b.time - game.queue[0].time) + " ms"
                : "Primo"}
            </b>
          </div>
        );
      })}
      {!!game.queue.length && (
        <p className="note">
          Orari riferiti al presentatore. La seconda riga mostra il tocco sul
          telefono prima della correzione.
        </p>
      )}
    </section>
  );
}
export function Scores({ live }: { live: Live }) {
  const game = live.game;
  const players = [...game.players].sort((a, b) => b.score - a.score);
  return (
    <section className="card list">
      <h2>
        <Trophy /> Punteggi{" "}
        <small>
          {players.length}/{maxPlayers}
        </small>
      </h2>
      {!players.length && (
        <div className="empty">
          <Users />
          Invita i giocatori con il codice stanza.
        </div>
      )}
      {players.map((p) => {
        const net = playerStatus(live, p.id);
        return (
          <div className="row" key={p.id}>
            <div className="grow">
              <strong>
                {p.name}
                {p.id === live.session.id ? " (tu)" : ""}
              </strong>
              {!live.guest && (
                <div className="detail">
                  <i className={net.unstable ? "bad" : ""} />
                  {net.label}
                </div>
              )}
            </div>
            {!live.guest && (
              <button
                aria-label={"Togli un punto a " + p.name}
                className="square"
                onClick={() => {
                  score(game, p.id, -1);
                  live.room.publish();
                }}
              >
                <Minus />
              </button>
            )}
            <b className="points">{p.score}</b>
            {!live.guest && (
              <button
                aria-label={"Aggiungi un punto a " + p.name}
                className="square mint"
                onClick={() => {
                  score(game, p.id, 1);
                  live.room.publish();
                }}
              >
                <Plus />
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
