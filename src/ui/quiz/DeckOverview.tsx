import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { categories, kinds } from "../../quiz/model";
import type { Director } from "../../quiz/director";
import { typeName } from "../../quiz/kinds";
import { subject } from "../../quiz/flags";
import { kindIcons } from "./kindIcons";
import { ExportFlags } from "./Flags";

export type View = "Mazzo" | "Usate" | "Segnalate";
type Props = { director: Director; close: () => void };

function Matrix({ director, close }: Props) {
  const remaining = director.remaining;
  return (
    <>
      <p className="note">
        Tocca un numero per estrarre una domanda in privato.
      </p>
      <div className="deck-grid">
        <span />
        {kinds.map((k, i) => {
          const Icon = kindIcons[k];
          return (
            <b key={k} title={typeName(k)}>
              <Icon size={17} />
              {["Quiz", "Brani", "Dove", "Chi"][i]}
            </b>
          );
        })}
        {categories.map((c) => (
          <div key={c}>
            <b>{c}</b>
            {kinds.map((k) => {
              const count = remaining.filter(
                (q) => q.tipo === k && q.categoria === c,
              ).length;
              return (
                <button
                  key={k}
                  disabled={!count || director.disabled}
                  aria-label={[c, typeName(k), count].join(" · ")}
                  onClick={() => {
                    director.extract(c, k);
                    close();
                  }}
                >
                  {count}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
}

export function DeckOverview({
  director,
  close,
  view,
  back,
}: Props & { view: View; back: () => void }) {
  const [search, setSearch] = useState("");
  const deck = director.progress!;
  const byId = new Map(director.pack!.domande.map((q) => [q.id, q]));
  const flagged = view === "Segnalate";
  const entries = flagged
    ? (deck.flags ?? [])
    : deck.used.map((id) => ({ id, note: "" }));
  const rows = entries
    .slice()
    .reverse()
    .filter((f) => {
      const q = byId.get(f.id);
      return (
        q &&
        [q.categoria, typeName(q.tipo), subject(q), q.opera, f.note]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      );
    });
  return (
    <>
      <button className="deck-back" onClick={back}>
        <ArrowLeft size={17} /> Torna alle estrazioni
      </button>
      <h3>{view}</h3>
      {view === "Mazzo" ? (
        <Matrix director={director} close={close} />
      ) : (
        <>
          {flagged && <ExportFlags director={director} />}
          {!!entries.length && (
            <input
              className="deck-search"
              placeholder="Cerca nelle domande…"
              type="search"
              aria-label="Cerca nelle domande"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          )}
          {!rows.length && <p className="note">Nessuna domanda.</p>}
          {rows.map((f) => {
            const q = byId.get(f.id)!;
            return (
              <div key={f.id} className="deck-row">
                <small>
                  {q.categoria} · {typeName(q.tipo)}
                </small>
                <strong>{subject(q)}</strong>
                {f.note && <p>{f.note}</p>}
                {flagged ? (
                  <button
                    onClick={() => {
                      if (confirm("Rimuovere la segnalazione?"))
                        director.flag(q.id);
                    }}
                  >
                    Rimuovi segnalazione
                  </button>
                ) : (
                  <button
                    disabled={director.disabled}
                    onClick={() => director.restoreUsed(q.id)}
                  >
                    Rimetti nel mazzo
                  </button>
                )}
              </div>
            );
          })}
        </>
      )}
    </>
  );
}
