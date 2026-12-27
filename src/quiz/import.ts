import { unzipSync } from "fflate";
import { renderImage } from "./images";
import {
  categories,
  kinds,
  type Pack,
  type Question,
  type Crop,
} from "./model";

const MB = 1024 * 1024;
type Row = Record<string, unknown>;
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw Error(message);
}
function value(field: unknown, name: string) {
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

export function question(row: Row): Question {
  check(row && typeof row === "object", "formato non valido");
  const id = value(row.id, "ID");
  const categoria = categories.find((c) => c === row.categoria);
  const tipo = kinds.find((k) => k === row.tipo);
  check(categoria, "categoria sconosciuta");
  check(tipo, "tipo sconosciuto");
  const base = {
    id,
    categoria,
    note: row.note ? value(row.note, "note") : undefined,
    opera: row.opera ? value(row.opera, "opera") : undefined,
  };
  if (tipo === "multipla") {
    const corretta = value(row.corretta, "risposta corretta");
    check(
      Array.isArray(row.errate) && row.errate.length === 3,
      "servono tre risposte errate",
    );
    const errate = row.errate.map((v) => value(v, "opzione"));
    check(
      new Set([corretta, ...errate].map((v) => v.normalize().toLowerCase()))
        .size === 4,
      "risposte duplicate",
    );
    return {
      ...base,
      tipo,
      domanda: value(row.domanda, "domanda"),
      corretta,
      errate,
    };
  }
  const risposta = value(row.risposta, "risposta");
  if (tipo === "canzone") {
    const url = row.url ? value(row.url, "link") : undefined;
    if (url) validateLink(url);
    return {
      ...base,
      tipo,
      risposta,
      url,
      titolo: row.titolo ? value(row.titolo, "titolo") : undefined,
    };
  }
  const immagine = value(row.immagine, "immagine");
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

function archive(bytes: Uint8Array) {
  let size = 0,
    count = 0;
  const paths = new Set<string>();
  const files = unzipSync(bytes, {
    filter(entry) {
      const name = entry.name;
      if (
        name.startsWith("__MACOSX/") ||
        name.split("/").pop()?.startsWith(".") ||
        !/(^|\/)quiz\.json$|\.(jpe?g|png|webp)$/i.test(name)
      )
        return false;
      check(!paths.has(name), "File duplicato nello ZIP: " + name);
      paths.add(name);
      size += entry.originalSize;
      check(
        ++count <= 1001 && size <= 160 * MB && entry.originalSize <= 16 * MB,
        "ZIP troppo grande. Massimo 160 MB estratti e 16 MB per file.",
      );
      return true;
    },
  });
  const manifests = Object.keys(files).filter((name) =>
    /(^|\/)quiz\.json$/.test(name),
  );
  check(manifests.length === 1, "Nello ZIP serve un unico quiz.json.");
  const root = manifests[0].slice(0, -9);
  return {
    manifest: files[manifests[0]],
    image: (name: string) => files[root + name],
  };
}

export async function readPack(
  file: File,
  progress: (text: string) => void = () => {},
) {
  check(file.size <= 100 * MB, "Il pacchetto supera 100 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const source = file.name.toLowerCase().endsWith(".json")
    ? { manifest: bytes, image: () => undefined }
    : archive(bytes);
  check(source.manifest.length <= 3 * MB, "quiz.json supera 3 MB.");
  const data = JSON.parse(new TextDecoder().decode(source.manifest));
  check(data?.version === 1, "Versione non supportata. Usa version 1.");
  const titolo = value(data.titolo, "Titolo");
  check(
    Array.isArray(data.domande) &&
      data.domande.length > 0 &&
      data.domande.length <= 1000,
    "Servono da 1 a 1000 domande.",
  );
  const pack: Pack = { titolo, domande: [], images: new Map() };
  const issues: string[] = [],
    seen = new Set<string>();
  for (const [index, row] of data.domande.entries()) {
    try {
      const q = question(row);
      check(!seen.has(q.id), "ID duplicato");
      if ("immagine" in q && !pack.images.has(q.immagine)) {
        const bytes = source.image(q.immagine);
        check(bytes, "immagine mancante: " + q.immagine);
        progress(
          "Verifica immagini · " + (index + 1) + " / " + data.domande.length,
        );
        try {
          check(
            bytes[0] === 0xff || bytes[0] === 0x89 || bytes[0] === 0x52,
            "formato non valido",
          );
          const image = await renderImage(
            new Blob([new Uint8Array(bytes)]),
            undefined,
            true,
          );
          pack.images.set(q.immagine, image);
        } catch {
          throw Error("immagine non leggibile: " + q.immagine);
        }
      }
      seen.add(q.id);
      pack.domande.push(q);
    } catch (e) {
      issues.push("Domanda " + (index + 1) + " · " + (e as Error).message);
    }
  }
  return { pack, issues };
}
