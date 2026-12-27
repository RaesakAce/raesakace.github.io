import { useState } from "react";
import { categories, type Category, type Kind } from "../../quiz/model";
import { blank, searchable, type Draft } from "../data/project";

export type Filter = {
  category: Category | "";
  kind: Kind | "";
  search: string;
  drafts: boolean;
};
export const all: Filter = {
  category: "",
  kind: "",
  search: "",
  drafts: false,
};
function matches(draft: Draft, filter: Filter, errors: Map<string, string>) {
  return (
    (!filter.category || draft.categoria === filter.category) &&
    (!filter.kind || draft.tipo === filter.kind) &&
    (!filter.drafts || errors.has(draft.id)) &&
    (!filter.search.trim() ||
      searchable(draft).includes(filter.search.trim().toLowerCase()))
  );
}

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
  const [deleted, setDeleted] = useState<{ draft: Draft; index: number }>();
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
    replaceRows([...rows, ...batch]);
    setFilter(scope);
    pick(batch[0].id);
  }
  function add() {
    append([blank(baseCategory, baseKind)], { ...all, category, kind });
  }
  function patch(update: Partial<Draft>) {
    replaceRows(rows.map((q) => (q.id === selected ? { ...q, ...update } : q)));
  }
  function remove() {
    if (!draft) return;
    setDeleted({ draft, index });
    replaceRows(rows.filter((q) => q.id !== selected));
    // Prefer the preceding visible item, even if a filter hides intermediate rows.
    const position = visible.indexOf(draft);
    const next = visible[position - 1] ?? visible[position + 1];
    pick(next?.id, false);
  }
  function undo() {
    if (!deleted) return;
    const restored = [...rows];
    restored.splice(deleted.index, 0, deleted.draft);
    replaceRows(restored);
    setDeleted(undefined);
    editById(deleted.draft.id);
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
    deleted,
    undo,
    dismiss: () => setDeleted(undefined),
    baseCategory,
    baseKind,
  };
}
