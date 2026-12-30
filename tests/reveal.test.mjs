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
  await director.reveal();
  assert.equal(director.revealed, false);
  toggle(game);
  assert.doesNotMatch(JSON.stringify(sent), /Soluzione|Serie|Brano/);
  await director.reveal();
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
    await director.reveal();
    assert.deepEqual(game.slide, {
      kind: "text",
      question: "Soluzione",
      options: [],
    });
  }
});

for (const tipo of ["luogo", "personaggio"]) {
  test(`${tipo} rivela sulla foto intera solo dopo aver mostrato l’indizio`, async () => {
    const hint = tipo === "personaggio";
    const { director, game, sent } = await preview(tipo, {
      immagine: "privata.jpg",
      ...(hint ? { opera: "Serie" } : {}),
    });
    director.active.prepared = { key: "prima", phase: hint ? "crop" : "full" };
    await director.reveal();
    assert.equal(game.slide, undefined);
    director.showImage();
    const clue = structuredClone(game.slide);
    if (hint) director.active.prepared = { key: "seconda", phase: "full" };
    game.countdown = Date.now() + 3000;
    await director.reveal();
    delete game.countdown;
    assert.doesNotMatch(JSON.stringify(sent), /Soluzione|Serie|seconda/);
    await director.reveal();
    assert.deepEqual(sent.at(-1).slide, {
      ...(hint
        ? {
            kind: "image",
            phase: "full",
            key: "seconda",
            showAt: game.slide.showAt,
          }
        : clue),
      answer: "Soluzione",
      ...(hint ? { opera: "Serie" } : {}),
    });
    assert.equal(director.active.prepared, undefined);
    assert.equal(game.open, false);
    assert.doesNotMatch(
      JSON.stringify(sent),
      /segreto|Note private|privata.jpg/,
    );
    director.finish();
    assert.equal(sent.at(-1).slide, undefined);
    assert.equal(director.remaining.length, 0);
  });
}

async function detail() {
  const state = await preview("personaggio", { immagine: "privata.jpg" });
  state.director.active.prepared = { key: "prima", phase: "crop" };
  state.director.showImage();
  return state;
}

test("Dal ritaglio basta un tocco per preparare e pubblicare la foto insieme alla risposta", async (t) => {
  const { director, game, sent } = await detail();
  const load = t.mock.method(director, "loadFrame", async () => {});
  const count = sent.length;
  await Promise.all([director.reveal(), director.reveal()]);
  assert.equal(load.mock.callCount(), 1);
  assert.equal(sent.length, count + 1);
  assert.equal(game.slide.phase, "full");
  assert.notEqual(game.slide.key, "prima");
  assert.equal(game.slide.answer, "Soluzione");
  assert.equal(game.open, false);
  assert.deepEqual(director.progress.used, ["segreto"]);
});

test("Se il buzzer viene riaperto durante la preparazione, la risposta resta nascosta", async (t) => {
  const { director, game } = await detail();
  const load = t.mock.method(director, "loadFrame", async () => toggle(game));
  await director.reveal();
  assert.equal(game.open, true);
  assert.equal(game.slide.phase, "crop");
  assert.equal(game.slide.answer, undefined);
  toggle(game);
  await director.reveal();
  assert.equal(load.mock.callCount(), 1);
  assert.equal(game.slide.phase, "full");
  assert.equal(game.slide.answer, "Soluzione");
});

test("Un errore di preparazione lascia il dettaglio e permette di riprovare", async (t) => {
  const { director, game } = await detail();
  const load = t.mock.method(director, "loadFrame", async () => {});
  load.mock.mockImplementationOnce(async () => {
    throw Error();
  });
  await director.reveal();
  assert.match(director.error, /Riprova/);
  assert.equal(game.slide.phase, "crop");
  assert.equal(game.slide.answer, undefined);
  await director.reveal();
  assert.equal(director.error, "");
  assert.equal(game.slide.phase, "full");
  assert.equal(game.slide.answer, "Soluzione");
});
