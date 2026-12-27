import { useEffect, useRef, type ReactNode } from "react";
import { BookOpen, Music, MapPin, ScanFace, X } from "lucide-react";
import { categories, kinds, type Category, type Kind } from "../quiz/model";
import { typeName } from "./project";

export function Modal({
  title,
  close,
  children,
  wide = false,
  locked = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
  locked?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={"card ed-dialog" + (wide ? " wide" : "")}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
    >
      <div className="between ed-heading">
        <h2>{title}</h2>
        <button
          className="square"
          aria-label="Chiudi"
          disabled={locked}
          onClick={close}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function KindIcon({ kind }: { kind: Kind }) {
  const Icon = [BookOpen, Music, MapPin, ScanFace][kinds.indexOf(kind)];
  return (
    <span className={"kind-icon " + kind} title={typeName(kind)}>
      <Icon size={18} />
    </span>
  );
}

export function Selectors({
  category,
  kind,
  onCategory,
  onKind,
  filter = false,
  pictures = false,
}: {
  category: Category | "";
  kind: Kind | "";
  onCategory: (c: Category) => void;
  onKind: (k: Kind) => void;
  filter?: boolean;
  pictures?: boolean;
}) {
  return (
    <div className="ed-pair">
      <label>
        {filter ? "Filtra categoria" : "Categoria"}
        <select
          value={category}
          onChange={(e) => onCategory(e.target.value as Category)}
        >
          {filter && <option value="">Tutte le categorie</option>}
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        {filter ? "Filtra tipo" : "Tipo di quiz"}
        <select value={kind} onChange={(e) => onKind(e.target.value as Kind)}>
          {filter && <option value="">Tutti i tipi</option>}
          {kinds
            .filter((k) => !pictures || k === "luogo" || k === "personaggio")
            .map((k) => (
              <option value={k} key={k}>
                {typeName(k)}
              </option>
            ))}
        </select>
      </label>
    </div>
  );
}
