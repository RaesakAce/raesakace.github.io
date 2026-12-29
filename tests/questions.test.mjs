import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { unzipSync, zipSync, strToU8 } from "fflate";
import { source } from "./source.mjs";

const { readPack } = await source("src/quiz/import.ts");
const { categories, kinds, available, pick } =
  await source("src/quiz/model.ts");
const { create, toggle } = await source("src/game.ts");
const { Director } = await source("src/quiz/director.ts");

const multiple = {
  id: "privata-1",
  tema: "Serie TV",
  tipo: "multipla",
  domanda: "Quale numero è pari?",
  corretta: "2",
  errate: ["1", "3", "5"],
  note: "Privato",
  opera: "Indizio",
};
const song = {
  id: "privata-2",
  tema: "Cultura Pop",
  tipo: "canzone",
  risposta: "Segreto",
  url: "https://example.org/",
};
const manifest = (...domande) =>
  JSON.stringify({ version: 1, titolo: "Serata", domande });
const textFile = (...domande) =>
  new File([manifest(...domande)], "serata.json");
const archive = (files) => new File([zipSync(files)], "test.zip");

test("Importazione parziale, ID duplicati, opzioni, URL, ritagli e percorsi non validi", async () => {
  const picture = {
    id: "img",
    tema: "Videogiochi",
    tipo: "personaggio",
    immagine: "foto.png",
    risposta: "Risposta",
  };
  const { pack, issues } = await readPack(
    textFile(
      multiple,
      multiple,
      song,
      { ...song, url: "javascript:alert(1)" },
      { ...multiple, errate: [" 2", "3", "4"] },
      picture,
      { ...picture, immagine: "../foto.png" },
      { ...picture, crop: { x: 0.8, y: 0.3, larghezza: 0.5, altezza: 0.4 } },
      null,
    ),
  );
  assert.deepEqual(
    pack.domande.map((q) => q.id),
    [multiple.id, song.id],
  );
  assert.equal(issues.length, 7);
  for (const [i, reason] of [
    /ID duplicato/,
    /HTTPS/,
    /duplicate/,
    /mancante/,
    /percorso/,
    /crop/,
    /formato/,
  ].entries())
    assert.match(issues[i], reason);
  await assert.rejects(
    readPack(archive({ "altro.json": strToU8("{}") })),
    /quiz.json/,
  );
  const files = { "cartella/quiz.json": strToU8(manifest(song)) };
  assert.equal((await readPack(archive(files))).pack.domande.length, 1);
  await assert.rejects(
    readPack(archive({ ...files, "quiz.json": files["cartella/quiz.json"] })),
    /unico/,
  );
});

test("Il pacchetto di esempio copre i venti abbinamenti con tutti gli allegati", () => {
  const files = unzipSync(readFileSync("examples/serata-demo.zip"));
  const { domande } = JSON.parse(new TextDecoder().decode(files["quiz.json"]));
  assert.equal(new Set(domande.map((q) => q.id)).size, 25);
  for (const c of categories)
    for (const k of kinds) assert.ok(pick(domande, c, k));
  for (const q of domande)
    if (q.immagine) assert.equal(files[q.immagine][0], 255);
  assert.deepEqual(
    available({ domande }, { used: domande.slice(1).map((q) => q.id) }),
    [domande[0]],
  );
});

test("Anteprima privata, soluzione su richiesta, punti manuali e mazzo senza ripetizioni", async () => {
  const session = create("demo"),
    game = session.game,
    sent = [];
  const room = {
    publish: () => sent.push(structuredClone(game)),
    media: { keep() {} },
  };
  const d = new Director(
    session,
    room,
    () => {},
    () => {},
  );
  const { pack } = await readPack(textFile(multiple, song));
  await d.install(pack);
  d.select("Serie TV", "multipla");
  assert.equal(sent.length, 0);
  assert.equal(d.remaining.length, 1);
  assert.deepEqual(session.deck.used, []);
  const options = [...d.active.options];
  assert.deepEqual(options.slice().sort(), ["1", "2", "3", "5"]);
  d.reveal();
  assert.equal(sent.length, 0);
  d.showText();
  assert.deepEqual(sent[0].slide, {
    kind: "text",
    question: multiple.domanda,
    options,
  });
  assert.doesNotMatch(
    JSON.stringify(sent),
    /privata|Privato|Segreto|Indizio|correct|example.org/,
  );
  toggle(game);
  d.finish();
  d.reveal();
  assert.equal(sent.length, 1);
  toggle(game);
  d.reveal();
  assert.equal(game.slide.options[game.slide.correct], "2");
  assert.equal(game.slide.opera, "Indizio");
  assert.doesNotMatch(JSON.stringify(sent), /Privato|privata/);
  assert.deepEqual(game.slide.options, options);
  d.reveal();
  assert.equal(sent.length, 2);
  d.finish();
  assert.equal(game.slide, undefined);
  d.select("", "multipla");
  assert.equal(d.active, undefined);
  const count = sent.length;
  d.select("", "canzone");
  d.finish(true);
  assert.equal(d.remaining.length, 1);
  d.select("", "canzone");
  d.finish();
  assert.equal(sent.length, count);
  assert.equal(d.remaining.length, 0);
  assert.ok(game.players.every((p) => p.score === 0));
  await d.install(pack);
  assert.equal(d.remaining.length, 2);
});

test("Le immagini a blocchi rispettano la coda del canale e la conferma della singola connessione", async () => {
  const { Outbox, Inbox } = await source("src/quiz/media.ts");
  const pending = [];
  globalThis.window = { setTimeout: (fn) => pending.push(fn) };
  const received = [],
    answers = [];
  const connection = {
    open: true,
    dataChannel: { bufferedAmount: 65536 },
    send: (m) => received.push(m),
  };
  const links = new Map([["id", connection]]);
  const sender = new Outbox(links, () => {});
  const receiver = new Inbox();
  const bytes = new Uint8Array(19000);
  bytes[9000] = 81;
  sender.add("frame", bytes.buffer);
  pending.shift()();
  assert.equal(received.length, 0);
  connection.dataChannel.bufferedAmount = 0;
  while (pending.length) pending.shift()();
  assert.deepEqual(
    received.map((m) => m.bytes.byteLength),
    [8192, 8192, 2616],
  );
  let decoded = false;
  globalThis.Image = class {
    naturalWidth = 10;
    naturalHeight = 20;
    async decode() {
      const reconstructed = await (await fetch(this.src)).arrayBuffer();
      assert.deepEqual(new Uint8Array(reconstructed), bytes);
      decoded = true;
    }
  };
  const host = { open: true, send: (m) => answers.push({ decoded, ...m }) };
  for (const part of [received[2], received[2], received[0]])
    await receiver.receive(part, host, () => {});
  assert.equal(answers.length, 0);
  await receiver.receive(received[1], host, () => {});
  assert.deepEqual(answers, [{ decoded: true, type: "ready", key: "frame" }]);
  sender.acknowledge("frame", connection);
  assert.ok(sender.ready("frame", "id"));
  const replacement = { ...connection };
  links.set("id", replacement);
  assert.ok(!sender.ready("frame", "id"));
  sender.reconnect(replacement);
  pending.shift()();
  assert.equal(received.length, 4);
  sender.keep([]);
  while (pending.length) pending.shift()();
  assert.equal(received.length, 4);
  receiver.clear();
  assert.equal(receiver.get("frame"), undefined);
  delete globalThis.window;
  delete globalThis.Image;
});
