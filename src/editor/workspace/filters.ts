import type { Category, Kind } from "../../quiz/model";
import { searchable, type Draft } from "../data/project";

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
export function matches(
  draft: Draft,
  filter: Filter,
  errors: Map<string, string>,
) {
  return (
    (!filter.category || draft.categoria === filter.category) &&
    (!filter.kind || draft.tipo === filter.kind) &&
    (!filter.drafts || errors.has(draft.id)) &&
    (!filter.search.trim() ||
      searchable(draft).includes(filter.search.trim().toLowerCase()))
  );
}
