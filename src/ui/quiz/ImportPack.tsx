import { useState } from "react";
import { Upload, Check } from "lucide-react";
import type { Live } from "../../session/live";
import { readPack } from "../../quiz/import";

export function ImportPack({ live, back }: { live: Live; back: () => void }) {
  const director = live.director;
  const [result, setResult] = useState<Awaited<ReturnType<typeof readPack>>>();
  const [reading, setReading] = useState("");
  const [error, setError] = useState("");
  const themeCount = new Set(result?.pack.domande.map((q) => q.tema)).size;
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
              {themeCount === 1 ? "1 tema" : themeCount + " temi"} ·{" "}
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
                  "Sostituire il pacchetto e cancellare domande usate e segnalazioni? I punti restano.",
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
