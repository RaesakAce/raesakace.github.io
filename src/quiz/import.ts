import { unzipSync } from "fflate";
import { prepareOriginal } from "./images";
import { maxQuestions, type Pack } from "./model";
import { check, parseQuestion, requiredText } from "./validation";

const MB = 1024 ** 2;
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
        ++count <= maxQuestions + 1 &&
          size <= 160 * MB &&
          entry.originalSize <= 16 * MB,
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
  const titolo = requiredText(data.titolo, "Titolo");
  check(
    Array.isArray(data.domande) &&
      data.domande.length > 0 &&
      data.domande.length <= maxQuestions,
    "Servono da 1 a " + maxQuestions + " domande.",
  );
  const pack: Pack = { titolo, domande: [], images: new Map() };
  const issues: string[] = [],
    seen = new Set<string>();
  for (const [index, row] of data.domande.entries()) {
    try {
      const q = parseQuestion(row);
      check(!seen.has(q.id), "ID duplicato");
      if ("immagine" in q && !pack.images.has(q.immagine)) {
        const bytes = source.image(q.immagine);
        check(bytes, "immagine mancante: " + q.immagine);
        progress(
          "Verifica immagini · " + (index + 1) + " / " + data.domande.length,
        );
        try {
          const image = await prepareOriginal(
            new Blob([new Uint8Array(bytes)]),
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
