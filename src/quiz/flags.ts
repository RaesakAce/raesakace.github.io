import type { Pack, Progress, Question } from "./model";
import { fromPack } from "../editor/data/project";
import { review } from "../editor/data/review";
import { makeZip } from "../editor/data/export";

export function subject(q: Question) {
  return q.tipo === "multipla"
    ? q.domanda
    : q.tipo === "canzone"
      ? q.titolo || q.risposta
      : q.risposta;
}
type Flags = NonNullable<Progress["flags"]>;

// Reuse the editor export pipeline to package only the flagged images.
// Do not modify the live question, even when adding a private review note.
export async function flaggedZip(pack: Pack, flags: Flags) {
  const notes = new Map(flags.map((f) => [f.id, f.note]));
  const domande = pack.domande
    .filter((q) => notes.has(q.id))
    .map((q) => {
      const note = notes.get(q.id);
      return note
        ? {
            ...q,
            note: [q.note, "Da rivedere · " + note].filter(Boolean).join("\n"),
          }
        : q;
    });
  const report = review(fromPack({ ...pack, domande }).rows);
  if (report.errors.size)
    throw Error(
      "Controlla la lunghezza delle note. Puoi salvare l’elenco in testo.",
    );
  return makeZip(("Da rivedere · " + pack.titolo).slice(0, 2000), report);
}
export function flagList(pack: Pack, flags: Flags) {
  const questions = new Map(pack.domande.map((q) => [q.id, q]));
  return new Blob(
    [
      [
        pack.titolo,
        ...flags.map((f) =>
          [f.id, subject(questions.get(f.id)!), f.note].join("\n"),
        ),
      ].join("\n\n"),
    ],
    { type: "text/plain;charset=utf-8" },
  );
}
