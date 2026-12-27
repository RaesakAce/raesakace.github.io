import { useMemo, useState, useEffect, useRef } from "react";
import { List, Undo2 } from "lucide-react";
import { uid } from "../../game";
import { kinds } from "../../quiz/model";
import { blank, label, type Project } from "../data/project";
import { inspect, review } from "../data/review";
import { KindIcon } from "../widgets";
import { ProjectHeader } from "./ProjectHeader";
import { QuestionList } from "./QuestionList";
import { useDrafts } from "./useDrafts";
import { all } from "./filters";
import { ImportQuestions } from "../transfer/ImportQuestions";
import { useProject } from "../data/useProject";
import { QuestionForm } from "./QuestionForm";
import { BulkImport } from "../images/BulkImport";
import { Simulation } from "../reports/Simulation";
import { Balance } from "../reports/Balance";
import { ExportPanel } from "../reports/ExportPanel";

type Panel = "balance" | "export" | "preview" | "bulk" | "transfer" | "";
export function Workspace({
  initial,
  fresh,
  back,
}: {
  initial: Project;
  fresh: boolean;
  back: () => void;
}) {
  const { project, change, saving, error, flush } = useProject(initial, fresh);
  const report = useMemo(() => review(project.rows), [project.rows]);
  const [panel, show] = useState<Panel>("");
  const close = () => show("");
  const drafts = useDrafts(
    project.rows,
    report.errors,
    (rows) => change({ rows }),
    close,
  );
  const {
    draft,
    index,
    selected,
    editing,
    lastAction,
    append,
    baseCategory,
    baseKind,
  } = drafts;
  const form = useRef<HTMLDivElement>(null);
  const preview = panel === "preview" && draft ? inspect(draft).q : undefined;
  useEffect(() => {
    if (editing && form.current && form.current.getBoundingClientRect().top < 0)
      form.current.scrollIntoView({ block: "start" });
  }, [selected, editing]);
  function leave() {
    if (
      error &&
      !confirm("Le modifiche non salvate andranno perse. Uscire comunque?")
    )
      return;
    back();
  }

  return (
    <main className="editor studio">
      <ProjectHeader
        title={project.title}
        rename={(title) => change({ title })}
        saving={saving}
        error={error}
        retry={flush}
        leave={leave}
        balance={() => show("balance")}
        exportZip={() => show("export")}
      />
      {lastAction && (
        <div className="ed-undo between" role="status">
          <span>
            {lastAction.kind === "delete"
              ? "Eliminata · " + label(lastAction.draft)
              : "Domande importate · " + lastAction.count}
          </span>
          <button onClick={drafts.undo}>
            <Undo2 size={17} />
            Annulla
          </button>
          <button aria-label="Nascondi avviso" onClick={drafts.dismiss}>
            ×
          </button>
        </div>
      )}
      <div className={"ed-layout" + (editing && draft ? " editing-row" : "")}>
        <QuestionList
          count={project.rows.length}
          selected={selected}
          visible={drafts.visible}
          filter={drafts.filter}
          errors={report.errors}
          filterBy={drafts.filterBy}
          pick={drafts.pick}
          add={drafts.add}
          importImages={() => show("bulk")}
          importQuestions={() => show("transfer")}
        />
        <div className="ed-main" ref={form}>
          {draft ? (
            <>
              <button className="show-list ed-link" onClick={drafts.showList}>
                <List size={18} />
                Elenco domande
              </button>
              <QuestionForm
                key={draft.id}
                draft={draft}
                index={index}
                patch={drafts.patch}
                remove={drafts.remove}
                copy={() => append([{ ...draft, id: uid() }])}
                again={() => append([blank(draft.categoria, draft.tipo)])}
                preview={() => show("preview")}
              />
            </>
          ) : (
            <section className="card ed-empty">
              <div className="ed-types">
                {kinds.map((k) => (
                  <KindIcon key={k} kind={k} />
                ))}
              </div>
              <h2>
                {project.rows.length
                  ? "Aggiungi una domanda"
                  : "Comincia il tuo mazzo"}
              </h2>
              <p>
                {project.rows.length
                  ? "Puoi cambiare i filtri o creare una nuova domanda."
                  : "Scrivi la prima domanda oppure importa domande o immagini."}
              </p>
            </section>
          )}
        </div>
      </div>
      {panel === "transfer" && (
        <ImportQuestions
          destination={project}
          report={report}
          close={close}
          add={drafts.importRows}
        />
      )}
      {panel === "bulk" && (
        <BulkImport
          category={baseCategory}
          kind={baseKind}
          close={close}
          add={(rows) =>
            append(rows, {
              ...all,
              category: rows[0].categoria,
              kind: rows[0].tipo,
            })
          }
        />
      )}
      {panel === "balance" && (
        <Balance
          project={project}
          report={report}
          close={close}
          goal={(goal) => change({ goal })}
          select={(cell, create) => {
            if (create)
              append([blank(cell.category, cell.kind)], { ...all, ...cell });
            else drafts.filterBy({ ...all, ...cell });
          }}
        />
      )}
      {panel === "export" && (
        <ExportPanel
          project={project}
          report={report}
          close={close}
          edit={drafts.editById}
          balance={() => show("balance")}
        />
      )}
      {preview && (
        <Simulation question={preview} file={draft.photo?.blob} close={close} />
      )}
    </main>
  );
}
