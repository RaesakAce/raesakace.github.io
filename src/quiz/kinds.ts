// Keys are stored in quiz.json, labels in saved die rolls. Keep the order
// stable for the die, the presenter menu and the balance matrix.
const labels = {
  multipla: "Risposta Multipla",
  canzone: "Canzoni",
  luogo: "Dove siamo?",
  personaggio: "Chi è?",
} as const;
export type Kind = keyof typeof labels;
export const kinds = Object.keys(labels) as Kind[];
export const typeName = (kind: Kind) => labels[kind];
export const quizTypes = kinds.map(typeName);
export function kindForRoll(roll: string) {
  return kinds.find((kind) => typeName(kind) === roll);
}
