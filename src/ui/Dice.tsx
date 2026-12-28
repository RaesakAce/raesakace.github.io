import { Dices } from "lucide-react";
import { Die, QuizDie } from "./art";
import { roll, rollQuiz } from "../game";
import type { Live } from "../session/live";

export function Dice({ live }: { live: Live }) {
  const { game, guest } = live;
  const dice = [
    {
      label: "Modalità",
      result: game.mode,
      count: game.rolls,
      roll,
      Icon: Die,
      color: "yellow",
    },
    {
      label: "Tipo di quiz",
      result: game.quiz?.type,
      count: game.quiz?.rolls ?? 0,
      roll: rollQuiz,
      Icon: QuizDie,
      color: "mint",
    },
  ];

  return (
    <div className={"card dice-set" + (guest ? " dice-player" : "")}>
      {dice.map(({ label, result, count, roll, Icon, color }) => (
        <section key={label} className={"dice " + color} aria-label={label}>
          <div key={count} className={count ? "toss" : ""}>
            <Icon />
          </div>
          <div className="grow" aria-live="polite" aria-atomic="true">
            <div className="dice-label">
              {label}
              {count > 0 && <span title={"Tiro " + count}> #{count}</span>}
            </div>
            <h2>{result || "Da estrarre"}</h2>
          </div>
          {!guest && (
            <button
              className="btn ink"
              aria-label={"Lancia " + label.toLowerCase()}
              disabled={game.open || !!game.countdown}
              onClick={() => {
                roll(game);
                live.room.publish();
              }}
            >
              <Dices />
              Lancia
            </button>
          )}
        </section>
      ))}
    </div>
  );
}
