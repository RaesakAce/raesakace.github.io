import { Flag } from "lucide-react";
import { useState } from "react";
import type { Director } from "../../quiz/director";
import { flaggedZip, flagList } from "../../quiz/flags";
import { download } from "../../editor/data/export";
export function FlagQuestion({ director }: { director: Director }) {
  const q = director.current!;
  const flag = director.progress?.flags?.find((f) => f.id === q.id);
  const [note, setNote] = useState<string>();
  if (note === undefined)
    return (
      <button
        className="flag-question"
        aria-pressed={!!flag}
        onClick={() => setNote(flag?.note ?? "")}
      >
        <Flag size={16} />
        {flag ? "Segnalata · Modifica" : "Segnala domanda"}
      </button>
    );
  return (
    <div className="flag-form">
      <label>
        Nota privata per la revisione
        <textarea
          autoFocus
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <div>
        <button onClick={() => setNote(undefined)}>Annulla</button>
        {flag && (
          <button
            onClick={() => {
              director.flag(q.id);
              setNote(undefined);
            }}
          >
            Rimuovi
          </button>
        )}
        <button
          onClick={() => {
            director.flag(q.id, note);
            setNote(undefined);
          }}
        >
          Salva segnalazione
        </button>
      </div>
    </div>
  );
}
export function ExportFlags({ director }: { director: Director }) {
  const flags = director.progress?.flags ?? [];
  const pack = director.pack!;
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  if (!flags.length) return null;
  const title = "Da rivedere - " + pack.titolo.slice(0, 70);
  return (
    <>
      <p className="note">
        Lo ZIP contiene le domande segnalate, le immagini e le note per
        l’editor. Salva prima di cambiare pacchetto.
      </p>
      <button
        className="btn mint"
        disabled={busy}
        onClick={async () => {
          wait(true);
          warn("");
          try {
            download(title, await flaggedZip(pack, flags));
          } catch (e) {
            warn((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        {busy ? "Preparazione…" : "Esporta segnalate in ZIP"}
      </button>
      <button
        className="plain"
        onClick={() => download(title, flagList(pack, flags), ".txt")}
      >
        Scarica elenco in testo
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
