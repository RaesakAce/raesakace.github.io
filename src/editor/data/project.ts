import { uid } from "../../game";

import {
  categories,
  defaultCrop,
  type Category,
  type Kind,
  type Crop,
  type Pack,
} from "../../quiz/model";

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
      const draft = blank(q.categoria, q.tipo);
      draft.id = q.id;
      draft.note = q.note ?? "";
      draft.opera = q.opera ?? "";
      if (q.tipo === "multipla") {
        draft.domanda = q.domanda;
        draft.options = [q.corretta, ...q.errate];
      } else {
        draft.risposta = q.risposta;
        if (q.tipo === "canzone") {
          draft.titolo = q.titolo ?? "";
          draft.url = q.url ?? "";
        } else {
          draft.photo = photos.get(q.immagine);
          draft.crop = q.crop ?? defaultCrop;
        }
      }
      return draft;
    }),
  );
}
export function label(draft: Draft) {
  if (draft.tipo === "multipla")
    return draft.domanda.trim() || "Domanda senza testo";
  if (draft.tipo === "canzone")
    return draft.titolo.trim() || draft.risposta.trim() || "Nuova canzone";
  return draft.risposta.trim() || draft.photo?.name || "Nuova immagine";
}
export function searchable(draft: Draft) {
  const fields =
    draft.tipo === "multipla"
      ? [draft.domanda, ...draft.options]
      : draft.tipo === "canzone"
        ? [draft.titolo, draft.url, draft.risposta]
        : [draft.photo?.name, draft.risposta];
  return [...fields, draft.note, draft.opera].join(" ").toLowerCase();
}
