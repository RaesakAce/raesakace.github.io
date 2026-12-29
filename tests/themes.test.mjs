import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import "fake-indexeddb/auto";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { source } from "./source.mjs";

const { readPack } = await source("src/quiz/import.ts");
const { blank, fromPack, createProject } = await source(
  "src/editor/data/project.ts",
);
const { review } = await source("src/editor/data/review.ts");
const { makeZip } = await source("src/editor/data/export.ts");
const { categories, restoreThemes, historyLabel, wireThemes } =
  await source("src/quiz/themes.ts");
const old = {
  id: "q1",
  tipo: "canzone",
  categoria: "Anime e Manga",
  risposta: "Serie",
};
const manifest = (domande) =>
  JSON.stringify({ version: 1, titolo: "Serata", domande });

test("Importa i pacchetti precedenti e scrive solo tema nei nuovi ZIP", async () => {
  const json = manifest([old, { ...old, id: "q2", categoria: "Serie TV" }]);
  for (const file of [
    new File([json], "quiz.json"),
    new File([zipSync({ "quiz.json": strToU8(json) })], "quiz.zip"),
  ]) {
    const { pack, issues } = await readPack(file);
    assert.deepEqual(issues, []);
    const project = fromPack(pack);
    const zip = await makeZip(project.title, review(project.rows));
    const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));
    const { domande } = JSON.parse(strFromU8(files["quiz.json"]));
    assert.deepEqual(
      domande.map((q) => q.tema),
      ["Anime", "Serie TV"],
    );
    assert.ok(domande.every((q) => !("categoria" in q)));
    const reopened = await readPack(new File([zip], "nuovo.zip"));
    assert.deepEqual(reopened.pack.domande, pack.domande);
  }
});

test("I due nomi equivalenti sono ammessi, valori sconosciuti o discordanti sono segnalati", async () => {
  const data = manifest([
    { ...old, tema: "Anime" },
    { ...old, id: "q2", tema: "Serie TV" },
    { ...old, id: "q3", tema: "Altro", categoria: undefined },
    { ...old, id: "q4", categoria: undefined },
  ]);
  const { pack, issues } = await readPack(new File([data], "quiz.json"));
  assert.deepEqual(
    pack.domande.map((q) => q.tema),
    ["Anime"],
  );
  assert.match(issues[0], /due temi diversi/);
  assert.match(issues[1], /tema sconosciuto/);
  assert.match(issues[2], /tema sconosciuto/);
});

test("Le bozze incomplete e i mazzi delle stanze salvate conservano il tema", async () => {
  globalThis.location = { pathname: "/legacy/" };
  const { loadProject, writeProject } = await source(
    "src/editor/data/storage.ts",
  );
  const draft = blank();
  delete draft.tema;
  draft.categoria = old.categoria;
  draft.domanda = "Da finire";
  const project = createProject("Serata", [draft]);
  await writeProject(project);
  const [restored] = (await loadProject(project.id)).rows;
  assert.equal(restored.tema, "Anime");
  assert.ok(!("categoria" in restored));
  assert.equal(restored.domanda, draft.domanda);
  const { library } = await source("src/quiz/library.ts");
  const { Director } = await source("src/quiz/director.ts");
  await (
    await library()
  ).put(
    "packs",
    { titolo: "Serata", domande: [old], images: new Map() },
    "deck",
  );
  const session = {
    game: { category: old.categoria },
    deck: { key: "deck", used: [], active: { id: old.id } },
  };
  restoreThemes(session.game);
  const director = new Director(
    session,
    {},
    () => {},
    () => {},
  );
  await director.restore();
  assert.equal(session.game.category, "Anime");
  assert.equal(director.current.tema, "Anime");
  assert.equal(director.current.risposta, "Serie");
});

test("Lo stato condiviso rimane leggibile nelle stanze aperte prima del cambio di nome", () => {
  const state = {
    drawnCategory: "Anime",
    turnCategories: categories,
    history: [],
  };
  const sent = wireThemes(state);
  assert.equal(sent.drawnCategory, old.categoria);
  assert.equal(sent.turnCategories[0], old.categoria);
  assert.equal(state.drawnCategory, "Anime");
  restoreThemes(sent);
  assert.deepEqual(sent, state);
  assert.equal(
    historyLabel("Categoria casuale · Anime e Manga · Ada"),
    "Tema casuale · Anime · Ada",
  );
  assert.equal(historyLabel("Categoria · Nessuna"), "Tema · Nessuno");
  assert.equal(
    historyLabel("Estrazione · Anime e Manga · Chi è?"),
    "Estrazione · Anime · Chi è?",
  );
  assert.equal(
    historyLabel("Turno di Anime e Manga"),
    "Turno di Anime e Manga",
  );
});

test("Guida, schema ed esempio per la conversione usano gli stessi cinque temi", () => {
  const dir = "examples/conversione/";
  const schema = JSON.parse(readFileSync(dir + "quiz.schema.json", "utf8"));
  const guide = readFileSync(dir + "martiGiochi-istruzioni-IA.txt", "utf8");
  const zip = unzipSync(readFileSync(dir + "martiGiochi-esempio.zip"));
  const example = JSON.parse(strFromU8(zip["quiz.json"]));
  assert.deepEqual(
    example,
    JSON.parse(guide.slice(guide.indexOf('{\n  "version"'))),
  );
  assert.deepEqual(schema.$defs.tema.enum, categories);
  assert.ok(
    example.domande.every(
      (q) => categories.includes(q.tema) && !("categoria" in q),
    ),
  );
});
