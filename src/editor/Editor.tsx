import { useEffect, useState } from "react";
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
import { readPack } from "../quiz/import";
import { createProject, fromPack, type Project } from "./project";
import { catalog, loadProject, removeProject, type Summary } from "./storage";
import { Modal } from "./widgets";
import { Workspace } from "./Workspace";

export function Editor() {
  const [items, setItems] = useState<Summary[]>([]);
  const [opened, setOpened] = useState<{ project: Project; fresh: boolean }>();
  const [title, setTitle] = useState("");
  const [creating, create] = useState(false);
  const [busy, setBusy] = useState("");
  const [warning, warn] = useState("");
  async function refresh() {
    setBusy("Apertura archivio…");
    warn("");
    try {
      setItems(await catalog());
    } catch {
      warn("Archivio locale non disponibile. Esporta lo ZIP prima di uscire.");
    } finally {
      setBusy("");
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  function start(project: Project) {
    setOpened({ project, fresh: true });
    create(false);
    setTitle("");
  }
  async function open(id: string, copy = false) {
    setBusy("Apertura pacchetto…");
    warn("");
    try {
      const p = await loadProject(id);
      if (copy)
        start({
          ...createProject((p.title + " · copia").slice(0, 2000), p.rows),
          goal: p.goal,
        });
      else setOpened({ project: p, fresh: false });
    } catch {
      warn("Non riesco ad aprire il pacchetto. Ricarica l’elenco e riprova.");
    } finally {
      setBusy("");
    }
  }
  async function importFile(file: File) {
    setBusy("Lettura pacchetto…");
    warn("");
    try {
      const { pack, issues } = await readPack(file, setBusy);
      if (issues.length) {
        const summary =
          issues.slice(0, 6).join("\n") + (issues.length > 6 ? "\n…" : "");
        if (!pack.domande.length) {
          warn("Nessuna domanda valida. " + summary);
          return;
        }
        if (
          !confirm(
            issues.length +
              " escluse.\n" +
              summary +
              "\nImportare solo le " +
              pack.domande.length +
              " domande valide?",
          )
        )
          return;
      }
      start(fromPack(pack));
    } catch (e) {
      warn(
        e instanceof SyntaxError
          ? "JSON non valido."
          : (e as Error).message || "File non leggibile.",
      );
    } finally {
      setBusy("");
    }
  }
  async function remove(item: Summary) {
    if (
      !confirm(
        "Eliminare definitivamente “" + item.title + "” da questo browser?",
      )
    )
      return;
    try {
      await removeProject(item);
      await refresh();
    } catch {
      warn("Eliminazione non riuscita. Ricarica l’elenco.");
    }
  }
  if (opened)
    return (
      <Workspace
        initial={opened.project}
        fresh={opened.fresh}
        back={() => {
          setOpened(undefined);
          void refresh();
        }}
      />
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
            onClick={() => create(true)}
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
        <Modal title="Nuovo pacchetto" close={() => create(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (title.trim()) start(createProject(title.trim()));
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
