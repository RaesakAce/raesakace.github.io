import {
  ChevronUp,
  ChevronDown,
  GripVertical,
  Mic,
  Shuffle,
} from "lucide-react";
import type { Live } from "../../session/live";
import { playerStatus } from "../Network";
import {
  assignTurn,
  movePlayer,
  rotation,
  shuffleOrder,
} from "../../session/turns";
import { useReorder } from "./useReorder";

export function Order({ live, close }: { live: Live; close: () => void }) {
  const { game, session } = live;
  const players = rotation(session);
  function save(ids: string[]) {
    session.turnOrder = ids;
    live.persist(true);
    live.draw();
  }
  function move(from: number, to: number) {
    if (from !== to) save(movePlayer(players, from, to));
  }
  const drag = useReorder(move);
  function select(id?: string) {
    assignTurn(game, id);
    live.room.publish();
    close();
  }
  return (
    <>
      <h2>Ordine di gioco</h2>
      {!players.length ? (
        <p>I giocatori compariranno qui quando entreranno nella stanza.</p>
      ) : (
        <>
          <p className="note">
            Tocca un nome per dare il turno. Trascina la maniglia o usa le
            frecce per cambiare l’ordine. Il buzzer resta disponibile per tutti.
          </p>
          <div className="order-actions">
            <button
              disabled={players.length < 2}
              onClick={() => save(shuffleOrder(players))}
            >
              <Shuffle size={17} /> Mescola ordine
            </button>
            <button disabled={!game.turn} onClick={() => select()}>
              Nessun turno attivo
            </button>
          </div>
          <ol ref={drag.list} className="turn-order">
            {players.map((player, i) => {
              const active = game.turn === player.id;
              const net = playerStatus(live, player.id);
              return (
                <li
                  key={player.id}
                  className={drag.className(i)}
                  aria-current={active}
                >
                  <span
                    aria-hidden="true"
                    className="drag-grip"
                    {...drag.handle(i)}
                  >
                    <GripVertical size={18} />
                    {i + 1}
                  </span>
                  <button
                    className="order-name"
                    aria-label={"Dai il turno a " + player.name}
                    onClick={() => select(player.id)}
                  >
                    <strong>{player.name}</strong>
                    <small>
                      {player.score} pt{net.unstable && " · " + net.label}
                    </small>
                    {active && <Mic size={18} />}
                  </button>
                  <button
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                    aria-label={"Sposta su " + player.name}
                  >
                    <ChevronUp size={19} />
                  </button>
                  <button
                    disabled={i === players.length - 1}
                    onClick={() => move(i, i + 1)}
                    aria-label={"Sposta giù " + player.name}
                  >
                    <ChevronDown size={19} />
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </>
  );
}
