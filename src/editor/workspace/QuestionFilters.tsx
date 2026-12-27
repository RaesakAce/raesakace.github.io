import { Search } from "lucide-react";
import { Selectors } from "../widgets";
import type { Filter } from "./filters";

export function QuestionFilters({
  filter,
  filterBy,
}: {
  filter: Filter;
  filterBy: (update: Partial<Filter>) => void;
}) {
  const { category, kind, search } = filter;
  return (
    <>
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
    </>
  );
}
