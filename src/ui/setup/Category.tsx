import {
  BookOpen,
  Clapperboard,
  Gamepad2,
  Star,
  Tv,
  ChevronDown,
  Layers,
} from "lucide-react";
import type { Category } from "../../quiz/model";
import type { Live } from "../../session/live";
import { pool } from "../../quiz/draw";

const icons = {
  "Anime e Manga": BookOpen,
  "Cultura Pop": Star,
  "Lungometraggi animati": Clapperboard,
  Videogiochi: Gamepad2,
  "Serie TV": Tv,
};

export function CategoryName({ category }: { category?: Category }) {
  const Icon = category ? icons[category] : Layers;
  return (
    <span className="category-name" data-category={category}>
      <Icon size={20} />
      {category || "Scegli categoria"}
    </span>
  );
}
export function CategoryButton({
  live,
  open,
}: {
  live: Live;
  open: () => void;
}) {
  const { director, game } = live;
  const category = game.category;
  const remaining = director.pack
    ? pool(director.remaining, category)?.length
    : undefined;
  if (director.current)
    return (
      <div className="active-category">
        <CategoryName category={director.current.categoria} />
      </div>
    );
  return (
    <button
      aria-label="Scegli categoria"
      className="category-button"
      disabled={director.disabled}
      onClick={open}
    >
      <span className="grow">
        {category && <small className="dice-label">Categoria</small>}
        <CategoryName category={category} />
      </span>
      {remaining !== undefined && (
        <b>{remaining === 1 ? "1 rimasta" : remaining + " rimaste"}</b>
      )}
      <ChevronDown size={20} />
    </button>
  );
}
