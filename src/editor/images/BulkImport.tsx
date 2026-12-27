import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { Category, Kind } from "../../quiz/model";
import { blank, type Draft } from "../data/project";
import { Modal, Selectors } from "../widgets";
import { convertPhoto, ImageDrop } from "./ImageDrop";

export function BulkImport({
  category,
  kind,
  add,
  close,
}: {
  category: Category;
  kind: Kind;
  add: (rows: Draft[]) => void;
  close: () => void;
}) {
  const [cat, setCat] = useState(category);
  const [type, setType] = useState<Kind>(
    kind === "luogo" ? kind : "personaggio",
  );
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [ready, setReady] = useState<Draft[]>([]);
  async function process() {
    const rows: Draft[] = [],
      errors: string[] = [];
    // Decode one file at a time to keep the tablet's memory bounded.
    for (const [i, file] of files.entries()) {
      setProgress("Immagine " + (i + 1) + " di " + files.length);
      try {
        rows.push({ ...blank(cat, type), photo: await convertPhoto(file) });
      } catch (e) {
        errors.push(file.name + " · " + (e as Error).message);
      }
    }
    setProgress("");
    if (!errors.length) {
      add(rows);
      return;
    }
    setIssues(errors);
    setReady(rows);
    setFiles([]);
  }
  return (
    <Modal title="Importa immagini" close={close} locked={!!progress}>
      {progress ? (
        <p role="status">{progress}</p>
      ) : (
        <>
          {issues.length > 0 && (
            <div role="alert" className="ed-issues">
              {issues.map((m, i) => (
                <p key={i}>{m}</p>
              ))}
            </div>
          )}
          {ready.length ? (
            <button className="btn yellow" onClick={() => add(ready)}>
              Usa le {ready.length} immagini valide
            </button>
          ) : (
            <>
              <p>
                Per ogni foto otterrai una bozza da completare con la risposta.
              </p>
              <Selectors
                category={cat}
                kind={type}
                onCategory={setCat}
                onKind={setType}
                pictures
              />
              <ImageDrop
                multiple
                accept={(batch) => {
                  setIssues([]);
                  setFiles([...files, ...batch]);
                }}
              />
              {files.length > 0 && (
                <div className="ed-issues">
                  {files.map((file, i) => (
                    <div className="between" key={i}>
                      <span>{file.name}</span>
                      <button
                        aria-label={"Escludi " + file.name}
                        onClick={() =>
                          setFiles(files.filter((_, j) => i !== j))
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <button
                className="btn yellow"
                disabled={!files.length}
                onClick={() => void process()}
              >
                {files.length
                  ? "Crea bozze (" + files.length + ")"
                  : "Crea bozze"}
              </button>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
