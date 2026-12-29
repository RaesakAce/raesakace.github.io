import { roll, type Game } from "../game";
import type { TurnRequest } from "../network/protocol";
import type { Director } from "../quiz/director";
import { availableCategories, chooseCategory, rollType } from "../quiz/draw";
import { themeName } from "../quiz/themes";

function canSetUp(game: Game, director: Director) {
  return (
    !!game.turn &&
    !game.open &&
    !game.countdown &&
    !game.slide &&
    !director.active &&
    (!director.progress || !!director.pack)
  );
}

// Only category names leave the host. Even a private preview (including a
// song with no slide) must withdraw the controls until the question ends.
export function syncTurnChoices(game: Game, director: Director) {
  const next = canSetUp(game, director)
    ? availableCategories(director.pack ? director.remaining : undefined)
    : undefined;
  const previous = game.turnCategories;
  if (
    previous === next ||
    (previous &&
      next &&
      previous.length === next.length &&
      previous.every((category, i) => category === next[i]))
  )
    return false;
  if (next) game.turnCategories = next;
  else delete game.turnCategories;
  return true;
}

export function applyTurnRequest(
  game: Game,
  director: Director,
  player: string,
  request: TurnRequest,
) {
  // Trust only the admitted channel. A duplicate or delayed tap cannot
  // re-roll a die or overwrite a more recent choice by the presenter.
  if (
    game.turn !== player ||
    request.rev !== game.rev ||
    director.busy ||
    !canSetUp(game, director)
  )
    return false;
  const remaining = director.pack ? director.remaining : undefined;
  switch (request.action) {
    case "category": {
      const theme = themeName(request.category);
      if (!theme || !game.turnCategories?.includes(theme)) return false;
      chooseCategory(game, remaining, theme);
      break;
    }
    case "mode":
      roll(game);
      break;
    case "kind":
      rollType(game, remaining);
      break;
  }
  if (game.rev === request.rev) return false;
  const name = game.players.find((p) => p.id === player)?.name;
  game.history[0].text += " · " + name;
  return true;
}
