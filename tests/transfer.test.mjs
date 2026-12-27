import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { strFromU8, unzipSync } from "fflate";
import { source } from "./source.mjs";

const { blank, createProject } = await source("src/editor/data/project.ts");
const { review } = await source("src/editor/data/review.ts");
const { copySelection, setChecked, possibleDuplicates } = await source(
  "src/editor/data/transfer.ts",
);
const { all, matches } = await source("src/editor/workspace/filters.ts");
const { makeZip } = await source("src/editor/data/export.ts");

const multiple = {
  ...blank("Serie TV", "multipla"),
  domanda: "Quale città?",
  options: ["Roma", "Milano", "Torino", "Napoli"],
  correct: 2,
};
const song = {
  ...blank("Cultura Pop", "canzone"),
  titolo: "Brano di prova",
  url: "https://example.org/",
  risposta: "Gruppo",
  note: "Solo il ritornello",
};
const person = {
  ...blank("Serie TV", "personaggio"),
  risposta: "Holmes",
  opera: "Il mastino dei Baskerville",
  photo: { key: "foto", name: "foto.jpg", blob: new Blob(["esempio"]) },
  crop: { x: 0.16, y: 0.3, larghezza: 0.41, altezza: 0.22 },
};
const location = {
  ...person,
  id: "seconda",
  tipo: "luogo",
  risposta: "Londra",
};
const draft = blank("Serie TV", "luogo");
const rows = [multiple, song, person, location, draft];

test("Filtri e selezione massiva conservano le scelte nascoste e l'ordine del pacchetto", () => {
  const { errors } = review(rows);
  const visible = (filter) =>
    rows.filter((row) => matches(row, { ...all, ...filter }, errors));
  const byNote = setChecked(new Set(), visible({ search: "RITORNELLO" }), true);
  assert.deepEqual([...byNote], [song.id]);
  const withSeries = setChecked(
    byNote,
    visible({ category: "Serie TV" }),
    true,
  );
  const chosen = setChecked(withSeries, visible({ kind: "luogo" }), false);
  assert.deepEqual([...byNote], [song.id]);
  const copied = copySelection(rows, chosen);
  assert.deepEqual(
    copied.map((q) => q.tipo),
    ["multipla", "canzone", "personaggio"],
  );
  assert.equal(copied[0].options[copied[0].correct], "Torino");
  assert.equal(copied[1].url, song.url);
  assert.equal(copied[1].note, song.note);
  copied[0].options[0] = "Cambiata";
  copied[2].crop.x = 0;
  assert.equal(multiple.options[0], "Roma");
  assert.equal(person.crop.x, 0.16);
  assert.deepEqual(copySelection(rows, new Set()), []);
});

test("Il controllo doppioni confronta il contenuto senza bloccare la copia né confondere gli ID", () => {
  const destination = review([
    { ...multiple, id: "altro", domanda: "QUALE    CITTÀ?" },
    { ...song, titolo: "Altro brano" },
  ]);
  assert.deepEqual(
    [...possibleDuplicates(review(rows), destination)],
    [multiple.id],
  );
  const copied = copySelection(rows, new Set(rows.map((r) => r.id)));
  assert.equal(
    new Set([...rows, ...copied].map((r) => r.id)).size,
    rows.length * 2,
  );
  assert.equal(review(copied).errors.size, 1);
});

test("Eliminando l'origine, foto condivise e ritagli rimangono nel progetto e nello ZIP di destinazione", async () => {
  globalThis.location = { pathname: "/martigiochi/" };
  const { catalog, loadProject, removeProject, writeProject } = await source(
    "src/editor/data/storage.ts",
  );
  const original = createProject("Originale", rows);
  await writeProject(original);
  const old = {
    ...person,
    risposta: "Preesistente",
    photo: { ...person.photo, blob: new Blob(["vecchia"]) },
  };
  const target = createProject("Destinazione", [old]);
  await writeProject(target);
  const loaded = await loadProject(original.id);
  const batch = copySelection(
    loaded.rows,
    new Set([person.id, location.id, draft.id]),
  );
  assert.notEqual(batch[0].photo.key, old.photo.key);
  assert.equal(batch[0].photo.key, batch[1].photo.key);
  await writeProject(
    { ...target, updated: target.updated + 1, rows: [old, ...batch] },
    target,
  );
  await removeProject(
    (await catalog()).find((item) => item.id === original.id),
  );
  const saved = await loadProject(target.id);
  assert.equal(saved.rows.length, 4);
  assert.equal(saved.rows[1].opera, person.opera);
  assert.equal(review(saved.rows).errors.size, 1);
  const blob = await makeZip(saved.title, review(saved.rows));
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  const { domande } = JSON.parse(strFromU8(files["quiz.json"]));
  assert.equal(domande.length, 3);
  assert.deepEqual(domande[1].crop, person.crop);
  assert.equal(domande[2].crop, undefined);
  assert.equal(domande[1].immagine, domande[2].immagine);
  assert.equal(strFromU8(files[domande[1].immagine]), "esempio");
  assert.equal(strFromU8(files[domande[0].immagine]), "vecchia");
});
