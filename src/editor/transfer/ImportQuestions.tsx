import { useEffect, useState } from "react";
import { ChevronRight, FolderOpen, Upload } from "lucide-react";
import { readPack } from "../../quiz/import";
import { fromPack, type Draft, type Project } from "../data/project";
import { catalog, loadProject, type Summary } from "../data/storage";
import type { Review } from "../data/review";
import { Modal } from "../widgets";
import { Selection } from "./Selection";

type Source = { project: Project; issues: string[] };
type Props = {
  destination: Project;
  report: Review;
  close: () => void;
  add: (rows: Draft[]) => void;
};

export function ImportQuestions({ destination, report, close, add }: Props) {
  const [source, setSource] = useState<Source>();
  return (
    <Modal title="Importa domande" wide={!!source} close={close}>
      {source ? (
        <Selection
          source={source.project}
          issues={source.issues}
          destination={destination}
          report={report}
          back={() => setSource(undefined)}
          add={add}
        />
      ) : (
        <ChooseSource destination={destination} open={setSource} />
      )}
    </Modal>
  );
}

function ChooseSource({
  destination,
  open,
}: {
  destination: Project;
  open: (source: Source) => void;
}) {
  const [items, setItems] = useState<Summary[]>();
  const [reading, progress] = useState("");
  const [error, warn] = useState("");
  useEffect(() => {
    catalog()
      .then((list) =>
        setItems(list.filter((item) => item.id !== destination.id)),
      )
      .catch(() => warn("Archivio non disponibile. Puoi scegliere un file."));
  }, [destination.id]);

  async function select(input: File | string) {
    progress("Apertura pacchetto…");
    warn("");
    try {
      if (typeof input === "string") {
        open({ project: await loadProject(input), issues: [] });
      } else {
        // Read a file directly without adding a temporary project to the library.
        const { pack, issues } = await readPack(input, progress);
        open({ project: fromPack(pack), issues });
      }
    } catch (e) {
      warn(
        e instanceof SyntaxError
          ? "JSON non valido."
          : (e as Error).message || "Pacchetto non leggibile.",
      );
    } finally {
      progress("");
    }
  }
  return (
    <div className="transfer-source">
      <p>
        Scegli da dove copiare le domande in{" "}
        <b>{destination.title || "Senza titolo"}</b>. Il pacchetto di origine
        resterà invariato.
      </p>
      <label className="btn white file-picker">
        <Upload />
        Scegli ZIP o JSON
        <input
          aria-label="Scegli ZIP o JSON"
          type="file"
          accept=".zip,.json,application/zip,application/json"
          disabled={!!reading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void select(file);
          }}
        />
      </label>
      {reading && <p role="status">{reading}</p>}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <h3>Altri pacchetti in questo browser</h3>
      {items?.length === 0 && (
        <p className="note">Non ci sono altri pacchetti salvati.</p>
      )}
      {items?.map((item) => (
        <button
          key={item.id}
          disabled={!!reading || !item.count}
          onClick={() => select(item.id)}
        >
          <FolderOpen />
          <span className="grow">
            {item.title || "Senza titolo"}
            <small>
              {item.count} domande ·{" "}
              {new Date(item.updated).toLocaleString("it-IT", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </small>
          </span>
          <ChevronRight size={18} />
        </button>
      ))}
    </div>
  );
}
