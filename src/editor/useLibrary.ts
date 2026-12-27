import { useEffect, useState } from "react";
import { readPack } from "../quiz/import";
import { createProject, fromPack, type Project } from "./data/project";
import {
  catalog,
  loadProject,
  removeProject,
  type Summary,
} from "./data/storage";

// Each import or duplication opens a fresh project. Only reopening an existing
// item may update the same record in the local archive.
export function useLibrary() {
  const [items, setItems] = useState<Summary[]>([]);
  const [opened, setOpened] = useState<{ project: Project; fresh: boolean }>();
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
  }
  async function open(id: string, copy = false) {
    setBusy("Apertura pacchetto…");
    warn("");
    try {
      const project = await loadProject(id);
      if (copy)
        start({
          ...createProject(
            (project.title + " · copia").slice(0, 2000),
            project.rows,
          ),
          goal: project.goal,
        });
      else setOpened({ project, fresh: false });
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

  function back() {
    setOpened(undefined);
    void refresh();
  }
  return {
    items,
    opened,
    busy,
    warning,
    open,
    importFile,
    remove,
    back,
    createProject: (name: string) => start(createProject(name)),
  };
}
