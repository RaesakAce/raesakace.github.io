import test from "node:test";
import assert from "node:assert/strict";
import { source } from "./source.mjs";
const { create, uid, admit, roll, toggle, receive, now } =
  await source("src/game.ts");
const { rotation, adjacent, assignTurn, movePlayer, shuffleOrder } =
  await source("src/session/turns.ts");
const { chooseCategory, chooseKind, chooseMode, rollType, reroll } =
  await source("src/quiz/draw.ts");
const { Director } = await source("src/quiz/director.ts");
const { applyUpdate, updateFor } = await source("src/session/replica.ts");
const sample = [
  {
    id: "privata",
    tipo: "canzone",
    categoria: "Serie TV",
    risposta: "segreto",
    note: "privato",
  },
  {
    id: "altra",
    tipo: "canzone",
    categoria: "Cultura Pop",
    risposta: "risposta",
  },
  {
    id: "luogo",
    tipo: "luogo",
    categoria: "Videogiochi",
    risposta: "luogo",
    immagine: "foto.png",
  },
];
test("Ordine circolare indipendente dai punti, nuovi ingressi in fondo e rientro senza duplicati", () => {
  const s = create("demo"),
    g = s.game;
  const [a, b, c, d] = g.players;
  assert.equal(adjacent(g.players, undefined, 1), a);
  assert.equal(adjacent(g.players, undefined, -1), d);
  assignTurn(g, c.id);
  s.turnOrder = movePlayer(rotation(s), 2, 0);
  assert.deepEqual(rotation(s), [c, a, b, d]);
  assert.equal(adjacent(rotation(s), g.turn, -1), d);
  assert.equal(adjacent(rotation(s), d.id, 1), c);
  assert.equal(g.turn, c.id);
  assert.deepEqual(g.players, [a, b, c, d]);
  const id = uid(),
    token = uid();
  admit(s, id, token, "Elena");
  admit(s, id, token, "Elena");
  assert.deepEqual(
    rotation(s).map((p) => p.name),
    ["Sofia", "Marta", "Luca", "Leo", "Elena"],
  );
  s.turnOrder = shuffleOrder(rotation(s));
  assert.deepEqual(new Set(s.turnOrder), new Set(g.players.map((p) => p.id)));
  assert.deepEqual(rotation(structuredClone(s)), rotation(s));
  assignTurn(g, uid());
  assert.equal(g.turn, c.id);
  assignTurn(g);
  assert.equal(g.turn, undefined);
});
test("Cambio di turno durante una prenotazione, senza modifiche alla coda o alla manche", () => {
  const g = create("demo").game;
  chooseCategory(g, undefined, "Videogiochi");
  chooseKind(g, "multipla");
  chooseMode(g, "1 v 1");
  assignTurn(g, "demo0");
  toggle(g);
  const opening = g.roundId;
  for (const p of g.players) {
    const time = now();
    assert.equal(
      receive(g, {
        id: uid(),
        round: g.round,
        roundId: opening,
        player: p.id,
        local: time,
        time,
        error: 0,
      }),
      "",
    );
    const before = structuredClone(g);
    assignTurn(g, adjacent(g.players, g.turn, 1).id);
    assert.deepEqual(applyUpdate(before, updateFor(g)), g);
    assert.deepEqual(before.queue, g.queue);
    assert.equal(opening, g.roundId);
  }
  assert.equal(g.queue.length, 4);
  assert.ok(g.open);
  const before = structuredClone(g);
  chooseMode(g, "Jolly");
  chooseCategory(g, sample, "random");
  rollType(g, sample);
  chooseKind(g, "luogo", sample);
  assert.deepEqual(g, before);
});
test("Scelte manuali e casuali, cambio categoria e combinazioni esaurite", () => {
  const g = create("demo").game;
  chooseMode(g, "Jolly");
  chooseKind(g, "canzone");
  assert.ok(
    g.history.slice(0, 2).every((e) => e.text.includes("scelta manuale")),
  );
  assert.equal(g.rolls, 0);
  assert.equal(g.quiz.rolls, 0);
  roll(g);
  rollType(g);
  assert.equal(g.modeManual, undefined);
  assert.equal(g.quiz.rolls, 1);
  chooseKind(g, "canzone");
  chooseCategory(g, sample, "Serie TV");
  chooseCategory(g, sample, "Cultura Pop");
  assert.equal(g.quiz.type, "Canzoni");
  chooseCategory(g, sample, "Videogiochi");
  assert.equal(g.quiz.type, undefined);
  chooseKind(g, "multipla", sample);
  assert.equal(g.quiz.type, undefined);
  rollType(g, sample);
  assert.equal(g.quiz.type, "Dove siamo?");
  assert.equal(g.quiz.rolls, 2);
  assert.equal(reroll(g, sample), "luogo");
  assert.equal(g.category, "Videogiochi");
  const before = structuredClone(g);
  assert.equal(reroll(g, sample.slice(0, 2)), undefined);
  rollType(g, []);
  assert.deepEqual(g, before);
  chooseCategory(g, [sample[0]], "random");
  assert.equal(g.category, "Serie TV");
  chooseCategory(g, sample, "");
  assert.equal(g.category, undefined);
});
test("La matrice aggiorna i selettori. La categoria temporanea non condiziona l’estrazione successiva", async () => {
  const s = create("demo"),
    g = s.game;
  const noop = () => {};
  const director = new Director(
    s,
    { media: { keep: noop }, publish: noop },
    noop,
    noop,
  );
  chooseKind(g, "multipla");
  await director.install({
    titolo: "mazzo",
    domande: sample,
    images: new Map(),
  });
  assert.equal(g.quiz.type, undefined);
  director.extract("Serie TV", "canzone");
  assert.equal(g.category, "Serie TV");
  assert.equal(g.quiz.type, "Canzoni");
  assert.equal(g.slide, undefined);
  assert.doesNotMatch(JSON.stringify(g), /privata|privato|segreto/);
  director.finish();
  assert.equal(g.category, "Serie TV");
  assert.equal(reroll(g, director.remaining), undefined);
  director.extract("", "canzone");
  assert.equal(g.drawnCategory, "Cultura Pop");
  director.finish();
  assert.equal(g.category, undefined);
  assert.equal(g.drawnCategory, undefined);
  assert.equal(reroll(g, director.remaining), "luogo");
});
