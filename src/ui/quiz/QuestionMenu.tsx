import { DeckOverview, type View } from "./DeckOverview";
import { useState } from "react";
import { Shuffle, BookOpen } from "lucide-react";
import { categories, kinds, type Category, type Kind } from "../../quiz/model";
import { typeName, kindForRoll } from "../../quiz/kinds";
import type { Live } from "../../session/live";
import { ImportPack } from "./ImportPack";
import { kindIcons } from "./kindIcons";

type Props = { live: Live; close: () => void };

export function QuestionMenu({ live, close }: Props) {
  const director = live.director;
  const [view, setView] = useState<View>();
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState<Category | "">(
    live.game.category ?? "",
  );
  const remaining = director.remaining;
  const [choice, setKind] = useState<Kind>();
  const die = live.game.quiz?.type;

  const matches = remaining.filter(
    (q) => !category || q.categoria === category,
  );
  const selected = die && kindForRoll(die);
  const kind =
    choice ??
    (matches.some((q) => q.tipo === selected) ? selected : undefined) ??
    matches[0]?.tipo ??
    "multipla";
  const count = matches.filter((q) => q.tipo === kind).length;
  return (
    <div className="library">
      <h2>
        <BookOpen /> Domande
      </h2>
      {!director.pack || loading ? (
        <ImportPack
          live={live}
          back={() => {
            setCategory(live.game.category ?? "");
            setKind(undefined);
            setLoading(false);
          }}
        />
      ) : (
        <>
          <div className="pack-title">
            <b>{director.pack.titolo}</b>
            <span>
              {remaining.length} / {director.pack.domande.length} rimaste
            </span>
          </div>
          {director.warning && <p className="note">{director.warning}</p>}
          {view ? (
            <DeckOverview
              director={director}
              close={close}
              view={view}
              back={() => setView(undefined)}
            />
          ) : (
            <>
              <div className="deck-tabs">
                {(["Mazzo", "Usate", "Segnalate"] as const).map((v, i) => (
                  <button key={v} onClick={() => setView(v)}>
                    {v}
                    {i === 1
                      ? " · " + director.progress!.used.length
                      : i === 2
                        ? " · " + (director.progress!.flags?.length ?? 0)
                        : ""}
                  </button>
                ))}
              </div>
              <h3>Categoria</h3>
              <div className="categories">
                {(["", ...categories] as const).map((c) => {
                  const n = c
                    ? remaining.filter((q) => q.categoria === c).length
                    : remaining.length;
                  return (
                    <button
                      key={c}
                      aria-pressed={category === c}
                      disabled={!n}
                      onClick={() => {
                        setCategory(c);
                        if (
                          choice &&
                          !remaining.some(
                            (q) =>
                              (!c || q.categoria === c) && q.tipo === choice,
                          )
                        )
                          setKind(undefined);
                      }}
                    >
                      {c || "Categoria casuale"}
                      <b>{n}</b>
                    </button>
                  );
                })}
              </div>
              <h3>Tipo di quiz</h3>
              <div className="kinds">
                {kinds.map((k) => {
                  const Icon = kindIcons[k];
                  const n = matches.filter((q) => q.tipo === k).length;
                  return (
                    <button
                      key={k}
                      aria-pressed={k === kind}
                      onClick={() => setKind(k)}
                      disabled={!n}
                    >
                      <Icon size={19} />
                      {typeName(k)}
                      <b>{n}</b>
                    </button>
                  );
                })}
              </div>
              <p className="note">
                {!remaining.length
                  ? "Hai esaurito il pacchetto."
                  : !count
                    ? "Nessuna domanda disponibile per questo tipo. Scegline un altro."
                    : "Vedi la domanda in privato prima di mostrarla."}
              </p>
              <button
                className="btn yellow"
                disabled={director.disabled || !count}
                onClick={() => {
                  director.extract(category, kind);
                  close();
                }}
              >
                <Shuffle /> Estrai domanda
              </button>
              <details className="manage">
                <summary>Gestisci pacchetto</summary>
                <button
                  className="plain"
                  disabled={director.disabled}
                  onClick={() => setLoading(true)}
                >
                  Cambia pacchetto
                </button>
                <button
                  className="plain"
                  disabled={director.disabled}
                  onClick={() => {
                    if (
                      confirm(
                        "Rimettere tutte le domande nel mazzo? I punti restano.",
                      )
                    )
                      void director.install(director.pack);
                  }}
                >
                  Ricomincia il mazzo
                </button>
                <button
                  className="plain"
                  disabled={director.disabled}
                  onClick={() => {
                    if (
                      confirm(
                        "Rimuovere il pacchetto e le sue segnalazioni da questa stanza?",
                      )
                    ) {
                      void director.install();
                      close();
                    }
                  }}
                >
                  Rimuovi pacchetto
                </button>
              </details>
            </>
          )}
        </>
      )}
    </div>
  );
}
