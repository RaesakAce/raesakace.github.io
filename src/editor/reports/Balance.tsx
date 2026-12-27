import type { Review } from "../data/review";
import { useState } from "react";
import { Plus } from "lucide-react";
import { categories, kinds, type Category, type Kind } from "../../quiz/model";

import { typeName } from "../../quiz/kinds";
import { type Project } from "../data/project";
import { KindIcon, Modal } from "../widgets";

type Props = { project: Project; report: Review; close: () => void };
type Cell = { category: Category; kind: Kind };
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export function Balance({
  project,
  report,
  close,
  goal,
  select,
}: {
  goal: (n: number) => void;
  select: (cell: Cell, add: boolean) => void;
} & Props) {
  const [cell, choose] = useState<Cell>();
  const [target, setTarget] = useState(String(project.goal));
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
            onBlur={() => setTarget(String(project.goal))}
            onChange={(e) => {
              setTarget(e.target.value);
              const n = e.target.valueAsNumber;
              if (Number.isInteger(n) && n >= 1 && n <= 50) goal(n);
            }}
          />
        </label>
        <b>
          {matrix.flat().filter((n) => n >= project.goal).length} /{" "}
          {categories.length * kinds.length} complete
        </b>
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
                  {category === "Lungometraggi animati"
                    ? "Lungom. animati"
                    : category}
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
                        n === 0 ? "red" : n >= project.goal ? "mint" : "yellow"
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
