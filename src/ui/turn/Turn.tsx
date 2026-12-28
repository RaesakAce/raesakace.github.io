import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ListOrdered,
  Mic,
} from "lucide-react";
import type { Live } from "../../session/live";
import { adjacent, assignTurn, rotation } from "../../session/turns";
import { CategoryName } from "../setup/Category";

export function Turn({ live, edit }: { live: Live; edit: () => void }) {
  const { game } = live;
  const players = rotation(live.session);
  const active = players.find((p) => p.id === game.turn);
  const next = adjacent(players, game.turn, 1);
  function step(direction: 1 | -1) {
    assignTurn(game, adjacent(players, game.turn, direction)?.id);
    live.room.publish();
  }
  const disabled = !players.length || (!!active && players.length === 1);
  return (
    <section className="turn-control" aria-label="Turno di gioco">
      <button
        aria-label="Turno precedente"
        disabled={disabled}
        onClick={() => step(-1)}
      >
        <ChevronLeft />
      </button>
      <button
        className="turn-player"
        onClick={edit}
        aria-label="Scegli giocatore di turno"
      >
        <small>
          <Mic size={14} /> {active ? "Turno di" : "Turno"}
        </small>
        <strong>
          {active?.name ?? (players.length ? "Scegli giocatore" : "In attesa")}
        </strong>
        {active && (
          <small>
            {active.score} pt {players.length > 1 && " · Poi " + next.name}
          </small>
        )}
      </button>
      <button
        aria-label="Turno successivo"
        disabled={disabled}
        onClick={() => step(1)}
      >
        <ChevronRight />
      </button>
      <button
        className="order-open"
        aria-label="Ordine di gioco"
        onClick={edit}
      >
        <ListOrdered size={22} />
      </button>
    </section>
  );
}

export function GuestContext({
  live,
  choose,
}: {
  live: Live;
  choose: () => void;
}) {
  const { game, turnChoices } = live;
  const player = game.players.find((p) => p.id === game.turn);
  const category = game.drawnCategory ?? game.category;
  if (!player && !category) return null;
  const mine = player?.id === live.session.id;
  return (
    <div className="guest-context" aria-live="polite">
      {player && (
        <strong key={player.id} className={mine ? "my-turn" : ""}>
          <Mic size={17} />
          {mine ? "È il tuo turno!" : "Turno di " + player.name}
        </strong>
      )}
      {turnChoices ? (
        <button
          className="turn-category"
          aria-label="Scegli categoria"
          disabled={live.turnPending || !turnChoices.length}
          onClick={choose}
        >
          {turnChoices.length ? (
            <>
              <CategoryName category={category} />
              {category && !turnChoices.includes(category) && (
                <small>Esaurita</small>
              )}
              <ChevronDown size={20} />
            </>
          ) : (
            "Categorie esaurite"
          )}
        </button>
      ) : (
        category && <CategoryName category={category} />
      )}
    </div>
  );
}
