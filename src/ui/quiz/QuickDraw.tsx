import { Dices, Shuffle } from "lucide-react";
import { pool, reroll } from "../../quiz/draw";
import { typeName, kindForRoll } from "../../quiz/kinds";
import type { Category, Kind } from "../../quiz/model";
import type { Live } from "../../session/live";
export function QuickDraw({ live }: { live: Live }) {
  const { director, game } = live;
  const remaining = director.remaining;
  const last = director.pack?.domande.find(
    (q) => q.id === director.progress?.last,
  );
  const category = game.category ?? "";
  const selected = game.quiz?.type && kindForRoll(game.quiz.type);
  const scoped = pool(remaining, category)!;
  if (!scoped.length) return null;
  function shortcut(label: string, c: Category | "", k: Kind | "") {
    const count = remaining.filter(
      (q) => (!c || q.categoria === c) && (!k || q.tipo === k),
    ).length;
    return (
      <button
        disabled={director.disabled || !count}
        onClick={() => director.extract(c, k)}
      >
        {label} <b>{count}</b>
      </button>
    );
  }
  return (
    <div className="quick-draw card">
      <h3>
        <Shuffle size={17} /> Estrazione rapida
      </h3>
      {last && (
        <small>
          Ultima · {last.categoria} · {typeName(last.tipo)}
        </small>
      )}
      <div>
        {last && (
          <>
            {shortcut(
              "Prossima domanda",
              category || last.categoria,
              category ? (selected ?? last.tipo) : last.tipo,
            )}
            {!category && shortcut("Stessa categoria", last.categoria, "")}
            {!category && shortcut("Stesso tipo", "", last.tipo)}
          </>
        )}
        {shortcut(category ? "Stessa categoria" : "Casuale", category, "")}
      </div>
      <button
        className="reroll"
        disabled={director.disabled}
        onClick={() => {
          const kind = reroll(game, remaining);
          if (kind) {
            director.extract(category, kind);
            live.room.publish();
          }
        }}
      >
        <Dices size={18} />
        Rilancia tutto
      </button>
    </div>
  );
}
