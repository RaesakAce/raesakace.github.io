import { QueueActions } from "./round/Scoring";
import type { Live } from "../session/live";
import { Clock3, Mic, Minus, Plus, Radio, Trophy, Users } from "lucide-react";
import { clock, possibleTies, score } from "../game";
import { playerStatus } from "./Network";

export function Queue({ live, waiting }: { live: Live; waiting: string[] }) {
  const { game } = live;
  const prior =
    !live.guest && live.director.progress?.previousRound === game.round;
  const next =
    !prior && game.queue.find((b) => !game.passed?.includes(b.player));
  return (
    <section className="card list">
      <h2>
        <Clock3 /> Prenotazioni <small>{game.queue.length}</small>
      </h2>
      {prior && game.queue.length > 0 && (
        <p className="note">Coda dell’apertura precedente</p>
      )}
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
        const player = game.players.find((p) => p.id === b.player)!;
        const ties = possibleTies(game.queue, i);
        return (
          <div
            key={b.id}
            className={
              "reservation" +
              (next === b
                ? " up-next"
                : game.passed?.includes(b.player)
                  ? " passed"
                  : "")
            }
          >
            <div className="row">
              <span className={"rank " + (next === b ? "yellow" : "")}>
                {i + 1}
              </span>
              <div className="grow">
                <strong>
                  {player.name}{" "}
                  {!live.guest && (
                    <span className="queue-score">{player.score} pt</span>
                  )}
                  {game.passed?.includes(b.player) && (
                    <small className="passed-label">Già risposto</small>
                  )}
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
            {!live.guest && <QueueActions live={live} player={player} />}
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
          {players.length} {players.length === 1 ? "giocatore" : "giocatori"}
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
                {p.id === game.turn && (
                  <Mic className="turn-mic" aria-label="Di turno" size={18} />
                )}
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
