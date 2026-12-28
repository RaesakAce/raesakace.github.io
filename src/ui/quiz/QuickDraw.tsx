import { Dices, Shuffle } from "lucide-react";
import { reroll } from "../../quiz/draw";
import { typeName } from "../../quiz/kinds";
import type { Category, Kind } from "../../quiz/model";
import type { Live } from "../../session/live";
export function QuickDraw({ live }: { live: Live }) {
  const { director, game } = live;
  const remaining = director.remaining;
  const last = director.pack?.domande.find(
    (q) => q.id === director.progress?.last,
  );
  if (!remaining.length) return null;
  function shortcut(label: string, c: Category | "", k: Kind | "") {
    const count = remaining.filter(
      (q) => (!c || q.categoria === c) && (!k || q.tipo === k),
    ).length;
    return (
      <button
        disabled={director.disabled || !count}
        onClick={() => director.select(c, k)}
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
            {shortcut("Prossima domanda", last.categoria, last.tipo)}
            {shortcut("Stessa categoria", last.categoria, "")}
            {shortcut("Stesso tipo", "", last.tipo)}
          </>
        )}
        {shortcut("Casuale", "", "")}
      </div>
      <button
        className="reroll"
        disabled={director.disabled}
        onClick={() => {
          const kind = reroll(game, remaining);
          if (kind) {
            director.select("", kind);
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
