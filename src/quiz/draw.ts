import { random, record, roll, rollQuiz, type faces, type Game } from "../game";
import { kinds, typeName, kindForRoll, type Kind } from "./kinds";
import { categories, type Category, type Question } from "./model";

// An absent pack leaves all choices available. An empty array means the
// host has actually run out of questions.
export function pool(
  remaining: Question[] | undefined,
  category?: Category | "",
) {
  return category
    ? remaining?.filter((q) => q.categoria === category)
    : remaining;
}
export function availableKinds(questions?: Question[]) {
  return kinds.filter((k) => !questions || questions.some((q) => q.tipo === k));
}
export function availableCategories(remaining?: Question[]) {
  return categories.filter(
    (c) => !remaining || remaining.some((q) => q.categoria === c),
  );
}
export function chooseCategory(
  game: Game,
  remaining: Question[] | undefined,
  choice: Category | "random" | "",
) {
  if (game.open || game.countdown) return;
  const options = availableCategories(remaining);
  if (
    choice === "random" ? !options.length : choice && !options.includes(choice)
  )
    return;
  const category =
    choice === "random" ? options[random(options.length)] : choice;
  if (category) game.category = category;
  else delete game.category;
  const kept = keepAvailableType(game, remaining);
  const label = choice === "random" ? "Categoria casuale" : "Categoria";
  record(
    game,
    label +
      " · " +
      (category || "Nessuna") +
      (kept ? "" : " · Seleziona un nuovo tipo"),
  );
}
export function keepAvailableType(game: Game, remaining?: Question[]) {
  const type = game.quiz?.type;
  if (
    !type ||
    availableKinds(pool(remaining, game.category)).some(
      (k) => typeName(k) === type,
    )
  )
    return true;
  game.quiz = { rolls: game.quiz!.rolls };
  return false;
}
export function chooseMode(game: Game, mode: (typeof faces)[number]) {
  if (game.open || game.countdown) return;
  game.mode = mode;
  game.modeManual = true;
  record(game, "Modalità · scelta manuale · " + mode);
}
export function chooseKind(game: Game, kind: Kind, remaining?: Question[]) {
  if (
    game.open ||
    game.countdown ||
    !availableKinds(pool(remaining, game.category)).includes(kind)
  )
    return;
  game.quiz = {
    type: typeName(kind),
    rolls: game.quiz?.rolls ?? 0,
    source: "manual",
  };
  record(game, "Tipo di quiz · scelta manuale · " + game.quiz.type);
}
export function rollType(game: Game, remaining?: Question[]) {
  rollQuiz(game, availableKinds(pool(remaining, game.category)).map(typeName));
}
export function reroll(game: Game, remaining: Question[]) {
  const questions = pool(remaining, game.category);
  if (!questions?.length || game.open || game.countdown) return;
  roll(game);
  rollType(game, remaining);
  return kindForRoll(game.quiz!.type!);
}
