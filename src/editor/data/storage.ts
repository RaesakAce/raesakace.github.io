import { openDB, type DBSchema } from "idb";
import { readTheme } from "../../quiz/themes";
import type { Project, Draft, Photo } from "./project";

type RecordRow = Omit<Draft, "photo" | "tema"> & {
  photo?: string;
  tema?: string;
  categoria?: string;
};
type Stored = Omit<Project, "rows"> & { rows: RecordRow[] };
interface Archive extends DBSchema {
  projects: { key: string; value: Stored };
  photos: { key: [string, string]; value: Photo };
}
const connect = () =>
  openDB<Archive>(
    "martigiochi-editor-" + location.pathname.replace(/index\.html$/, ""),
    1,
    {
      upgrade(db) {
        db.createObjectStore("projects");
        db.createObjectStore("photos");
      },
    },
  );
let pending: ReturnType<typeof connect> | undefined;
function database() {
  return (pending ??= connect().catch((e) => {
    pending = undefined;
    throw e;
  }));
}
// Photo keys are [project ID, random hex ID]. This range isolates one
// project, including when a duplicate reuses the same photo IDs.
const range = (id: string) => IDBKeyRange.bound([id, ""], [id, "\uffff"]);
export async function catalog() {
  const db = await database();
  return (await db.getAll("projects"))
    .map(({ id, title, updated, rows }) => ({
      id,
      title,
      updated,
      count: rows.length,
    }))
    .sort((a, b) => b.updated - a.updated);
}
export type Summary = Awaited<ReturnType<typeof catalog>>[number];

export async function loadProject(id: string): Promise<Project> {
  const db = await database();
  const tx = db.transaction(["projects", "photos"]);
  const [project, photos] = await Promise.all([
    tx.objectStore("projects").get(id),
    tx.objectStore("photos").getAll(range(id)),
  ]);
  if (!project) throw Error("Pacchetto non trovato.");
  const files = new Map(photos.map((f) => [f.key, f]));
  return {
    ...project,
    rows: project.rows.map(({ categoria, ...r }) => ({
      ...r,
      tema: readTheme({ tema: r.tema, categoria }),
      photo: r.photo ? files.get(r.photo) : undefined,
    })),
  };
}

// Commit metadata and changed photos atomically. Typing in a text field
// never rewrites the binary content. A stale tab must not overwrite edits.
export async function writeProject(project: Project, previous?: Project) {
  const db = await database();
  const tx = db.transaction(["projects", "photos"], "readwrite");
  const store = tx.objectStore("projects"),
    photos = tx.objectStore("photos");
  const current = await store.get(project.id);
  if (current?.updated !== previous?.updated)
    throw Error(
      "Il pacchetto è cambiato in un’altra scheda. Esporta una copia prima di uscire.",
    );
  const old = new Set(previous?.rows.map((r) => r.photo?.key));
  const keep = new Set<string>();
  const operations: Promise<unknown>[] = [];
  const rows = project.rows.map(({ photo, ...rest }) => {
    if (photo && !keep.has(photo.key)) {
      keep.add(photo.key);
      if (!old.has(photo.key))
        operations.push(photos.put(photo, [project.id, photo.key]));
    }
    return { ...rest, photo: photo?.key };
  });
  for (const key of old)
    if (key && !keep.has(key))
      operations.push(photos.delete([project.id, key]));
  await Promise.all([
    ...operations,
    store.put({ ...project, rows }, project.id),
    tx.done,
  ]);
}

export async function removeProject(item: Summary) {
  const db = await database();
  const tx = db.transaction(["projects", "photos"], "readwrite");
  const projects = tx.objectStore("projects");
  if ((await projects.get(item.id))?.updated !== item.updated)
    throw Error("Il pacchetto è cambiato. Aggiorna l’elenco.");
  await Promise.all([
    tx.objectStore("photos").delete(range(item.id)),
    projects.delete(item.id),
    tx.done,
  ]);
}
