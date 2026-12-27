import { historyLimit, type Buzz, type Game, type Entry } from "../game";

export type Update = {
  type: "update";
  rev: number;
  entry: Entry;
} & ({ buzz: Buzz } | { state: Omit<Game, "history"> });

// History is append-only. A buzz changes only the queue and one history row.
export function updateFor(game: Game, buzz?: Buzz): Update {
  const { history, ...state } = game;
  const change = { rev: game.rev, entry: history[0] };
  return buzz
    ? { type: "update", ...change, buzz }
    : { type: "update", ...change, state };
}

export function applyUpdate(game: Game, update: Update): Game | undefined {
  if (update.rev !== game.rev + 1) return;
  const history = [update.entry, ...game.history].slice(0, historyLimit);
  if ("state" in update) {
    if (update.state.code !== game.code || update.state.rev !== update.rev)
      return;
    return { ...update.state, history };
  }
  const b = update.buzz;
  if (
    b.round !== game.round ||
    b.roundId !== game.roundId ||
    game.queue.some((x) => x.player === b.player || x.id === b.id)
  )
    return;
  const queue = [...game.queue, b].sort((a, b) => a.time - b.time);
  return { ...game, rev: update.rev, queue, history };
}
