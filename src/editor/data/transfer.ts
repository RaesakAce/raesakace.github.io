import { uid } from "../../game";
import type { Draft, Photo } from "./project";
import { duplicateKey, type Review } from "./review";

// IDs can coincide across projects, especially after importing the same ZIP.
// Compare the content with the same rule used by the export report.
export function possibleDuplicates(source: Review, destination: Review) {
  const existing = new Set(destination.valid.map((q) => duplicateKey(q).key));
  return new Set(
    source.valid
      .filter((q) => existing.has(duplicateKey(q).key))
      .map((q) => q.id),
  );
}

export function copySelection(
  source: Draft[],
  selected: ReadonlySet<string>,
): Draft[] {
  const photos = new Map<string, Photo>();
  function copyPhoto(photo: Photo) {
    // Blobs are immutable. Re-key each photo once per batch so shared images
    // stay shared locally without depending on the source project's lifetime.
    let copy = photos.get(photo.key);
    if (!copy) {
      copy = { ...photo, key: uid() };
      photos.set(photo.key, copy);
    }
    return copy;
  }
  return source
    .filter((row) => selected.has(row.id))
    .map((row) => ({
      ...row,
      id: uid(),
      options: [...row.options],
      crop: { ...row.crop },
      photo: row.photo && copyPhoto(row.photo),
    }));
}

// A bulk toggle should never silently clear selections under another filter.
export function setChecked(
  current: ReadonlySet<string>,
  rows: Draft[],
  checked: boolean,
) {
  const next = new Set(current);
  for (const row of rows) {
    if (checked) next.add(row.id);
    else next.delete(row.id);
  }
  return next;
}
