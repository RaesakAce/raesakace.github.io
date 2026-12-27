import { categories, kinds, type Question, type Crop } from "./model";

// Both hand-written files and editor drafts pass through this boundary.
// Return only the fields belonging to the selected kind.
type Row = Record<string, unknown>;
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw Error(message);
}
export function requiredText(field: unknown, name: string) {
  check(
    typeof field === "string" && field.trim() && field.length <= 2000,
    name + " mancante o non valido",
  );
  return field.trim();
}
function parseCrop(field: unknown): Crop {
  const c = field as Crop;
  check(
    c &&
      [c.x, c.y, c.larghezza, c.altezza].every(Number.isFinite) &&
      c.x >= 0 &&
      c.y >= 0 &&
      c.larghezza >= 0.02 &&
      c.altezza >= 0.02 &&
      c.x + c.larghezza <= 1 &&
      c.y + c.altezza <= 1,
    "crop fuori dai limiti",
  );
  return { x: c.x, y: c.y, larghezza: c.larghezza, altezza: c.altezza };
}
export function validateLink(url: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw Error("link non valido");
  }
  check(
    parsed.protocol === "https:" && !parsed.username && !parsed.password,
    "serve un link HTTPS valido",
  );
}

export function parseQuestion(row: Row): Question {
  check(row && typeof row === "object", "formato non valido");
  const id = requiredText(row.id, "ID");
  const categoria = categories.find((c) => c === row.categoria);
  const tipo = kinds.find((k) => k === row.tipo);
  check(categoria, "categoria sconosciuta");
  check(tipo, "tipo sconosciuto");
  const base = {
    id,
    categoria,
    note: row.note ? requiredText(row.note, "note") : undefined,
    opera: row.opera ? requiredText(row.opera, "opera") : undefined,
  };
  if (tipo === "multipla") {
    const corretta = requiredText(row.corretta, "risposta corretta");
    check(
      Array.isArray(row.errate) && row.errate.length === 3,
      "servono tre risposte errate",
    );
    const errate = row.errate.map((v) => requiredText(v, "opzione"));
    check(
      new Set([corretta, ...errate].map((v) => v.normalize().toLowerCase()))
        .size === 4,
      "risposte duplicate",
    );
    return {
      ...base,
      tipo,
      domanda: requiredText(row.domanda, "domanda"),
      corretta,
      errate,
    };
  }
  const risposta = requiredText(row.risposta, "risposta");
  if (tipo === "canzone") {
    const url = row.url ? requiredText(row.url, "link") : undefined;
    if (url) validateLink(url);
    return {
      ...base,
      tipo,
      risposta,
      url,
      titolo: row.titolo ? requiredText(row.titolo, "titolo") : undefined,
    };
  }
  const immagine = requiredText(row.immagine, "immagine");
  check(
    /\.(png|jpe?g|webp)$/i.test(immagine) &&
      !immagine.split("/").some((p) => !p || p === ".." || p === ".") &&
      !immagine.includes("\\"),
    "percorso immagine non valido",
  );
  return {
    ...base,
    tipo,
    risposta,
    immagine,
    crop:
      tipo === "personaggio" && row.crop !== undefined
        ? parseCrop(row.crop)
        : undefined,
  };
}
