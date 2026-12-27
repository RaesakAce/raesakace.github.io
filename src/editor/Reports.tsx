import { useState } from "react";
import { Download, Plus } from "lucide-react";
import { categories, kinds, type Category, type Kind } from "../quiz/model";
import { planExport, makeZip, download } from "./export";
import { typeName, type Project, type Review } from "./project";
import { KindIcon, Modal } from "./widgets";

type Props = { p: Project; report: Review; close: () => void };
type Cell = { category: Category; kind: Kind };
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export function Balance({
  p,
  report,
  close,
  goal,
  select,
}: {
  goal: (n: number) => void;
  select: (cell: Cell, add: boolean) => void;
} & Props) {
  const [cell, choose] = useState<Cell>();
  const [target, setTarget] = useState(String(p.goal));
  const { matrix } = report;
  return (
    <Modal title="Bilanciamento" close={close} wide>
      <div className="between ed-target">
        <label>
          Obiettivo per combinazione
          <input
            type="number"
            value={target}
            min={1}
            max={50}
            onBlur={() => setTarget(String(p.goal))}
            onChange={(e) => {
              setTarget(e.target.value);
              const n = e.target.valueAsNumber;
              if (Number.isInteger(n) && n >= 1 && n <= 50) goal(n);
            }}
          />
        </label>
        <b>{matrix.flat().filter((n) => n >= p.goal).length} / 20 complete</b>
      </div>
      <p className="note">
        Contano solo le domande pronte. Seleziona una cella per vedere le
        domande o aggiungerne una.
      </p>
      <table className="ed-matrix">
        <thead>
          <tr>
            <th>Categoria</th>
            {kinds.map((k) => (
              <th key={k}>
                <KindIcon kind={k} />
                <span>{typeName(k)}</span>
              </th>
            ))}
            <th>Tot.</th>
          </tr>
        </thead>
        <tbody>
          {categories.map((category, i) => (
            <tr key={category}>
              <th>
                <span className="long-name">{category}</span>
                <span className="short-name">
                  {
                    [
                      "Anime e Manga",
                      "Cultura Pop",
                      "Lungom. animati",
                      "Videogiochi",
                      "Serie TV",
                    ][i]
                  }
                </span>
              </th>
              {kinds.map((kind, j) => {
                const n = matrix[i][j];
                return (
                  <td key={kind}>
                    <button
                      aria-label={category + " · " + typeName(kind) + " · " + n}
                      aria-pressed={
                        cell?.category === category && cell.kind === kind
                      }
                      className={
                        n === 0 ? "red" : n >= p.goal ? "mint" : "yellow"
                      }
                      onClick={() => choose({ category, kind })}
                    >
                      {n}
                    </button>
                  </td>
                );
              })}
              <td>{sum(matrix[i])}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Totale</th>
            {kinds.map((k) => (
              <td key={k}>{sum(matrix.map((row) => row[kinds.indexOf(k)]))}</td>
            ))}
            <td>{report.valid.length}</td>
          </tr>
        </tfoot>
      </table>
      <div className="ed-legend">
        <span>Vuota</span>
        <span>Da completare</span>
        <span>Completa</span>
      </div>
      {cell && (
        <div className="cell-actions">
          <p>
            <b>
              {cell.category} · {typeName(cell.kind)}
            </b>
          </p>
          <div className="ed-actions">
            <button className="btn white" onClick={() => select(cell, false)}>
              Vedi domande
            </button>
            <button className="btn yellow" onClick={() => select(cell, true)}>
              <Plus />
              Aggiungi domanda
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function ExportPanel({
  p,
  report,
  close,
  edit,
  balance,
}: Props & { edit: (id: string) => void; balance: () => void }) {
  const [busy, setBusy] = useState(false);
  const [warning, warn] = useState("");
  const { valid, photos, errors, duplicates, matrix } = report;
  const { size, error } = planExport(p.title, report);
  const empty = matrix.flat().filter((n) => !n).length;
  async function save() {
    setBusy(true);
    warn("");
    try {
      const blob = await makeZip(p.title, report);
      download(p.title, blob);
      close();
    } catch (e) {
      warn((e as Error).message || "Esportazione non riuscita.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Esporta ZIP" close={close} locked={busy}>
      <div className="pack-report">
        <h3>{p.title || "Senza titolo"}</h3>
        {valid.length} di {p.rows.length} domande pronte · {photos.size}{" "}
        immagini
        <div>
          Dimensione stimata ·{" "}
          {size < 1024 ** 2
            ? Math.ceil(size / 1024) + " KiB"
            : (size / 1024 ** 2).toFixed(1) + " MiB"}
        </div>
      </div>
      {errors.size > 0 && (
        <>
          <strong>Bozze escluse ({errors.size})</strong>
          <p className="note">
            Restano nell’editor. Selezionale per completarle.
          </p>
          <div className="ed-issues">
            {p.rows.map(
              (d, i) =>
                errors.has(d.id) && (
                  <button key={d.id} disabled={busy} onClick={() => edit(d.id)}>
                    #{i + 1} · {errors.get(d.id)}
                  </button>
                ),
            )}
          </div>
        </>
      )}
      {duplicates.length > 0 && (
        <details>
          <summary>Possibili doppioni ({duplicates.length})</summary>
          <div className="ed-issues">
            {duplicates.map((v) => (
              <p key={v}>{v}</p>
            ))}
          </div>
        </details>
      )}
      {empty > 0 && (
        <button className="plain" disabled={busy} onClick={balance}>
          {empty} combinazioni vuote · Vedi matrice
        </button>
      )}
      {(error || warning) && (
        <p className="alert" role="alert">
          {error || warning}
        </p>
      )}
      <button className="btn mint" disabled={!!error || busy} onClick={save}>
        <Download />
        {busy
          ? "Creazione ZIP…"
          : errors.size
            ? "Esporta solo le pronte (" + valid.length + ")"
            : "Scarica ZIP"}
      </button>
    </Modal>
  );
}
