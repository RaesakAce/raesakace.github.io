import test from "node:test";
import assert from "node:assert/strict";
import { source } from "./source.mjs";
const { create, pass, receive, now, toggle, score, undoScore, graceMs } =
  await source("src/game.ts");
const { applyUpdate, updateFor } = await source("src/session/replica.ts");
const { HostRoom } = await source("src/session/host.ts");
const { Director } = await source("src/quiz/director.ts");
const { Launch } = await source("src/session/launch.ts");
const { reroll } = await source("src/quiz/draw.ts");
const { flaggedZip } = await source("src/quiz/flags.ts");
const { readPack } = await source("src/quiz/import.ts");
const noop = () => {};
function demo() {
  const session = create("demo");
  const room = new HostRoom(session, noop, noop);
  const director = new Director(session, room, noop, noop);
  const live = {
    session,
    game: session.game,
    room,
    director,
    demo: true,
    online: true,
  };
  return { ...live, launch: new Launch(live) };
}
function tap(game, id, t = now()) {
  return receive(
    game,
    {
      id,
      player: id,
      round: game.round,
      roundId: game.roundId,
      local: t,
      time: t,
      error: 0,
    },
    t,
  );
}
const q = {
  id: "privata",
  tipo: "multipla",
  categoria: "Serie TV",
  domanda: "Pari?",
  corretta: "2",
  errate: ["1", "3", "5"],
  note: "segreto",
};
const pack = {
  titolo: "Prova",
  domande: [q, { ...q, id: "seconda" }],
  images: new Map(),
};
test("Passa segue il giocatore, anche dopo un riordino tardivo. Le esclusioni sono esplicite e cumulative", () => {
  const { game } = demo();
  const start = now();
  toggle(game, start);
  tap(game, "demo1", start + 10);
  pass(game, "demo1");
  tap(game, "demo0", start + 5);
  assert.equal(game.queue[0].player, "demo0");
  assert.deepEqual(game.passed, ["demo1"]);
  pass(game, "demo1");
  assert.deepEqual(game.passed, []);
  pass(game, "demo1");
  toggle(game, start + 40);
  toggle(game, start + 50, true);
  assert.equal(game.open, false);
  toggle(game, start + 40 + graceMs, true);
  assert.ok(tap(game, "demo1", start + 600));
  assert.equal(tap(game, "demo0", start + 600), "");
  pass(game, "demo0");
  toggle(game, start + 700);
  toggle(game, start + 1300, true);
  assert.deepEqual(game.excluded, ["demo0", "demo1"]);
  toggle(game, start + 1400);
  toggle(game, start + 2000);
  assert.deepEqual(game.excluded, []);
  assert.equal(tap(game, "demo0", start + 2001), "");
});
test("Una correzione compensa solo il punteggio scelto e non si può ripetere", () => {
  const { game } = demo();
  score(game, "demo0", 2);
  const id = game.history[0].id;
  score(game, "demo0", -1);
  score(game, "demo1", 1);
  const before = structuredClone(game);
  undoScore(game, id);
  undoScore(game, id);
  assert.equal(game.players[0].score, -1);
  assert.equal(game.players[1].score, 1);
  assert.deepEqual(applyUpdate(before, updateFor(game)), game);
});
test("Rilancia tutto, apertura con indizio in una sola revisione, segnalazioni e recupero singolo", async () => {
  const { game, director: d, launch, session } = demo();
  await d.install(pack);
  const kind = reroll(game, d.remaining);
  assert.equal(kind, "multipla");
  assert.equal(game.rolls, 1);
  d.select("", kind);
  assert.equal(d.current.tipo, kind);
  d.flag(d.current.id, "controlla");
  const before = structuredClone(game);
  session.receipts = { demo0: {} };
  launch.start();
  assert.equal(game.open, false);
  delete session.receipts;
  launch.start();
  assert.equal(game.open, true);
  assert.equal(game.slide.question, q.domanda);
  assert.deepEqual(applyUpdate(before, updateFor(game)), game);
  tap(game, "demo0");
  pass(game, "demo0");
  toggle(game);
  d.finish();
  assert.equal(game.passed, undefined);
  assert.equal(d.remaining.length, 1);
  assert.doesNotMatch(
    JSON.stringify(game),
    /privata|segreto|controlla|correct/,
  );
  d.restoreUsed(d.progress.last);
  assert.equal(d.remaining.length, 2);
  const zip = await flaggedZip(pack, d.progress.flags);
  const result = await readPack(new File([zip], "revisione.zip"));
  assert.equal(result.pack.domande.length, 1);
  assert.equal(result.pack.domande[0].note, "segreto\nDa rivedere · controlla");
  assert.equal(pack.domande[0].note, "segreto");
  await d.install(pack);
  assert.equal(d.progress.flags.length, 1);
});
test("Il timer parte alla prima prenotazione, si può estendere e non chiude il turno successivo", (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 10000 });
  globalThis.window = globalThis;
  const { game, room } = demo(),
    timer = room.timer;
  timer.configure({ seconds: 5, start: "first", close: true });
  toggle(game);
  room.publish();
  assert.equal(timer.running, false);
  tap(game, "demo0");
  room.publish();
  t.mock.timers.tick(1000);
  tap(game, "demo1");
  room.publish();
  assert.equal(timer.remaining, 4000);
  timer.pause();
  t.mock.timers.tick(8000);
  timer.add();
  timer.start();
  t.mock.timers.tick(8999);
  assert.equal(game.open, true);
  t.mock.timers.tick(1);
  assert.equal(game.open, false);
  timer.configure({ start: "open" });
  toggle(game, game.closed + graceMs);
  room.publish();
  assert.equal(timer.running, true);
  t.mock.timers.tick(4000);
  toggle(game);
  room.publish();
  toggle(game, game.closed + graceMs);
  room.publish();
  t.mock.timers.tick(1000);
  assert.equal(game.open, true);
  timer.reset();
  t.mock.timers.tick(10000);
  assert.equal(game.open, true);
});
test("Conto alla rovescia annullabile. Ricontrolla le conferme dell’immagine al via", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.window = globalThis;
  const { session, game, director: d, room } = demo();
  const launch = new Launch({
    session,
    director: d,
    game,
    room,
    online: true,
    demo: false,
  });
  session.countdownEnabled = true;
  await d.install({
    ...pack,
    domande: [
      {
        id: "foto",
        tipo: "luogo",
        categoria: "Serie TV",
        risposta: "segreto",
        immagine: "foto.jpg",
      },
    ],
  });
  d.select("", "luogo");
  d.active.prepared = { phase: "full", key: "file" };
  room.media.add("file", new ArrayBuffer(8));
  assert.equal(launch.ready, false);
  for (const p of game.players) {
    const link = { open: false };
    room.links.set(p.id, link);
    room.media.acknowledge("file", link);
  }
  launch.start();
  assert.ok(game.countdown);
  assert.equal(game.slide, undefined);
  launch.cancel();
  t.mock.timers.tick(3000);
  assert.equal(game.open, false);
  launch.start();
  room.links.delete("demo0");
  t.mock.timers.tick(3000);
  assert.equal(game.countdown, undefined);
  assert.equal(game.open, false);
  assert.equal(game.slide, undefined);
  const link = { open: false };
  room.links.set("demo0", link);
  room.media.acknowledge("file", link);
  launch.start();
  t.mock.timers.tick(3000);
  assert.ok(game.open);
  assert.equal(game.slide.key, "file");
});
