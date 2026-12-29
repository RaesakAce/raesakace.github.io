import type { Question, Slide } from "./model";

export function isRevealed(slide?: Slide) {
  if (!slide) return false;
  return slide.kind === "image"
    ? slide.answer !== undefined
    : slide.correct !== undefined || slide.options.length === 0;
}

// Extend only the public clue. Spreading the original question here would
// also send private notes, file names and playback links to every phone.
export function revealSlide(q: Question, slide?: Slide): Slide | undefined {
  const work = q.opera ? { opera: q.opera } : {};
  switch (q.tipo) {
    case "multipla": {
      if (slide?.kind !== "text") return;
      const correct = slide.options.indexOf(q.corretta);
      if (correct >= 0) return { ...slide, correct, ...work };
      return;
    }
    case "canzone": {
      const title = q.titolo;
      const showTitle =
        title &&
        title.localeCompare(q.risposta, "it", { sensitivity: "accent" }) !== 0;
      // Text without options also renders the answer on older clients.
      return {
        kind: "text",
        question: q.risposta,
        options: [],
        ...(showTitle ? { songTitle: title } : {}),
        ...work,
      };
    }
    case "luogo":
    case "personaggio":
      if (slide?.kind === "image")
        return { ...slide, answer: q.risposta, ...work };
  }
}
