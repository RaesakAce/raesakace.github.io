import { useState } from "react";
import { categories } from "../../quiz/model";
import { blank, type Draft } from "../data/project";

import { all, matches, type Filter } from "./filters";

type LastAction =
  | { kind: "delete"; draft: Draft; index: number }
  | {
      kind: "import";
      count: number;
      previousId?: string;
      previousFilter: Filter;
      wasEditing: boolean;
    };

// Keep selection by ID. Completing a draft can remove it from the filtered
// list while the presenter is still typing in its form.
export function useDrafts(
  rows: Draft[],
  errors: Map<string, string>,
  replaceRows: (next: Draft[]) => void,
  close: () => void,
) {
  const [selected, setSelected] = useState<string | undefined>(rows[0]?.id);
  const [editing, setEditing] = useState(false);
  const [filter, setFilter] = useState(all);
  const [lastAction, setLastAction] = useState<LastAction>();
  const index = rows.findIndex((q) => q.id === selected);
  const draft = rows[index];
  const { category, kind } = filter;
  const visible = rows.filter((q) => matches(q, filter, errors));
  const baseCategory = category || draft?.categoria || categories[0],
    baseKind = kind || draft?.tipo || "multipla";
  function pick(id: string | undefined, edit = true) {
    setSelected(id);
    setEditing(edit);
    close();
  }

  function append(batch: Draft[], scope: Filter = all) {
    if (!batch.length) return;
    if (lastAction?.kind === "import") setLastAction(undefined);
    replaceRows([...rows, ...batch]);
    setFilter(scope);
    pick(batch[0].id);
  }
  function importRows(batch: Draft[]) {
    if (!batch.length) return;
    append(batch);
    setLastAction({
      kind: "import",
      count: batch.length,
      previousId: selected,
      previousFilter: filter,
      wasEditing: editing,
    });
  }
  function add() {
    append([blank(baseCategory, baseKind)], { ...all, category, kind });
  }
  function patch(update: Partial<Draft>) {
    // Import appends a contiguous batch. Once a row changes, undoing the
    // batch could discard edits, so offer it only until the next row change.
    if (lastAction?.kind === "import") setLastAction(undefined);
    replaceRows(rows.map((q) => (q.id === selected ? { ...q, ...update } : q)));
  }
  function remove() {
    if (!draft) return;
    setLastAction({ kind: "delete", draft, index });
    replaceRows(rows.filter((q) => q.id !== selected));
    // Prefer the preceding visible item, even if a filter hides intermediate rows.
    const position = visible.indexOf(draft);
    const next = visible[position - 1] ?? visible[position + 1];
    pick(next?.id, false);
  }
  function undo() {
    if (!lastAction) return;
    setLastAction(undefined);
    if (lastAction.kind === "import") {
      replaceRows(rows.slice(0, -lastAction.count));
      setFilter(lastAction.previousFilter);
      pick(lastAction.previousId, lastAction.wasEditing);
      return;
    }
    const restored = [...rows];
    restored.splice(lastAction.index, 0, lastAction.draft);
    replaceRows(restored);
    editById(lastAction.draft.id);
  }
  function editById(id: string) {
    setFilter(all);
    pick(id);
  }
  function filterBy(update: Partial<Filter>) {
    const next = { ...filter, ...update };
    setFilter(next);
    pick(rows.find((q) => matches(q, next, errors))?.id, false);
  }
  return {
    draft,
    index,
    selected,
    visible,
    filter,
    filterBy,
    pick,
    editById,
    editing,
    showList: () => setEditing(false),
    append,
    add,
    patch,
    remove,
    lastAction,
    importRows,
    undo,
    dismiss: () => setLastAction(undefined),
    baseCategory,
    baseKind,
  };
}
