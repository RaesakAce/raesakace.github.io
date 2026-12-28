import { maxQuestions } from "../../quiz/model";
import { strToU8, zipSync } from "fflate";
import type { Review } from "./review";

const MB = 1024 ** 2;
const manifestPath = "quiz.json";
// Fixed headers and two copies of each path (all generated names are ASCII).
const overhead = (path: string) => 30 + 46 + 2 * path.length;
// JPEGs are already compressed. Store them directly so the size estimate
// includes only the manifest, images and ZIP directory overhead.
export function planExport(title: string, review: Review) {
  const manifest = strToU8(
    JSON.stringify(
      { version: 1, titolo: title.trim(), domande: review.valid },
      null,
      2,
    ),
  );
  const size = [...review.photos].reduce(
    (n, [path, blob]) => n + blob.size + overhead(path),
    manifest.length + 22 + overhead(manifestPath),
  );
  let error = "";
  if (!title.trim()) error = "Dai un titolo al pacchetto.";
  else if (!review.valid.length)
    error = "Completa almeno una domanda per esportare.";
  else if (review.valid.length > maxQuestions)
    error = "Il gioco accetta al massimo " + maxQuestions + " domande.";
  else if (manifest.length > 3 * MB)
    error = "Il testo supera 3 MiB. Riduci il numero di domande.";
  else if (size > 100 * MB)
    error = "Lo ZIP supera 100 MiB. Riduci il numero di immagini.";
  return { manifest, size, error };
}

export async function makeZip(title: string, review: Review) {
  const { manifest, error } = planExport(title, review);
  if (error) throw Error(error);
  const files: Record<string, Uint8Array> = { [manifestPath]: manifest };
  for (const [path, blob] of review.photos)
    files[path] = new Uint8Array(await blob.arrayBuffer());
  const zip = zipSync(files, { level: 0 });
  if (zip.length > 100 * MB) throw Error("Lo ZIP supera 100 MiB.");
  return new Blob([new Uint8Array(zip)], { type: "application/zip" });
}
export function download(title: string, blob: Blob, extension = ".zip") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download =
    title
      .trim()
      .replace(/[/\\:*?"<>|]/g, "-")
      .slice(0, 120) + extension;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
