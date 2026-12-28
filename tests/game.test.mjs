import assert from "node:assert/strict";
import { source } from "./source.mjs";
const {
  faces,
  quizTypes,
  rollQuiz,
  create,
  admit,
  uid,
  score,
  toggle,
  receive,
  now,
  sample,
  roll,
  record,
  possibleTies,
} = await source("src/game.ts");
const { ClockSync } = await source("src/network/sync.ts");
const { updateFor, applyUpdate } = await source("src/session/replica.ts");
assert.deepEqual(faces, [
  "Normale",
  "Normale",
  "Normale",
  "1 v 1",
  "Jolly",
  "Tutti contro tutti",
]);
assert.deepEqual(quizTypes, [
  "Risposta Multipla",
  "Canzoni",
  "Dove siamo?",
  "Chi è?",
]);
const dice = create("host").game;
assert.equal(dice.quiz, undefined);
roll(dice);
const legacy = structuredClone(dice);
rollQuiz(dice);
assert.equal(dice.mode, legacy.mode);
assert.equal(dice.rolls, legacy.rolls);
assert.equal(dice.quiz.rolls, 1);
assert.ok(quizTypes.includes(dice.quiz.type));
assert.ok(dice.history[0].text.includes(dice.quiz.type));
assert.deepEqual(applyUpdate(legacy, updateFor(dice)), dice);
rollQuiz(dice);
assert.equal(dice.quiz.rolls, 2);
const quiz = structuredClone(dice.quiz);
roll(dice);
assert.deepEqual(dice.quiz, quiz);
toggle(dice);
const locked = structuredClone(dice);
rollQuiz(dice);
assert.deepEqual(dice, locked);

assert.deepEqual(sample(1000, 1130, 1135, 1065), {
  rtt: 60,
  offset: 100,
  at: 1065,
});
const host = create("host"),
  g = host.game;
const playerCount = 32;
for (let i = 0; i < playerCount; i++)
  assert.equal(admit(host, uid(), uid(), "Giocatore " + i), "");
assert.match(admit(host, uid(), uid(), "Giocatore 16"), /già in uso/);
const [a, b] = g.players;
score(g, a.id, -1);
assert.equal(admit(host, a.id, host.keys[a.id], a.name), "");
assert.equal(g.players.length, playerCount);
assert.equal(a.score, -1);
roll(g);
toggle(g);
roll(g);
assert.equal(g.rolls, 1);
function touch(player, delay) {
  return {
    id: uid(),
    round: 1,
    roundId: g.roundId,
    time: g.opened + delay,
    local: now(),
    error: 3,
    player: player.id,
  };
}
const first = touch(a, 10),
  second = touch(b, 70);
receive(g, second);
receive(g, first);
receive(g, first);
assert.deepEqual(g.queue, [first, second]);
toggle(g);
assert.equal(g.queue.length, 2);
assert.equal(
  receive(g, touch(g.players[2], 1000), g.closed + 800),
  "Fuori tempo",
);
// Arrival deadline and corrected event time are independent checks.
const onTime = touch(g.players[2], 0);
assert.equal(receive(g, onTime, g.closed + 501), "Fuori tempo");
assert.equal(receive(g, onTime, g.closed + 500), "");
assert.equal(receive(g, onTime, g.closed + 900), "");
assert.equal(g.queue.filter((b) => b.id === onTime.id).length, 1);
const closedRound = g.roundId;
toggle(g, g.closed + 499);
assert.equal(g.open, false);
assert.equal(g.roundId, closedRound);
toggle(g, g.closed + 501);
assert.notEqual(g.roundId, closedRound);
assert.equal(receive(g, first), "Turno superato");
assert.equal(g.queue.length, 0);
console.log(
  "OK · dado, punteggi, capacità, sincronizzazione, ordine, duplicati e turni",
);
const intervals = [
  { time: 100, error: 90 },
  { time: 140, error: 2 },
  { time: 160, error: 2 },
];
assert.deepEqual(possibleTies(intervals, 2), [intervals[0]]);

const sync = new ClockSync();
function probe(t, offset, rtt) {
  const { seq } = sync.probe(t);
  assert.ok(
    sync.reply(seq, t + offset + rtt / 2, t + offset + rtt / 2, t + rtt),
  );
  assert.equal(sync.reply(seq, t, t, t + rtt), false);
}
for (const t of [100, 200, 300]) probe(t, 12, 8);
assert.ok(sync.ready(310));
assert.equal(sync.best(310).offset, 12);
probe(400, 12, 200);
assert.equal(sync.ready(600), false);
assert.equal(sync.best(600).rtt, 200);
probe(700, 500, 10);
assert.equal(sync.best(710).offset, 500);
assert.equal(sync.best(8000), undefined);
const oldProbe = sync.probe(8100);
sync.reset();
assert.equal(sync.reply(oldProbe.seq, 8110, 8110, 8120), false);

for (let i = 0; i < 150; i++) record(g, "Cronologia " + i);
let replica = structuredClone(g);
let bytes = 0;
for (const player of g.players) {
  const buzz = { ...touch(player, 0), round: g.round };
  assert.equal(receive(g, buzz), "");
  const change = updateFor(g, buzz);
  // A single reservation must stay small even with a large roster and full history.
  const size = Buffer.byteLength(JSON.stringify(change));
  assert.ok(size < 550);
  bytes += size * playerCount;
  assert.equal(
    applyUpdate(replica, { ...change, rev: change.rev + 1 }),
    undefined,
  );
  replica = applyUpdate(replica, change);
  assert.deepEqual(replica, g);
}
console.log(
  "OK · delta con cronologia piena:",
  bytes,
  `byte JSON per ${playerCount} tocchi × ${playerCount} destinatari`,
);
