import { parseQuestion } from "../../quiz/validation";
import { categories, kinds, type Question } from "../../quiz/model";
import type { Draft, Photo } from "./project";

// Generate neutral paths so two pasted files named "image.png" cannot collide.
// Duplicated drafts share a photo key and only need one entry in the ZIP.
const imagePath = (photo: Photo) => "immagini/" + photo.key + ".jpg";
export function inspect(
  draft: Draft,
): { q: Question; error?: never } | { error: string; q?: never } {
  try {
    const { id, tipo, categoria } = draft;
    const base = {
      id,
      tipo,
      categoria,
      opera: draft.opera.trim(),
      note: draft.note.trim(),
    };
    if (tipo === "multipla") {
      if (!draft.domanda.trim()) throw Error("Inserisci la domanda");
      if (draft.options.some((s) => !s.trim()))
        throw Error("Completa le quattro risposte");
      return {
        q: parseQuestion({
          ...base,
          domanda: draft.domanda,
          corretta: draft.options[draft.correct],
          errate: draft.options.filter((_, i) => i !== draft.correct),
        }),
      };
    }
    if (tipo !== "canzone" && !draft.photo) throw Error("Aggiungi un’immagine");
    if (!draft.risposta.trim()) throw Error("Inserisci la risposta");
    return {
      q: parseQuestion({
        ...base,
        risposta: draft.risposta,
        titolo: draft.titolo.trim(),
        url: draft.url.trim(),
        immagine: draft.photo && imagePath(draft.photo),
        crop: draft.crop,
      }),
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export function duplicateKey(q: Question) {
  // Similar subjects are a warning only. Two questions can legitimately share an answer.
  const subject =
    q.tipo === "multipla"
      ? q.domanda
      : q.tipo === "canzone"
        ? q.titolo || q.url || q.risposta
        : q.risposta;
  const key =
    q.tipo + "-" + subject.normalize().toLowerCase().replace(/\s+/g, " ");
  return { subject, key };
}

export function review(rows: Draft[]) {
  const valid: Question[] = [],
    photos = new Map<string, Blob>(),
    errors = new Map<string, string>();
  const seen = new Map<string, number>(),
    duplicates: string[] = [];
  const matrix = categories.map(() => kinds.map(() => 0));
  rows.forEach((draft, i) => {
    const { q, error } = inspect(draft);
    if (!q) {
      errors.set(draft.id, error);
      return;
    }
    valid.push(q);
    matrix[categories.indexOf(q.categoria)][kinds.indexOf(q.tipo)]++;
    if ("immagine" in q) photos.set(q.immagine, draft.photo!.blob);
    const { subject, key } = duplicateKey(q);
    const first = seen.get(key);
    if (first)
      duplicates.push("#" + first + " e #" + (i + 1) + " · " + subject);
    else seen.set(key, i + 1);
  });
  return { valid, photos, errors, duplicates, matrix };
}
export type Review = ReturnType<typeof review>;
