import {
  BookOpen,
  Clapperboard,
  Gamepad2,
  Star,
  Tv,
  ChevronDown,
  Layers,
  Shuffle,
  MinusCircle,
} from "lucide-react";
import { categories, type Category } from "../../quiz/model";
import type { Live } from "../../session/live";
import { chooseCategory, pool } from "../../quiz/draw";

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

export function CategoryChoices({
  live,
  close,
}: {
  live: Live;
  close: () => void;
}) {
  const { director, game, guest, turnChoices } = live;
  const remaining = director.pack ? director.remaining : undefined;

  function select(category: Category | "random" | "") {
    if (guest) {
      if (!category || category === "random") return;
      live.requestTurn({ action: "category", category });
    } else {
      if (director.disabled) return;
      chooseCategory(game, remaining, category);
      live.room.publish();
    }
    close();
  }

  return (
    <>
      {categories.map((category) => {
        const count = pool(remaining, category)?.length;
        const disabled = guest
          ? !turnChoices?.includes(category) || live.turnPending
          : count === 0;
        return (
          <button
            key={category}
            aria-pressed={game.category === category}
            disabled={disabled}
            onClick={() => select(category)}
          >
            <CategoryName category={category} />
            {count !== undefined && <b>{count}</b>}
          </button>
        );
      })}
      {!guest && (
        <>
          <button
            className="roll-choice"
            disabled={remaining?.length === 0}
            onClick={() => select("random")}
          >
            <Shuffle /> Categoria casuale
          </button>
          <button onClick={() => select("")}>
            <MinusCircle /> Nessuna categoria
          </button>
        </>
      )}
    </>
  );
}
