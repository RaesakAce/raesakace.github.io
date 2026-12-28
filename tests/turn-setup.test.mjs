import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { source } from "./source.mjs";

const { create, uid, toggle, record } = await source("src/game.ts");
const { assignTurn } = await source("src/session/turns.ts");
const { HostRoom } = await source("src/session/host.ts");

function table() {
  const session = create("demo");
  const room = new HostRoom(
    session,
    () => {},
    () => {},
  );
  const game = session.game;
  function join(name) {
    const link = new EventEmitter();
    link.open = true;
    const messages = [];
    link.send = (m) => messages.push(structuredClone(m));
    room.accept(link, () => true);
    const id = uid();
    link.emit("data", { type: "hello", id, token: uid(), name });
    return {
      id,
      messages,
      request(action, extra = {}) {
        link.emit("data", { type: "turn", rev: game.rev, action, ...extra });
      },
    };
  }
  const first = join("Irene"),
    second = join("Dario");
  function turn(id) {
    assignTurn(game, id);
    room.publish();
  }
  return { room, game, first, second, turn };
}

test("Solo il canale di turno può scegliere. Scarta duplicati e comandi di turni precedenti", () => {
  const { game, first, second, turn, room } = table();
  first.request("mode");
  assert.equal(game.rolls, 0);
  turn(first.id);
  const rev = game.rev;
  second.request("mode", { player: first.id });
  first.request("category", { category: "random" });
  first.request("category", { category: "" });
  first.request("category", { category: "inesistente" });
  first.request("manual");
  assert.equal(game.rev, rev);
  first.request("mode", { mode: "scelta arbitraria" });
  first.request("mode", { rev });
  assert.equal(game.rolls, 1);
  assert.notEqual(game.mode, "scelta arbitraria");
  const before = game.rev;
  turn(second.id);
  turn(first.id);
  first.request("mode", { rev: before });
  assert.equal(game.rolls, 1);
  game.countdown = Date.now() + 3000;
  record(game, "Conto alla rovescia");
  room.publish();
  assert.equal(game.turnCategories, undefined);
  first.request("mode");
  delete game.countdown;
  toggle(game);
  room.publish();
  first.request("mode");
  first.request("category", { category: "Serie TV" });
  assert.equal(game.category, undefined);
  assert.equal(game.rolls, 1);
});

test("Il mazzo limita categorie e tiri, blocca le scelte in anteprima e resta privato", async () => {
  const { game, first, turn, room } = table();
  const d = room.director;
  turn(first.id);
  assert.equal(game.turnCategories.length, 5);
  await d.install({
    titolo: "Riservato",
    images: new Map(),
    domande: [
      {
        id: "privata",
        tipo: "canzone",
        categoria: "Serie TV",
        risposta: "segreto",
      },
      {
        id: "altra",
        tipo: "luogo",
        categoria: "Cultura Pop",
        immagine: "foto.png",
        risposta: "luogo",
      },
    ],
  });
  assert.deepEqual(game.turnCategories, ["Cultura Pop", "Serie TV"]);
  first.request("category", { category: "Videogiochi" });
  assert.equal(game.category, undefined);
  first.request("category", { category: "Serie TV" });
  first.request("kind");
  assert.equal(game.quiz.type, "Canzoni");
  d.extract("Serie TV", "canzone");
  assert.equal(game.turnCategories, undefined);
  assert.equal(game.slide, undefined);
  const rev = game.rev;
  first.request("mode");
  first.request("kind");
  first.request("category", { category: "Cultura Pop" });
  assert.equal(game.rev, rev);
  d.finish();
  assert.deepEqual(game.turnCategories, ["Cultura Pop"]);
  first.request("kind");
  assert.equal(game.quiz.rolls, 1);
  first.request("category", { category: "Cultura Pop" });
  assert.equal(game.quiz.type, undefined);
  first.request("kind");
  assert.equal(game.quiz.type, "Dove siamo?");
  d.restoreUsed("privata");
  assert.deepEqual(game.turnCategories, ["Cultura Pop", "Serie TV"]);
  assert.doesNotMatch(
    JSON.stringify(first.messages),
    /Riservato|privata|segreto|foto\.png/,
  );
  turn(undefined);
  assert.equal(game.turnCategories, undefined);
});
