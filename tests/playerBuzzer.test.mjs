import assert from "node:assert/strict";
import { test } from "node:test";
import { source } from "./source.mjs";

const { create, now, toggle, graceMs } = await source("src/game.ts");
const { PlayerBuzzer } = await source("src/session/playerBuzzer.ts");

function setup(t) {
  // Use real monotonic timestamps, but never let a scheduled retry race the test.
  globalThis.window = { setTimeout: () => 0 };
  const session = create("guest", "ABCDE", "Marta");
  toggle(session.game);
  const sent = [];
  const host = { open: true, send: (m) => sent.push(m) };
  const buzzer = new PlayerBuzzer(
    session,
    () => {},
    () => {},
  );
  t.after(() => {
    buzzer.stop();
    delete globalThis.window;
  });
  return { session, buzzer, host, sent };
}

test("Un tocco durante il sync usa il primo campione successivo alla pressione", (t) => {
  const { session, buzzer, host, sent } = setup(t);
  buzzer.connect(host, now());
  buzzer.tick(now());
  const early = sent[0];
  assert.equal(early.type, "ping");
  assert.equal(buzzer.canBuzz, true);
  const press = performance.now();
  buzzer.buzz(press);
  const probe = sent.at(-1);
  assert.equal(probe.type, "ping");
  assert.equal(probe.touch.local, performance.timeOrigin + press);
  assert.equal(buzzer.canBuzz, false);
  assert.equal(
    buzzer.pong({ ...early, t2: early.t1, t3: early.t1 }, early.t1 + 5),
    false,
  );
  assert.equal(session.pending.time, undefined);
  const hostTime = probe.t1 + 51;
  assert.equal(
    buzzer.pong({ ...probe, t2: hostTime, t3: hostTime }, probe.t1 + 2),
    true,
  );
  const { type, b } = sent.at(-1);
  assert.equal(type, "buzz");
  assert.equal(b.id, probe.touch.id);
  assert.equal(b.time, probe.touch.local + 50);
  buzzer.acknowledge({ id: b.id, error: "" });
  assert.equal(session.pending.id, b.id);
  buzzer.reconcile({ ...session.game, queue: [b] });
  assert.equal(session.pending, undefined);
});

test("Al rientro si ritrasmette solo un tocco ancora in attesa nello stesso turno", (t) => {
  const { session, buzzer, host, sent } = setup(t);
  buzzer.connect(host, now());
  buzzer.disconnect();
  buzzer.buzz(performance.now());
  const id = session.pending.id;
  assert.equal(sent.length, 0);
  buzzer.reconcile(structuredClone(session.game));
  buzzer.connect(host, now());
  assert.equal(sent.length, 1);
  assert.equal(sent[0].touch.id, id);
  buzzer.disconnect();
  const next = structuredClone(session.game);
  toggle(next);
  toggle(next, next.closed + graceMs);
  assert.notEqual(next.roundId, session.game.roundId);
  buzzer.reconcile(next);
  session.game = next;
  buzzer.connect(host, now());
  assert.equal(session.pending, undefined);
  assert.equal(sent.length, 1);
  assert.equal(buzzer.canBuzz, true);
});
