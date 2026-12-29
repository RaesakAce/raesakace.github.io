import assert from "node:assert/strict";
import { test } from "node:test";
import { source } from "./source.mjs";

const { create, toggle } = await source("src/game.ts");
const { Director } = await source("src/quiz/director.ts");

async function preview(tipo, fields) {
  const session = create("demo");
  const game = session.game;
  const sent = [];
  const room = {
    publish: () => sent.push(structuredClone(game)),
    stats: new Map(),
    media: { keep() {}, has: () => true },
  };
  const director = new Director(
    session,
    room,
    () => {},
    () => {},
  );
  const q = {
    id: "segreto",
    tema: "Anime",
    tipo,
    risposta: "Soluzione",
    note: "Note private",
    ...fields,
  };
  await director.install({
    titolo: "Pacchetto",
    domande: [q],
    images: new Map(),
  });
  director.extract("Anime", tipo);
  return { director, game, sent };
}

test("Canzoni rivela risposta, titolo e opera e permette di rimettere la domanda nel mazzo", async () => {
  const { director, game, sent } = await preview("canzone", {
    opera: "Serie",
    titolo: "Brano",
    url: "https://example.org/",
  });
  assert.equal(game.slide, undefined);
  toggle(game);
  director.reveal();
  assert.equal(director.revealed, false);
  toggle(game);
  assert.doesNotMatch(JSON.stringify(sent), /Soluzione|Serie|Brano/);
  director.reveal();
  assert.deepEqual(sent.at(-1).slide, {
    kind: "text",
    question: "Soluzione",
    options: [],
    songTitle: "Brano",
    opera: "Serie",
  });
  assert.doesNotMatch(JSON.stringify(sent), /segreto|Note private|example.org/);
  assert.deepEqual(director.progress.used, ["segreto"]);
  director.finish(true);
  assert.equal(sent.at(-1).slide, undefined);
  assert.equal(director.remaining.length, 1);
  assert.equal(director.revealed, false);
});

test("Il titolo è facoltativo e non ripete la risposta", async () => {
  for (const titolo of [undefined, "SOLUZIONE"]) {
    const { director, game } = await preview("canzone", { titolo });
    director.reveal();
    assert.deepEqual(game.slide, {
      kind: "text",
      question: "Soluzione",
      options: [],
    });
  }
});

for (const tipo of ["luogo", "personaggio"]) {
  test(`${tipo} mantiene l’immagine e rivela solo dopo aver mostrato l’indizio`, async () => {
    const hint = tipo === "personaggio";
    const { director, game, sent } = await preview(tipo, {
      immagine: "privata.jpg",
      ...(hint ? { opera: "Serie" } : {}),
    });
    director.active.prepared = { key: "prima", phase: hint ? "crop" : "full" };
    director.reveal();
    assert.equal(game.slide, undefined);
    director.showImage();
    const clue = structuredClone(game.slide);
    if (hint) director.active.prepared = { key: "seconda", phase: "full" };
    game.countdown = Date.now() + 3000;
    director.reveal();
    delete game.countdown;
    assert.doesNotMatch(JSON.stringify(sent), /Soluzione|Serie|seconda/);
    director.reveal();
    assert.deepEqual(sent.at(-1).slide, {
      ...clue,
      answer: "Soluzione",
      ...(hint ? { opera: "Serie" } : {}),
    });
    if (hint) {
      director.showImage();
      assert.equal(game.slide.key, "seconda");
      assert.equal(game.slide.answer, "Soluzione");
      assert.equal(game.slide.opera, "Serie");
    }
    assert.doesNotMatch(
      JSON.stringify(sent),
      /segreto|Note private|privata.jpg/,
    );
    director.finish();
    assert.equal(sent.at(-1).slide, undefined);
    assert.equal(director.remaining.length, 0);
  });
}
