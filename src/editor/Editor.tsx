import { useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Copy,
  FolderOpen,
  NotebookPen,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Logo } from "../ui/Logo";
import { useLibrary } from "./useLibrary";
import { Modal } from "./widgets";
import { Workspace } from "./workspace/Workspace";

export function Editor() {
  const {
    items,
    opened,
    busy,
    warning,
    open,
    importFile,
    remove,
    back,
    createProject,
  } = useLibrary();
  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);
  if (opened)
    return (
      <Workspace initial={opened.project} fresh={opened.fresh} back={back} />
    );
  return (
    <main className="editor projects">
      <div className="between ed-brand">
        <Logo />
        <a className="ed-link" href="#">
          <ArrowLeft size={18} /> Torna al gioco
        </a>
      </div>
      <section className="card project-welcome">
        <div className="ed-badge">
          <NotebookPen size={34} />
        </div>
        <div>
          <h1>Editor domande</h1>
          <p>Prepara la serata e porta lo ZIP sul tablet.</p>
        </div>
        <div className="ed-actions">
          <button
            className="btn ink"
            disabled={!!busy}
            onClick={() => setCreating(true)}
          >
            <Plus /> Crea pacchetto
          </button>
          <label className="btn white file-picker">
            <Upload />
            Importa pacchetto
            <input
              aria-label="Importa pacchetto"
              type="file"
              accept=".zip,.json,application/zip,application/json"
              disabled={!!busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void importFile(f);
              }}
            />
          </label>
        </div>
      </section>
      <div className="project-index">
        <h2>
          <FolderOpen /> I miei pacchetti
        </h2>
        <p className="note">
          Salvati in questo browser. Conserva uno ZIP di backup prima di
          cancellare i dati del sito.
        </p>
      </div>
      {busy && <p role="status">{busy}</p>}
      {warning && (
        <p role="alert" className="alert">
          {warning}
        </p>
      )}
      {!items.length && !busy && !warning && (
        <div className="empty-projects">
          Crea il primo pacchetto oppure importa uno ZIP o un JSON.
        </div>
      )}
      {items.map((item) => (
        <section key={item.id} className="card project-row">
          <button
            className="grow"
            disabled={!!busy}
            onClick={() => open(item.id)}
          >
            <div className="grow">
              <strong>{item.title || "Senza titolo"}</strong>
              <small>
                {item.count} domande ·{" "}
                {new Date(item.updated).toLocaleString("it-IT", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </small>
            </div>
            <ChevronRight />
          </button>
          <button
            className="square"
            aria-label={"Duplica " + item.title}
            disabled={!!busy}
            onClick={() => open(item.id, true)}
          >
            <Copy />
          </button>
          <button
            className="square"
            aria-label={"Elimina " + item.title}
            disabled={!!busy}
            onClick={() => remove(item)}
          >
            <Trash2 />
          </button>
        </section>
      ))}
      {creating && (
        <Modal title="Nuovo pacchetto" close={() => setCreating(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return;
              createProject(title.trim());
              setCreating(false);
              setTitle("");
            }}
          >
            <label>
              Nome del pacchetto
              <input
                required
                placeholder="Es. Serata di sabato"
                maxLength={2000}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <button className="btn yellow" disabled={!title.trim()}>
              Crea e apri
            </button>
          </form>
        </Modal>
      )}
    </main>
  );
}
