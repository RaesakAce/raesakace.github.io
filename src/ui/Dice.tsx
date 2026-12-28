import { Dices, ChevronDown, BookOpen } from "lucide-react";
import { Die, QuizDie } from "./art";
import { roll } from "../game";
import { pool, rollType } from "../quiz/draw";
import { kindForRoll } from "../quiz/kinds";
import type { Live } from "../session/live";
import { labels, type Choice } from "./setup/ChoiceMenu";

export function Dice({
  live,
  choose,
}: {
  live: Live;
  choose: (choice: Choice) => void;
}) {
  const { game, guest, director, turnChoices } = live;
  const remaining = director.pack ? director.remaining : undefined;
  const options = pool(remaining, game.category);
  const kind = game.quiz?.type && kindForRoll(game.quiz.type);
  const count = options?.filter((q) => q.tipo === kind).length;
  const canChoose = !guest && !director.disabled;
  const canRollType = turnChoices
    ? game.category
      ? turnChoices.includes(game.category)
      : turnChoices.length > 0
    : options?.length !== 0;
  const dice = [
    {
      key: "mode",
      result: game.mode,
      count: game.rolls,
      manual: game.modeManual,
      roll: () => roll(game),
      Icon: Die,
      color: "yellow",
    },
    {
      key: "kind",
      result: game.quiz?.type,
      count: game.quiz?.rolls ?? 0,
      manual: game.quiz?.source === "manual",
      roll: () => rollType(game, remaining),
      Icon: QuizDie,
      color: "mint",
    },
  ] as const;
  return (
    <>
      <div className={"card dice-set" + (guest ? " dice-player" : "")}>
        {dice.map(({ key, result, count, manual, roll, Icon, color }) => {
          const label = labels[key];
          const name = label.toLowerCase();
          const locked = key === "kind" && !canRollType;
          const rolled =
            result &&
            !manual &&
            count > 0 &&
            (key === "mode" || !game.quiz?.source);
          return (
            <section key={key} className={"dice " + color} aria-label={label}>
              <div key={count} className={rolled ? "toss" : ""}>
                <Icon />
              </div>
              <div className="grow" aria-live="polite" aria-atomic="true">
                <div className="dice-label">
                  {label}
                  {manual ? (
                    <span> · Manuale</span>
                  ) : (
                    rolled && <span title={"Tiro " + count}> #{count}</span>
                  )}
                </div>
                <h2>
                  {canChoose ? (
                    <button
                      className="pick-die"
                      aria-label={"Scegli " + name}
                      onClick={() => choose(key)}
                    >
                      {result || "Scegli"}
                      <ChevronDown size={18} />
                    </button>
                  ) : (
                    result || "Da estrarre"
                  )}
                </h2>
              </div>
              {(!guest || turnChoices) && (
                <button
                  className="btn ink"
                  aria-label={"Lancia " + name}
                  disabled={locked || (guest ? live.turnPending : !canChoose)}
                  onClick={() => {
                    if (guest) return live.requestTurn({ action: key });
                    roll();
                    live.room.publish();
                  }}
                >
                  <Dices /> Lancia
                </button>
              )}
            </section>
          );
        })}
      </div>
      {!guest && kind && count !== undefined && (
        <button
          className="btn yellow draw-current"
          aria-label="Estrai domanda selezionata"
          disabled={director.disabled || !count}
          onClick={() => director.extract(game.category ?? "", kind)}
        >
          <BookOpen size={22} />
          <span>
            {count ? "Estrai domanda" : "Tipo esaurito"}
            <small>
              {game.category || "Tutte le categorie"} · {game.quiz!.type} ·{" "}
              {count === 1 ? "1 disponibile" : count + " disponibili"}
            </small>
          </span>
        </button>
      )}
    </>
  );
}
