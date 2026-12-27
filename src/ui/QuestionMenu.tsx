import { useState } from "react";
import {
  Shuffle,
  Upload,
  Check,
  BookOpen,
  Music,
  MapPin,
  ScanFace,
} from "lucide-react";
import { readPack } from "../quiz/import";
import { categories, kinds, type Category, type Kind } from "../quiz/model";
import type { Live } from "../live";
import { quizTypes } from "../game";

type Props = { live: Live; close: () => void };
const icons = [BookOpen, Music, MapPin, ScanFace];

function ImportPack({ live, back }: { live: Live; back: () => void }) {
  const director = live.director;
  const [result, setResult] = useState<Awaited<ReturnType<typeof readPack>>>();
  const [reading, setReading] = useState("");
  const [error, setError] = useState("");
  async function open(file: File) {
    setReading("Apertura pacchetto…");
    setError("");
    setResult(undefined);
    try {
      setResult(await readPack(file, setReading));
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? "JSON non valido. Controlla virgole e virgolette."
          : (e as Error).message || "File non leggibile.",
      );
    } finally {
      setReading("");
    }
  }
  return (
    <>
      <p>
        Carica uno ZIP con <b>quiz.json</b> e immagini, oppure il solo JSON per
        le domande di testo. Il pacchetto resta su questo dispositivo.
      </p>
      <label className="btn white file-picker">
        <Upload /> {result ? "Scegli un altro file" : "Scegli ZIP o JSON"}
        <input
          type="file"
          accept=".zip,.json,application/zip,application/json"
          disabled={!!reading || director.busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void open(file);
          }}
        />
      </label>
      {reading && <p role="status">{reading}</p>}
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <div className="pack-report">
            <h3>{result.pack.titolo}</h3>
            <div>
              {result.pack.domande.length} domande valide ·{" "}
              {result.pack.images.size} immagini
            </div>
            <div>
              {new Set(result.pack.domande.map((q) => q.categoria)).size}{" "}
              categorie ·{" "}
              {
                result.pack.domande.filter((q) => q.tipo === "canzone" && q.url)
                  .length
              }{" "}
              link musicali
            </div>
            {result.issues.length > 0 && (
              <details open>
                <summary>{result.issues.length} domande escluse</summary>
                {result.issues.map((m, i) => (
                  <p key={i}>{m}</p>
                ))}
              </details>
            )}
          </div>
          <button
            className="btn mint"
            disabled={!result.pack.domande.length || director.disabled}
            onClick={async () => {
              if (
                director.progress &&
                !confirm(
                  "Sostituire il pacchetto e azzerare le domande usate? I punti restano.",
                )
              )
                return;
              await director.install(result.pack);
              back();
            }}
          >
            <Check />{" "}
            {director.busy
              ? "Salvataggio…"
              : result.issues.length
                ? "Usa le domande valide"
                : "Usa pacchetto"}
          </button>
        </>
      )}
      {director.pack && (
        <button className="plain" onClick={back}>
          Indietro
        </button>
      )}
    </>
  );
}

export function QuestionMenu({ live, close }: Props) {
  const d = live.director;
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState<Category | "">("");
  const remaining = d.remaining;
  const [choice, setKind] = useState<Kind>();
  const die = live.game.quiz?.type;
  const kind =
    choice ??
    (die && kinds[quizTypes.indexOf(die)]) ??
    remaining[0]?.tipo ??
    "multipla";
  const matches = remaining.filter(
    (q) => !category || q.categoria === category,
  );
  const count = matches.filter((q) => q.tipo === kind).length;
  return (
    <div className="library">
      <h2>
        <BookOpen /> Domande
      </h2>
      {!d.pack || loading ? (
        <ImportPack
          live={live}
          back={() => {
            setCategory("");
            setKind(undefined);
            setLoading(false);
          }}
        />
      ) : (
        <>
          <div className="pack-title">
            <b>{d.pack.titolo}</b>
            <span>
              {remaining.length} / {d.pack.domande.length} rimaste
            </span>
          </div>
          {d.warning && <p className="note">{d.warning}</p>}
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
                  onClick={() => setCategory(c)}
                >
                  {c || "Categoria casuale"}
                  <b>{n}</b>
                </button>
              );
            })}
          </div>
          <h3>Tipo di quiz</h3>
          <div className="kinds">
            {kinds.map((k, i) => {
              const Icon = icons[i];
              const n = matches.filter((q) => q.tipo === k).length;
              return (
                <button
                  key={k}
                  aria-pressed={k === kind}
                  onClick={() => setKind(k)}
                  disabled={!n}
                >
                  <Icon size={19} />
                  {quizTypes[i]}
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
            disabled={d.disabled || !count}
            onClick={() => {
              d.select(category, kind);
              close();
            }}
          >
            <Shuffle /> Estrai domanda
          </button>
          <details className="manage">
            <summary>Gestisci pacchetto</summary>
            <button
              className="plain"
              disabled={d.disabled}
              onClick={() => setLoading(true)}
            >
              Cambia pacchetto
            </button>
            <button
              className="plain"
              disabled={d.disabled}
              onClick={() => {
                if (
                  confirm(
                    "Rimettere tutte le domande nel mazzo? I punti restano.",
                  )
                )
                  void d.install(d.pack);
              }}
            >
              Ricomincia il mazzo
            </button>
            <button
              className="plain"
              disabled={d.disabled}
              onClick={() => {
                if (confirm("Rimuovere le domande da questa stanza?")) {
                  void d.install();
                  close();
                }
              }}
            >
              Rimuovi pacchetto
            </button>
          </details>
        </>
      )}
    </div>
  );
}
