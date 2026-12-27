import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { strFromU8, unzipSync } from "fflate";
import { source } from "./source.mjs";

const { blank, createProject, fromPack, searchable } = await source(
  "src/editor/data/project.ts",
);
const { review, inspect } = await source("src/editor/data/review.ts");
const { makeZip, planExport } = await source("src/editor/data/export.ts");
const { readPack } = await source("src/quiz/import.ts");
const multiple = {
  ...blank("Cultura Pop", "multipla"),
  domanda: "Quale città?",
  options: ["Roma", "Parigi", "Londra", "Madrid"],
  correct: 1,
  note: "Solo per il conduttore",
};
const song = {
  ...blank("Serie TV", "canzone"),
  titolo: "Brano di prova",
  url: "https://example.org/",
  risposta: "La serie",
};
const photo = {
  key: "abc",
  name: "nome-originale.jpg",
  blob: new Blob(["JPEG di prova"]),
};
const portrait = {
  ...blank("Videogiochi", "personaggio"),
  risposta: "Persona",
  photo,
  crop: { x: 0.5, y: 0.4, larghezza: 0.2, altezza: 0.15 },
};

test("La verifica conta solo domande pronte, distingue possibili doppioni e scarta link non sicuri", () => {
  const copy = { ...multiple, id: "bis", domanda: "  QUALE   città? " };
  const invalid = [
    blank(),
    { ...multiple, id: "rep", options: ["a", "A ", "b", "c"] },
    { ...song, id: "link", url: "javascript:alert(1)" },
    { ...portrait, id: "foto", photo: undefined },
    { ...portrait, id: "ritaglio", crop: { ...portrait.crop, x: 0.95 } },
  ];
  const r = review([multiple, song, copy, portrait, ...invalid]);
  assert.equal(r.errors.size, invalid.length);
  assert.equal(r.valid.length, 4);
  assert.equal(r.matrix[1][0], 2);
  assert.equal(r.matrix[4][1], 1);
  assert.equal(
    r.matrix.flat().reduce((s, n) => s + n),
    4,
  );
  assert.equal(r.duplicates.length, 1);
  assert.match(searchable(multiple), /parigi/);
  assert.equal(
    inspect({ ...song, url: "", titolo: "" }).q.risposta,
    song.risposta,
  );
});

test("Il gioco rilegge lo ZIP e l'editor lo riapre senza bozze né campi inattivi", async () => {
  const switched = {
    ...multiple,
    photo,
    risposta: "campo inattivo",
    url: "https://example.org/",
  };
  const reviewResult = review([switched, song, blank()]);
  const blob = await makeZip("Serata", reviewResult);
  assert.equal(planExport("Serata", reviewResult).size, blob.size);
  const { pack, issues } = await readPack(new File([blob], "quiz.zip"));
  assert.deepEqual(issues, []);
  assert.equal(pack.domande.length, 2);
  assert.equal(pack.images.size, 0);
  assert.equal(pack.domande[0].corretta, "Parigi");
  assert.deepEqual(pack.domande[0].errate, ["Roma", "Londra", "Madrid"]);
  assert.equal(pack.domande[0].note, multiple.note);
  assert.doesNotMatch(JSON.stringify(pack.domande), /inattivo/);
  const restored = fromPack(pack);
  assert.deepEqual(review(restored.rows).valid, pack.domande);
  await assert.rejects(makeZip("Vuoto", review([blank()])), /Completa/);
  assert.match(planExport("  ", reviewResult).error, /titolo/);
  assert.match(
    planExport("Limite", {
      ...reviewResult,
      photos: new Map([["img", { size: 101 * 1024 ** 2 }]]),
    }).error,
    /100 MiB/,
  );
});

test("Una foto condivisa entra una sola volta nello ZIP, con ritaglio esclusivo per Chi è", async () => {
  const location = {
    ...portrait,
    tipo: "luogo",
    risposta: "Parigi",
    id: "luogo",
  };
  const blob = await makeZip("Foto", review([portrait, location]));
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  assert.deepEqual(Object.keys(files).sort(), [
    "immagini/abc.jpg",
    "quiz.json",
  ]);
  const data = JSON.parse(strFromU8(files["quiz.json"]));
  assert.deepEqual(data.domande[0].crop, portrait.crop);
  assert.equal(data.domande[1].crop, undefined);
  assert.ok(data.domande.every((q) => q.immagine === "immagini/abc.jpg"));
  assert.equal(strFromU8(files["immagini/abc.jpg"]), await photo.blob.text());
});

test("IndexedDB conserva bozze, foto e obiettivo, isola la copia e protegge da una scheda obsoleta", async () => {
  globalThis.location = { pathname: "/martigiochi/" };
  const { catalog, loadProject, removeProject, writeProject } = await source(
    "src/editor/data/storage.ts",
  );
  const p = createProject("Originale", [portrait, blank()]);
  const copy = createProject("Copia", p.rows);
  await writeProject(p);
  await writeProject(copy);
  const saved = await loadProject(p.id);
  assert.equal(await saved.rows[0].photo.blob.text(), await photo.blob.text());
  assert.equal(review(saved.rows).errors.size, 1);
  const next = {
    ...saved,
    updated: saved.updated + 1,
    rows: saved.rows.slice(1),
    goal: 7,
  };
  await writeProject(next, saved);
  assert.equal((await loadProject(p.id)).goal, 7);
  await assert.rejects(
    writeProject({ ...saved, updated: next.updated + 1 }, saved),
    /scheda/,
  );
  const items = await catalog();
  assert.equal(items.length, 2);
  await removeProject(items.find((i) => i.id === p.id));
  assert.equal((await catalog()).length, 1);
  assert.equal(
    await (await loadProject(copy.id)).rows[0].photo.blob.text(),
    await photo.blob.text(),
  );
  await assert.rejects(loadProject(p.id), /non trovato/);
});
