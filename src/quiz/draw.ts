import { roll, rollQuiz, type Game } from "../game";
import { kinds, typeName, kindForRoll } from "./kinds";
import type { Question } from "./model";

// Roll uniformly across nonempty types, then draw within the rolled type.
// The standalone die remains independent of the loaded pack.
export function reroll(game: Game, remaining: Question[]) {
  if (!remaining.length || game.open || game.countdown) return;
  const available = kinds.filter((k) => remaining.some((q) => q.tipo === k));
  roll(game);
  rollQuiz(game, available.map(typeName));
  return kindForRoll(game.quiz!.type);
}
