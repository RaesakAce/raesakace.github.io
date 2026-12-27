import { maxQuestions } from "../../quiz/model";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, FolderInput } from "lucide-react";
import { typeName } from "../../quiz/kinds";
import { label, type Draft, type Project } from "../data/project";
import { review, type Review } from "../data/review";
import {
  copySelection,
  possibleDuplicates,
  setChecked,
} from "../data/transfer";
import { all, matches, type Filter } from "../workspace/filters";
import { QuestionFilters } from "../workspace/QuestionFilters";
import { KindIcon } from "../widgets";

type Props = {
  source: Project;
  destination: Project;
  issues: string[];
  report: Review;
  back: () => void;
  add: (rows: Draft[]) => void;
};
export function Selection({
  source,
  destination,
  issues,
  report,
  back,
  add,
}: Props) {
  const [filter, setFilter] = useState<Filter>(all);
  const [selected, select] = useState(new Set<string>());
  const [onlySelected, limit] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const incoming = useMemo(() => review(source.rows), [source.rows]);
  const duplicates = useMemo(
    () => possibleDuplicates(incoming, report),
    [incoming, report],
  );
  const visible = source.rows.filter(
    (row) =>
      (!onlySelected || selected.has(row.id)) &&
      matches(row, filter, incoming.errors),
  );
  const allChecked =
    visible.length > 0 && visible.every((row) => selected.has(row.id));
  const repeated = source.rows.filter(
    (row) => selected.has(row.id) && duplicates.has(row.id),
  );
  const draftCount = source.rows.filter(
    (row) => selected.has(row.id) && incoming.errors.has(row.id),
  ).length;
  const ready = report.valid.length + selected.size - draftCount;
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [filter, onlySelected]);
  function toggle(rows: Draft[], checked: boolean) {
    const next = setChecked(selected, rows, checked);
    select(next);
    if (!next.size) limit(false);
  }
  return (
    <div className="transfer">
      <div className="between transfer-title">
        <b>{source.title || "Senza titolo"}</b>
        <button
          onClick={() => {
            if (
              !selected.size ||
              confirm("Cambiare pacchetto e cancellare la selezione?")
            )
              back();
          }}
        >
          <ArrowLeft size={16} />
          Cambia
        </button>
      </div>
      {issues.length > 0 && (
        <details>
          <summary>Domande escluse dal file · {issues.length}</summary>
          <div className="ed-issues">
            {issues.map((message, i) => (
              <p key={i}>{message}</p>
            ))}
          </div>
        </details>
      )}
      {!source.rows.length ? (
        <p>Nessuna domanda disponibile.</p>
      ) : (
        <>
          <div className="transfer-filters">
            <QuestionFilters
              filter={filter}
              filterBy={(patch) => setFilter({ ...filter, ...patch })}
            />
          </div>
          <div className="between transfer-actions">
            <button
              disabled={!visible.length}
              onClick={() => toggle(visible, !allChecked)}
            >
              {allChecked ? "Deseleziona visibili" : "Seleziona visibili"} (
              {visible.length})
            </button>
            <button
              aria-pressed={onlySelected}
              disabled={!selected.size}
              onClick={() => {
                limit(!onlySelected);
                setFilter(all);
              }}
            >
              Solo selezionate
            </button>
            {(onlySelected ||
              filter.search ||
              filter.category ||
              filter.kind) && (
              <button
                onClick={() => {
                  setFilter(all);
                  limit(false);
                }}
              >
                Azzera filtri
              </button>
            )}
          </div>
          <div className="transfer-rows" ref={list}>
            {!visible.length && (
              <p className="note">
                Nessun risultato. Prova a cambiare i filtri.
              </p>
            )}
            {visible.map((row) => (
              <Choice
                key={row.id}
                draft={row}
                error={incoming.errors.get(row.id)}
                duplicate={duplicates.has(row.id)}
                checked={selected.has(row.id)}
                change={(checked) => toggle([row], checked)}
              />
            ))}
          </div>
          {repeated.length > 0 && (
            <div className="transfer-warning">
              Possibili doppioni nel pacchetto di destinazione ·{" "}
              {repeated.length}
              <button onClick={() => toggle(repeated, false)}>
                Deselezionali
              </button>
            </div>
          )}
          {ready > maxQuestions && (
            <p className="alert">
              Con queste domande supererai il limite di {maxQuestions} per lo
              ZIP.
            </p>
          )}
          <div className="transfer-footer">
            <div className="grow" role="status">
              <small>Destinazione</small>
              <strong>{destination.title || "Senza titolo"}</strong>
              <small>
                {destination.rows.length} →{" "}
                {destination.rows.length + selected.size} domande
                {draftCount > 0 && " · Bozze in arrivo " + draftCount}
              </small>
            </div>
            <button
              className="btn mint"
              disabled={!selected.size}
              onClick={() => add(copySelection(source.rows, selected))}
            >
              <FolderInput /> Importa ({selected.size})
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Choice({
  draft,
  checked,
  change,
  duplicate,
  error,
}: {
  draft: Draft;
  checked: boolean;
  change: (value: boolean) => void;
  duplicate: boolean;
  error?: string;
}) {
  const [src, setSrc] = useState("");
  const file =
    (draft.tipo === "personaggio" || draft.tipo === "luogo") &&
    draft.photo?.blob;
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <label className={"transfer-choice" + (checked ? " selected" : "")}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => change(event.target.checked)}
      />
      {src ? (
        <img loading="lazy" src={src} alt="" />
      ) : (
        <KindIcon kind={draft.tipo} />
      )}
      <span className="grow">
        <strong>{label(draft)}</strong>
        <small>
          {draft.categoria} · {typeName(draft.tipo)}
        </small>
        {draft.tipo === "multipla" && draft.options[draft.correct] && (
          <small>Corretta · {draft.options[draft.correct]}</small>
        )}
        {draft.tipo === "canzone" && draft.titolo && draft.risposta && (
          <small>Risposta · {draft.risposta}</small>
        )}
        {draft.opera && <small>{draft.opera}</small>}
        {error && <em>Bozza · {error}</em>}
        {duplicate && <em>Possibile doppione</em>}
      </span>
    </label>
  );
}
