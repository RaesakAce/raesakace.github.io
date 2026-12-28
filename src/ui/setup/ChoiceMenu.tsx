import { Dices, Shuffle, MinusCircle } from "lucide-react";
import type { Live } from "../../session/live";
import { faces, roll } from "../../game";
import { categories, kinds } from "../../quiz/model";
import { typeName } from "../../quiz/kinds";
import {
  chooseCategory,
  chooseMode,
  chooseKind,
  pool,
  rollType,
} from "../../quiz/draw";
import { kindIcons } from "../quiz/kindIcons";
import { CategoryName } from "./Category";

export type Choice = "category" | "mode" | "kind";
export const labels = {
  mode: "Modalità",
  kind: "Tipo di quiz",
  category: "Categoria",
};
export function ChoiceMenu({
  live,
  choice,
  close,
}: {
  live: Live;
  choice: Choice;
  close: () => void;
}) {
  const { game, director, room } = live;
  const remaining = director.pack ? director.remaining : undefined;
  const scoped = pool(remaining, game.category);
  function apply(action: () => void) {
    if (director.disabled) return;
    action();
    room.publish();
    close();
  }
  return (
    <>
      <h2>{labels[choice]}</h2>
      {choice === "kind" && game.category && (
        <p className="choice-context">
          <CategoryName category={game.category} />
        </p>
      )}
      <div className="choice-menu">
        {choice === "category" ? (
          <>
            {categories.map((c) => {
              const count = pool(remaining, c)?.length;
              return (
                <button
                  key={c}
                  aria-pressed={game.category === c}
                  disabled={count === 0}
                  onClick={() =>
                    apply(() => chooseCategory(game, remaining, c))
                  }
                >
                  <CategoryName category={c} />
                  {count !== undefined && <b>{count}</b>}
                </button>
              );
            })}
            <button
              className="roll-choice"
              disabled={remaining?.length === 0}
              onClick={() =>
                apply(() => chooseCategory(game, remaining, "random"))
              }
            >
              <Shuffle />
              Categoria casuale
            </button>
            <button
              onClick={() => apply(() => chooseCategory(game, remaining, ""))}
            >
              <MinusCircle /> Nessuna categoria
            </button>
          </>
        ) : choice === "mode" ? (
          <>
            {[...new Set(faces)].map((mode) => (
              <button
                key={mode}
                aria-pressed={mode === game.mode}
                onClick={() => apply(() => chooseMode(game, mode))}
              >
                {mode}
              </button>
            ))}
            <button
              className="roll-choice"
              onClick={() => apply(() => roll(game))}
            >
              <Dices />
              Lancia dado
            </button>
          </>
        ) : (
          <>
            {kinds.map((k) => {
              const count = scoped?.filter((q) => q.tipo === k).length;
              const Icon = kindIcons[k];
              return (
                <button
                  key={k}
                  aria-pressed={game.quiz?.type === typeName(k)}
                  disabled={count === 0}
                  onClick={() => apply(() => chooseKind(game, k, remaining))}
                >
                  <Icon size={20} />
                  {typeName(k)}
                  {count !== undefined && <b>{count}</b>}
                </button>
              );
            })}
            <button
              className="roll-choice"
              disabled={scoped?.length === 0}
              onClick={() => apply(() => rollType(game, remaining))}
            >
              <Dices />
              Lancia dado
            </button>
          </>
        )}
      </div>
      {remaining && choice !== "mode" && (
        <p className="note">
          I numeri indicano le domande rimaste. La scelta è visibile a tutti.
        </p>
      )}
    </>
  );
}
