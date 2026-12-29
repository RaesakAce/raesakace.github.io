import type { Kind } from "./kinds";
import type { Category } from "./themes";
export { kinds, type Kind } from "./kinds";
export { categories, type Category } from "./themes";
import { random } from "../game";

export const maxQuestions = 1000;
export type Crop = { x: number; y: number; larghezza: number; altezza: number };
export type Question = {
  id: string;
  tema: Category;
  note?: string;
  opera?: string;
} & (
  | { tipo: "multipla"; domanda: string; corretta: string; errate: string[] }
  | { tipo: "canzone"; risposta: string; titolo?: string; url?: string }
  | {
      tipo: "luogo" | "personaggio";
      risposta: string;
      immagine: string;
      crop?: Crop;
    }
);
export type Pack = {
  titolo: string;
  domande: Question[];
  images: Map<string, Blob>;
};
export type Phase = "crop" | "full";
export type Frame = { key: string; phase: Phase };

// Only slide data is replicated. File paths and even question IDs can give
// the answer away, so image transfers use unrelated random identifiers.
export type Slide = { opera?: string } & (
  | {
      kind: "text";
      question: string;
      options: string[];
      correct?: number;
      songTitle?: string;
    }
  | ({ kind: "image"; showAt: number; answer?: string } & Frame)
);
export type Progress = {
  key: string;
  used: string[];
  last?: string;
  flags?: { id: string; note: string }[];
  // A new preview can coexist with the previous queue until the next opening.
  previousRound?: number;
  active?: { id: string; options?: string[]; crop?: Crop; prepared?: Frame };
};

export function available(pack: Pack, progress: Progress) {
  const used = new Set(progress.used);
  return pack.domande.filter(
    (q) => !used.has(q.id) && q.id !== progress.active?.id,
  );
}

export function pick(
  questions: Question[],
  category: Category | "",
  kind: Kind | "",
) {
  const pool = questions.filter(
    (q) => (!kind || q.tipo === kind) && (!category || category === q.tema),
  );
  return pool.length ? pool[random(pool.length)] : undefined;
}

export const defaultCrop: Crop = {
  x: 0.31,
  y: 0.25,
  larghezza: 0.38,
  altezza: 0.35,
};

export function prepare(q: Question): NonNullable<Progress["active"]> {
  if (q.tipo === "multipla") {
    const options = [q.corretta, ...q.errate];
    for (let i = options.length - 1; i > 0; i--) {
      const j = random(i + 1);
      [options[i], options[j]] = [options[j], options[i]];
    }
    return { id: q.id, options };
  }
  if (q.tipo === "personaggio")
    return {
      id: q.id,
      crop: q.crop ?? defaultCrop,
    };
  return { id: q.id };
}
