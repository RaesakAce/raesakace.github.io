import { useEffect, useRef } from "react";
import { Images, Plus, Search } from "lucide-react";
import { label, type Draft } from "../data/project";
import { KindIcon, Selectors } from "../widgets";
import { all, type Filter } from "./useDrafts";

type Props = {
  count: number;
  selected?: string;
  visible: Draft[];
  filter: Filter;
  errors: Map<string, string>;
  filterBy: (patch: Partial<Filter>) => void;
  pick: (id: string) => void;
  add: () => void;
  importImages: () => void;
};
export function QuestionList({
  count,
  selected,
  visible,
  filter,
  errors,
  filterBy,
  pick,
  add,
  importImages,
}: Props) {
  const { category, kind, search, drafts } = filter;
  const list = useRef<HTMLDivElement>(null);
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
  }, [selected]);
  return (
    <aside className="card ed-sidebar">
      <div className="between">
        <h2>
          Domande <span>{count}</span>
        </h2>
        <button
          className="draft-toggle"
          aria-pressed={drafts}
          onClick={() => filterBy({ drafts: !drafts })}
        >
          Bozze · {errors.size}
        </button>
      </div>
      <button className="btn yellow" onClick={add}>
        <Plus />
        Nuova domanda
      </button>

      <button className="btn white" onClick={importImages}>
        <Images />
        Importa immagini
      </button>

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
            {count ? "Nessuna domanda con questi filtri." : "Il mazzo è vuoto."}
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
            {errors.has(q.id) && <small className="draft-flag">Bozza</small>}
          </button>
        ))}
      </div>
    </aside>
  );
}
