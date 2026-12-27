import { useMemo, useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Check,
  ChartNoAxesColumn,
  Download,
  Images,
  List,
  Plus,
  Search,
  Undo2,
} from "lucide-react";
import { uid } from "../game";
import { categories, kinds, type Category, type Kind } from "../quiz/model";
import { Logo } from "../ui/Logo";
import {
  blank,
  inspect,
  label,
  review,
  searchable,
  type Draft,
  type Project,
} from "./project";
import { KindIcon, Selectors } from "./widgets";
import { useProject } from "./useProject";
import { QuestionForm } from "./QuestionForm";
import { Bulk } from "./Pictures";
import { Simulation } from "./Simulation";
import { Balance, ExportPanel } from "./Reports";

type Filter = {
  category: Category | "";
  kind: Kind | "";
  search: string;
  drafts: boolean;
};
const all: Filter = { category: "", kind: "", search: "", drafts: false };
function matches(d: Draft, f: Filter, errors: Map<string, string>) {
  return (
    (!f.category || d.categoria === f.category) &&
    (!f.kind || d.tipo === f.kind) &&
    (!f.drafts || errors.has(d.id)) &&
    (!f.search.trim() || searchable(d).includes(f.search.trim().toLowerCase()))
  );
}
type Panel = "balance" | "export" | "preview" | "bulk" | "";
export function Workspace({
  initial,
  fresh,
  back,
}: {
  initial: Project;
  fresh: boolean;
  back: () => void;
}) {
  const { p, change, saving, error, flush } = useProject(initial, fresh);
  const report = useMemo(() => review(p.rows), [p.rows]);
  const [selected, setSelected] = useState(initial.rows[0]?.id);
  const [editing, setEditing] = useState(false);
  const [filter, setFilter] = useState(all);
  const [panel, show] = useState<Panel>("");
  const [deleted, setDeleted] = useState<{ draft: Draft; index: number }>();
  const list = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLDivElement>(null);
  const index = p.rows.findIndex((q) => q.id === selected);
  const draft = p.rows[index];
  const preview = panel === "preview" && draft ? inspect(draft).q : undefined;
  const { category, kind, search, drafts } = filter;
  const visible = p.rows.filter((d) => matches(d, filter, report.errors));
  const baseCategory = category || draft?.categoria || categories[0],
    baseKind = kind || draft?.tipo || "multipla";
  function close() {
    show("");
  }
  function pick(id: string, edit = true) {
    setSelected(id);
    setEditing(edit);
    close();
  }
  useEffect(() => {
    const item = list.current?.querySelector<HTMLElement>(
      "[aria-current=true]",
    );
    if (item && list.current) {
      const area = list.current;
      if (
        item.offsetTop < area.scrollTop ||
        item.offsetTop + item.offsetHeight > area.scrollTop + area.clientHeight
      )
        area.scrollTop = item.offsetTop - area.clientHeight / 2;
    }
    if (editing && form.current && form.current.getBoundingClientRect().top < 0)
      form.current.scrollIntoView({ block: "start" });
  }, [selected, editing]);
  function append(rows: Draft[], scope: Filter = all) {
    change({ rows: [...p.rows, ...rows] });
    setFilter(scope);
    pick(rows[0].id);
  }
  function add() {
    append([blank(baseCategory, baseKind)], { ...all, category, kind });
  }
  function patch(update: Partial<Draft>) {
    change({
      rows: p.rows.map((q) => (q.id === selected ? { ...q, ...update } : q)),
    });
  }
  function remove() {
    setDeleted({ draft, index });
    const rows = p.rows.filter((q) => q.id !== selected);
    change({ rows });
    const next = visible.filter((q) => q.id !== selected);
    pick(next[Math.max(0, visible.indexOf(draft) - 1)]?.id ?? "", false);
  }
  function undo() {
    if (!deleted) return;
    const rows = [...p.rows];
    rows.splice(deleted.index, 0, deleted.draft);
    change({ rows });
    setDeleted(undefined);
    setFilter(all);
    pick(deleted.draft.id);
  }
  function filterBy(update: Partial<Filter>) {
    const next = { ...filter, ...update };
    setFilter(next);
    const first = p.rows.find((q) => matches(q, next, report.errors));
    pick(first?.id ?? "", false);
  }
  function leave() {
    if (
      error &&
      !confirm("Le modifiche non salvate andranno perse. Uscire comunque?")
    )
      return;
    back();
  }
  const bulk = (
    <button className="btn white" onClick={() => show("bulk")}>
      <Images />
      Importa immagini
    </button>
  );
  const newButton = (
    <button className="btn yellow" onClick={add}>
      <Plus />
      Nuova domanda
    </button>
  );
  return (
    <main className="editor studio">
      <div className="ed-brand between">
        <Logo />
        <button className="ed-link" onClick={leave} disabled={saving}>
          <ArrowLeft size={18} /> I miei pacchetti
        </button>
      </div>
      <div className="ed-toolbar">
        <div className="grow">
          <input
            aria-label="Nome del pacchetto"
            placeholder="Nome del pacchetto"
            value={p.title}
            onChange={(e) => change({ title: e.target.value })}
            maxLength={2000}
          />
          <small role="status">
            {error ? (
              "Salvataggio non riuscito"
            ) : saving ? (
              "Salvataggio…"
            ) : (
              <>
                <Check size={15} /> Salvato in questo browser
              </>
            )}
          </small>
        </div>
        <div className="ed-actions">
          <button className="btn white" onClick={() => show("balance")}>
            <ChartNoAxesColumn />
            Bilanciamento
          </button>
          <button className="btn ink" onClick={() => show("export")}>
            <Download />
            Esporta ZIP
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="alert">
          {error} <button onClick={flush}>Riprova</button>
        </p>
      )}
      {deleted && (
        <div className="ed-undo between" role="status">
          <span>Eliminata · {label(deleted.draft)}</span>
          <button onClick={undo}>
            <Undo2 size={17} />
            Annulla
          </button>
          <button
            aria-label="Nascondi avviso"
            onClick={() => setDeleted(undefined)}
          >
            ×
          </button>
        </div>
      )}
      <div className={"ed-layout" + (editing && draft ? " editing-row" : "")}>
        <aside className="card ed-sidebar">
          <div className="between">
            <h2>
              Domande <span>{p.rows.length}</span>
            </h2>
            <button
              className="draft-toggle"
              aria-pressed={drafts}
              onClick={() => filterBy({ drafts: !drafts })}
            >
              Bozze · {report.errors.size}
            </button>
          </div>
          {newButton}
          {bulk}
          <label className="ed-search">
            <Search size={18} />
            <input
              aria-label="Cerca domande"
              type="search"
              placeholder="Cerca nelle domande…"
              value={search}
              onChange={(e) => filterBy({ search: e.target.value })}
            />
          </label>
          <Selectors
            filter
            category={category}
            kind={kind}
            onCategory={(c) => filterBy({ category: c })}
            onKind={(k) => filterBy({ kind: k })}
          />
          {(category || kind || search || drafts) && (
            <button className="reset-filter" onClick={() => filterBy(all)}>
              Azzera filtri · {visible.length} risultati
            </button>
          )}
          <div className="ed-list" ref={list}>
            {!visible.length && (
              <p className="note">
                {p.rows.length
                  ? "Nessuna domanda con questi filtri."
                  : "Il mazzo è vuoto."}
              </p>
            )}
            {visible.map((q) => (
              <button
                key={q.id}
                aria-current={q.id === selected}
                onClick={() => pick(q.id)}
              >
                <KindIcon kind={q.tipo} />
                <div className="grow">
                  <b>{label(q)}</b>
                  <small>{q.categoria}</small>
                </div>
                {report.errors.has(q.id) && (
                  <small className="draft-flag">Bozza</small>
                )}
              </button>
            ))}
          </div>
        </aside>
        <div className="ed-main" ref={form}>
          {draft ? (
            <>
              <button
                className="show-list ed-link"
                onClick={() => setEditing(false)}
              >
                <List size={18} />
                Elenco domande
              </button>
              <QuestionForm
                key={draft.id}
                draft={draft}
                index={index}
                patch={patch}
                remove={remove}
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
                {p.rows.length
                  ? "Aggiungi una domanda"
                  : "Comincia il tuo mazzo"}
              </h2>
              <p>
                {p.rows.length
                  ? "Puoi cambiare i filtri o creare una nuova domanda."
                  : "Scrivi la prima domanda oppure importa più foto per creare le bozze."}
              </p>
            </section>
          )}
        </div>
      </div>
      {panel === "bulk" && (
        <Bulk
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
          p={p}
          report={report}
          close={close}
          goal={(goal) => change({ goal })}
          select={(cell, create) => {
            if (create)
              append([blank(cell.category, cell.kind)], { ...all, ...cell });
            else filterBy({ ...all, ...cell });
          }}
        />
      )}
      {panel === "export" && (
        <ExportPanel
          p={p}
          report={report}
          close={close}
          edit={(id) => {
            setFilter(all);
            pick(id);
          }}
          balance={() => show("balance")}
        />
      )}
      {preview && (
        <Simulation question={preview} file={draft.photo?.blob} close={close} />
      )}
    </main>
  );
}
