import { quizTypes, uid } from "../game";
import { question } from "../quiz/import";
import {
  categories,
  kinds,
  defaultCrop,
  type Category,
  type Kind,
  type Crop,
  type Pack,
  type Question,
} from "../quiz/model";

export type Photo = { key: string; name: string; blob: Blob };
// Drafts retain unfinished fields when switching types. Only the fields of
// the current type can enter quiz.json, through the game's own parser.
export type Draft = {
  id: string;
  categoria: Category;
  tipo: Kind;
  note: string;
  opera: string;
  domanda: string;
  options: string[];
  correct: number;
  titolo: string;
  url: string;
  risposta: string;
  photo?: Photo;
  crop: Crop;
};
export type Project = {
  id: string;
  title: string;
  updated: number;
  goal: number;
  rows: Draft[];
};
export const typeName = (kind: Kind) => quizTypes[kinds.indexOf(kind)];
export function blank(
  categoria: Category = categories[0],
  tipo: Kind = "multipla",
): Draft {
  return {
    id: uid(),
    categoria,
    tipo,
    note: "",
    opera: "",
    domanda: "",
    options: ["", "", "", ""],
    correct: 0,
    titolo: "",
    url: "",
    risposta: "",
    crop: defaultCrop,
  };
}
export function createProject(title: string, rows: Draft[] = []): Project {
  return { id: uid(), title, updated: Date.now(), goal: 5, rows };
}
export function fromPack(pack: Pack) {
  const photos = new Map(
    [...pack.images].map(([name, blob]) => [name, { key: uid(), name, blob }]),
  );
  return createProject(
    pack.titolo,
    pack.domande.map((q) => {
      const d = blank(q.categoria, q.tipo);
      d.id = q.id;
      d.note = q.note ?? "";
      d.opera = q.opera ?? "";
      if (q.tipo === "multipla") {
        d.domanda = q.domanda;
        d.options = [q.corretta, ...q.errate];
      } else {
        d.risposta = q.risposta;
        if (q.tipo === "canzone") {
          d.titolo = q.titolo ?? "";
          d.url = q.url ?? "";
        } else {
          d.photo = photos.get(q.immagine);
          d.crop = q.crop ?? defaultCrop;
        }
      }
      return d;
    }),
  );
}
export function label(d: Draft) {
  if (d.tipo === "multipla") return d.domanda.trim() || "Domanda senza testo";
  if (d.tipo === "canzone")
    return d.titolo.trim() || d.risposta.trim() || "Nuova canzone";
  return d.risposta.trim() || d.photo?.name || "Nuova immagine";
}
export function searchable(d: Draft) {
  const fields =
    d.tipo === "multipla"
      ? [d.domanda, ...d.options]
      : d.tipo === "canzone"
        ? [d.titolo, d.url, d.risposta]
        : [d.photo?.name, d.risposta];
  return [...fields, d.note, d.opera].join(" ").toLowerCase();
}
export const imagePath = (photo: Photo) => "immagini/" + photo.key + ".jpg";
export function inspect(d: Draft): { q?: Question; error?: string } {
  try {
    const { id, tipo, categoria } = d;
    const base = {
      id,
      tipo,
      categoria,
      opera: d.opera.trim(),
      note: d.note.trim(),
    };
    if (tipo === "multipla") {
      if (!d.domanda.trim()) throw Error("Inserisci la domanda");
      if (d.options.some((s) => !s.trim()))
        throw Error("Completa le quattro risposte");
      return {
        q: question({
          ...base,
          domanda: d.domanda,
          corretta: d.options[d.correct],
          errate: d.options.filter((_, i) => i !== d.correct),
        }),
      };
    }
    if (tipo !== "canzone" && !d.photo) throw Error("Aggiungi un’immagine");
    if (!d.risposta.trim()) throw Error("Inserisci la risposta");
    return {
      q: question({
        ...base,
        risposta: d.risposta,
        titolo: d.titolo.trim(),
        url: d.url.trim(),
        immagine: d.photo && imagePath(d.photo),
        crop: d.crop,
      }),
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export function review(rows: Draft[]) {
  const valid: Question[] = [],
    photos = new Map<string, Blob>(),
    errors = new Map<string, string>();
  const seen = new Map<string, number>(),
    duplicates: string[] = [];
  const matrix = categories.map(() => kinds.map(() => 0));
  rows.forEach((d, i) => {
    const { q, error } = inspect(d);
    if (!q) {
      errors.set(d.id, error!);
      return;
    }
    valid.push(q);
    matrix[categories.indexOf(q.categoria)][kinds.indexOf(q.tipo)]++;
    if ("immagine" in q) photos.set(q.immagine, d.photo!.blob);
    const subject =
      q.tipo === "multipla"
        ? q.domanda
        : q.tipo === "canzone"
          ? q.titolo || q.url || q.risposta
          : q.risposta;
    const key =
      q.tipo + "-" + subject.normalize().toLowerCase().replace(/\s+/g, " ");
    const first = seen.get(key);
    if (first)
      duplicates.push("#" + first + " e #" + (i + 1) + " · " + subject);
    else seen.set(key, i + 1);
  });
  return { valid, photos, errors, duplicates, matrix };
}
export type Review = ReturnType<typeof review>;
