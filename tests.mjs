import worker from "./worker/index.mjs";
import { createHash, randomBytes } from "node:crypto";
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { EventEmitter } from "node:events";
import { webcrypto } from "node:crypto";
globalThis.crypto ??= webcrypto;
async function source(path) {
  const result = await build({
    entryPoints: [path],
    bundle: true,
    format: "esm",
    write: false,
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(result.outputFiles[0].contents).toString("base64")
  );
}
const {
  faces,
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
const { selectedRoute } = await source("src/route.ts");
const pathStats = (local, remote, legacy = false) => ({
  getStats: async () =>
    new Map([
      [
        "unused",
        {
          type: "candidate-pair",
          state: "succeeded",
          nominated: true,
          localCandidateId: "relay",
          remoteCandidateId: "remote",
        },
      ],
      ["relay", { candidateType: "relay" }],
      [
        "transport",
        {
          type: "transport",
          selectedCandidatePairId: legacy ? undefined : "active",
        },
      ],
      [
        "active",
        {
          type: "candidate-pair",
          id: "active",
          selected: legacy,
          localCandidateId: "local",
          remoteCandidateId: "remote",
        },
      ],
      ["local", { candidateType: local }],
      ["remote", { candidateType: remote }],
    ]),
});
assert.equal(await selectedRoute(pathStats("host", "srflx")), "Diretta");
assert.equal(await selectedRoute(pathStats("prflx", "relay")), "TURN");
assert.equal(await selectedRoute(pathStats("relay", "host", true)), "TURN");
assert.equal(
  await selectedRoute(pathStats("host", undefined)),
  "Percorso non rilevabile",
);
assert.equal(
  await selectedRoute({
    getStats: async () => {
      throw Error();
    },
  }),
  "Percorso non rilevabile",
);
assert.equal(
  await selectedRoute({
    sctp: {
      transport: {
        iceTransport: {
          getSelectedCandidatePair: () => ({
            local: { type: "relay" },
            remote: { type: "host" },
          }),
        },
      },
    },
  }),
  "TURN",
);
console.log("OK · percorso ICE selezionato, relay remoto, percorso ignoto");
const { ClockSync } = await source("src/sync.ts");
const { updateFor, applyUpdate } = await source("src/replica.ts");
assert.deepEqual(faces, [
  "Normale",
  "Normale",
  "Normale",
  "1 v 1",
  "Jolly",
  "Tutti contro tutti",
]);
assert.deepEqual(sample(1000, 1130, 1135, 1065), {
  rtt: 60,
  offset: 100,
  at: 1065,
});
const host = create("host"),
  g = host.game;
for (let i = 0; i < 12; i++)
  assert.equal(admit(host, uid(), uid(), "Giocatore " + i), "");
assert.match(admit(host, uid(), uid(), "Extra"), /piena/);
const [a, b] = g.players;
score(g, a.id, -1);
assert.equal(admit(host, a.id, host.keys[a.id], a.name), "");
assert.equal(g.players.length, 12);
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
  bytes += Buffer.byteLength(JSON.stringify(change)) * 12;
  assert.equal(
    applyUpdate(replica, { ...change, rev: change.rev + 1 }),
    undefined,
  );
  replica = applyUpdate(replica, change);
  assert.deepEqual(replica, g);
}
assert.ok(bytes < 80000);
console.log(
  "OK · delta con cronologia piena:",
  bytes,
  "byte JSON per 12 tocchi × 12 destinatari",
);

await import("fake-indexeddb/auto");
globalThis.location = { pathname: "/martigiochi/" };
const values = new Map();
globalThis.localStorage = {
  getItem: (key) => values.get(key),
  setItem: (key, v) => values.set(key, v),
};
const { save, saved } = await source("src/storage.ts");
await save(host);
assert.equal((await saved()).game.rev, g.rev);
const tx = IDBDatabase.prototype.transaction;
IDBDatabase.prototype.transaction = function () {
  throw new Error("storage suspended");
};
score(g, a.id, 1);
await save(host);
assert.equal((await saved()).game.rev, g.rev);
IDBDatabase.prototype.transaction = tx;
assert.equal((await saved()).game.rev, g.rev);
const put = IDBObjectStore.prototype.put;
IDBObjectStore.prototype.put = function (...args) {
  const request = put.apply(this, args);
  queueMicrotask(() => {
    try {
      this.transaction.abort();
    } catch {}
  });
  return request;
};
score(g, a.id, 1);
await save(host);
IDBObjectStore.prototype.put = put;
assert.equal((await saved()).game.rev, g.rev);
console.log(
  "OK · fallback dopo errore di lettura, scrittura e abort della transazione",
);
let deliver = (channel, msg) => [1];
const peers = new Map();
class Channel extends EventEmitter {
  open = true;
  send(data) {
    const copy = structuredClone(data);
    for (const delay of deliver(this, copy))
      setTimeout(() => {
        if (this.open) this.other.emit("data", copy);
      }, delay);
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.other.close();
    this.emit("close");
  }
}
class FakePeer extends EventEmitter {
  links = [];
  constructor(id, options) {
    super();
    this.servers = options.config.iceServers;
    this.id = id;
    peers.set(id, this);
    setTimeout(() => this.emit("open", id), 1);
  }
  connect(target) {
    const c = new Channel(),
      d = new Channel();
    c.other = d;
    d.other = c;
    this.links.push(c);
    setTimeout(() => {
      const peer = peers.get(target);
      if (!peer) return;
      peer.links.push(d);
      peer.emit("connection", d);
      c.emit("open");
    }, 1);
    return c;
  }
  reconnect() {
    this.disconnected = false;
    this.emit("open", this.id);
  }
  destroy() {
    peers.delete(this.id);
    this.links.forEach((c) => c.close());
  }
}
const html = readFileSync("martiGiochi.html", "utf8");
assert.match(html, /<title>martiGiochi!<\/title>/);
assert.doesNotMatch(html, /cdn\.jsdelivr\.net\/npm\/peerjs|<script[^>]+src=/i);
assert.match(html, /=== PeerJS ===/);
const script = html.match(/<script type="module">([\s\S]*)<\/script>/)[1];
const pause = (ms = 25) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(condition, label) {
  const deadline = Date.now() + 5000;
  while (!condition() && Date.now() < deadline) await pause();
  assert.ok(condition(), label);
}
function session(app) {
  return JSON.parse(app.win.localStorage.getItem("scatto-quiz-v1-/quiz/last"));
}
const windows = [];
async function browser(query = "", storage = {}, request) {
  const win = new JSDOM('<div id="root"></div>', {
    runScripts: "outside-only",
    pretendToBeVisual: true,
    url: "https://test.invalid/quiz/" + query,
  }).window;
  windows.push(win);
  for (const [k, v] of Object.entries(storage)) win.localStorage.setItem(k, v);
  win.Peer = FakePeer;
  win.fetch = request;
  win.TextEncoder = TextEncoder;
  win.eval(script);
  const doc = win.document;
  await waitFor(
    () => doc.querySelector(".home"),
    "La schermata iniziale deve essere pronta",
  );
  const app = {
    win,
    doc,
    text: () => doc.body.textContent,
    click: async (label) => {
      const button = Array.from(doc.querySelectorAll("button"))
        .reverse()
        .find(
          (b) =>
            b.textContent.trim() === label ||
            b.getAttribute("aria-label") === label,
        );
      assert.ok(button && !button.disabled, label + " · " + app.text());
      button.click();
      await pause();
    },
    write: (value) => {
      const input = doc.querySelector('input[maxlength="18"]');
      assert.ok(input, doc.body.innerHTML.slice(-2400));
      Object.getOwnPropertyDescriptor(
        win.HTMLInputElement.prototype,
        "value",
      ).set.call(input, value);
      input.dispatchEvent(new win.Event("input", { bubbles: true }));
    },
  };
  return app;
}
try {
  const privateToken = randomBytes(32).toString("hex");
  const env = {
    TURN_KEY_ID: "test",
    TURN_KEY_API_TOKEN: "test",
    HOST_HASH: createHash("sha256").update(privateToken).digest("hex"),
    INVITE_SECRET: randomBytes(32).toString("hex"),
    ISSUANCE: { limit: async () => ({ success: true }) },
  };
  const relayRequests = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    Response.json({
      iceServers: [
        {
          urls: ["turns:turn.cloudflare.com:443?transport=tcp"],
          username: "test",
          credential: "temporary",
        },
      ],
    });
  async function request(url, init) {
    relayRequests.push(new URL(url).pathname);
    if (new URL(url).origin !== "https://martigiochi-turn.raesak.workers.dev")
      throw Error();
    return worker.fetch(
      new Request(url, {
        method: init.method,
        headers: { ...init.headers, Origin: "https://git.raesak.cloud" },
      }),
      env,
    );
  }
  const provisioned = await browser("#attiva=" + privateToken, {}, request);
  await waitFor(
    () => provisioned.text().includes("Relay abilitato"),
    "Attivazione",
  );
  assert.equal(provisioned.win.location.hash, "");
  const tablet = await browser(
    "",
    { ...provisioned.win.localStorage },
    request,
  );
  await tablet.click("Crea stanza");
  const room = tablet.doc.querySelector(".strip b").textContent;
  assert.equal(peers.get("scatto-v1-" + room).servers.length, 3);
  assert.ok(!JSON.stringify(session(tablet)).includes(privateToken));
  await tablet.click("Invita");
  const link = new URL(tablet.doc.querySelector(".invite input").value);
  assert.ok(!link.href.includes(privateToken));
  assert.ok(link.hash.startsWith("#invito=v1." + room));
  const visitor = await browser(link.search + link.hash, {}, request);
  assert.equal(visitor.win.location.hash, "");
  visitor.write("Alice");
  await pause();
  await visitor.click("Entra");
  await waitFor(() => tablet.text().includes("Alice"), "Invito relay");
  const alice = peers.get("scatto-v1-" + room).links[0];
  alice.peerConnection = pathStats("host", "relay");
  alice.other.peerConnection = pathStats("relay", "host");
  await tablet.click("Chiudi pannello");
  await tablet.click("Stato rete");
  await visitor.click("Stato rete");
  for (const app of [tablet, visitor])
    assert.equal(app.doc.querySelector(".route")?.textContent, "TURN");
  alice.peerConnection = pathStats("host", "host");
  await waitFor(
    () => tablet.doc.querySelector(".route")?.textContent === "Diretta",
    "Cambio di percorso durante la partita",
  );
  await tablet.click("Chiudi pannello");
  await visitor.click("Chiudi pannello");
  assert.deepEqual(relayRequests, ["/activate", "/ice", "/ice"]);
  assert.ok(!JSON.stringify(visitor.win.localStorage).includes("invito"));
  const direct = await browser("", {}, request);
  await direct.click("Crea stanza");
  const directCode = direct.doc.querySelector(".strip b").textContent;
  assert.equal(peers.get("scatto-v1-" + directCode).servers.length, 2);
  assert.equal(relayRequests.length, 3);
  const offline = await browser(
    "",
    { ...provisioned.win.localStorage },
    async () => {
      throw Error();
    },
  );
  await offline.click("Crea stanza");
  const offlineRoom = offline.doc.querySelector(".strip b").textContent;
  assert.equal(peers.get("scatto-v1-" + offlineRoom).servers.length, 2);
  await offline.click("Stato rete");
  assert.match(offline.text(), /Relay non disponibile/);
  globalThis.fetch = originalFetch;
  for (const app of [tablet, visitor, direct, provisioned, offline])
    app.win.close();
  peers.clear();
  console.log(
    "OK · attivazione, QR firmato, visitatori pubblici e fallback diretto",
  );
  let admin = await browser();
  assert.equal(admin.doc.querySelector(".logo").textContent, "martiGiochi!");
  assert.doesNotMatch(admin.text(), /quiz tra amici/i);
  await admin.click("Prova in solitaria");
  await admin.click("Lancia");
  await admin.click("Apri buzzer");
  await admin.click("Marta");
  await admin.click("Chiudi buzzer");
  assert.match(admin.text(), /Locale /);
  await admin.click("Aggiungi un punto a Marta");
  assert.equal(admin.doc.querySelector(".points").textContent, "1");
  await admin.click("Esci");
  await admin.click("Esci");
  await admin.click("Crea stanza");
  const code = admin.doc.querySelector(".strip b").textContent;
  await admin.click("Invita");
  assert.match(admin.doc.querySelector("img").src, /^data:image\/svg/);
  await admin.click("Chiudi pannello");
  // Hold all clock replies until the turn is open on every phone.
  deliver = (_, m) => (m.type === "pong" ? [] : [1]);
  const clients = await Promise.all(
    Array.from({ length: 12 }, async (_, i) => {
      const client = await browser("?stanza=" + code);
      client.write("Nome" + i);
      await pause();
      await client.click("Entra");
      return client;
    }),
  );
  await waitFor(
    () => admin.doc.querySelectorAll(".points").length === 12,
    "12 ingressi",
  );
  await admin.click("Apri buzzer");
  await waitFor(
    () => clients.every((c) => c.doc.querySelector(".bigbuzz:enabled")),
    "Buzzer attivi senza campioni",
  );
  const slow = clients[0];
  const originalOrigin = slow.win.performance.timeOrigin;
  const skew = 2500;
  Object.defineProperty(slow.win.performance, "timeOrigin", {
    value: originalOrigin + skew,
    configurable: true,
  });
  const press = new slow.win.PointerEvent("pointerdown", {
    bubbles: true,
    isPrimary: true,
    button: 0,
  });
  const pressedAt = slow.win.performance.now();
  Object.defineProperty(press, "timeStamp", { value: pressedAt });
  const button = slow.doc.querySelector(".bigbuzz");
  button.dispatchEvent(press);
  button.click();
  const raw = session(slow).pending;
  assert.equal(raw.local, originalOrigin + skew + pressedAt);
  assert.equal(raw.time, undefined);
  await waitFor(
    () => admin.text().includes("Tocchi in sincronizzazione · Nome0"),
    "Ricezione del tocco",
  );
  const arrived = session(admin).receipts[raw.player].arrived;
  assert.ok(slow.doc.querySelector(".bigbuzz:disabled"));
  await pause(100);
  await clients[1].click("Prenotati");
  await admin.click("Chiudi buzzer");
  await pause(550);
  assert.equal(session(admin).receipts[raw.player].arrived, arrived);
  assert.equal(session(admin).game.queue.length, 0);
  let firstBuzz;
  deliver = (_, msg) => {
    if (msg.type === "buzz") firstBuzz ??= msg.b.id;
    if (msg.type === "ping" && msg.touch?.id === raw.id && !firstBuzz)
      return [];
    return [1];
  };
  await waitFor(
    () => admin.doc.querySelectorAll(".rank").length === 2,
    "Correzione oltre la tolleranza",
  );
  const [corrected, later] = session(admin).game.queue;
  assert.equal(firstBuzz, later.id);
  assert.equal(corrected.id, raw.id);
  assert.equal(corrected.local, raw.local);
  assert.ok(
    Math.abs(corrected.time - (raw.local - skew)) <= corrected.error + 2,
  );
  await waitFor(
    () => slow.text().includes("Ricevuto"),
    "Conferma dopo il sync",
  );
  assert.deepEqual(session(admin).receipts, {});
  delete slow.win.performance.timeOrigin;
  deliver = () => [1];
  for (const client of clients)
    client.win.dispatchEvent(new client.win.Event("online"));
  await waitFor(
    () => clients.every((c) => c.text().includes("Connesso")),
    "Risincronizzazione",
  );
  console.log(
    "OK · buzzer durante il sync, orologi sfalsati, ordine corretto dopo la chiusura",
  );
  assert.equal(admin.doc.querySelectorAll(".points").length, 12);
  await admin.click("Apri buzzer");
  const hostPeer = peers.get("scatto-v1-" + code);
  const oldSnapshot = JSON.parse(
    admin.win.localStorage.getItem("scatto-quiz-v1-/quiz/last"),
  ).game;
  let delayedPlayer,
    attempts = 0,
    missingAck = 0;
  deliver = (channel, msg) => {
    if (msg.type === "buzz") {
      delayedPlayer ??= msg.b.player;
      if (msg.b.player === delayedPlayer && ++attempts < 3) return [];
      return [2, 12];
    }
    if (msg.type === "ack") {
      missingAck++;
      return [];
    }
    return [1];
  };
  await Promise.all(clients.map((client) => client.click("Prenotati")));
  await admin.click("Chiudi buzzer");
  assert.ok(admin.text().includes("Attendo gli ultimi tocchi"));
  await pause(450);
  assert.equal(admin.doc.querySelectorAll(".rank").length, 12);
  assert.ok(attempts >= 3 && missingAck >= 12);
  assert.ok(clients.every((c) => c.text().includes("Ricevuto")));
  for (const channel of hostPeer.links)
    channel.send({ type: "game", game: oldSnapshot });
  await pause();
  assert.ok(clients.every((c) => c.text().includes("Ricevuto")));

  let skipped,
    requests = 0;
  deliver = (channel, msg) => {
    if (msg.type === "update" && !skipped) {
      skipped = channel;
      return [];
    }
    if (msg.type === "sync") requests++;
    return [1];
  };
  await admin.click("Aggiungi un punto a Nome1");
  await admin.click("Aggiungi un punto a Nome0");
  await pause(60);
  assert.match(clients[0].text(), /1 pt/);
  assert.ok(requests > 0);
  deliver = () => [1];
  hostPeer.disconnected = true;
  hostPeer.emit("disconnected");
  await pause(1600);
  assert.equal(hostPeer.disconnected, false);
  assert.equal(peers.get("scatto-v1-" + code), hostPeer);
  await clients[0].click("Esci");
  await clients[0].click("Esci");
  await clients[0].click("Riprendi " + code + " · Nome0");
  await pause(500);
  assert.match(clients[0].text(), /1 pt/);
  assert.equal(admin.doc.querySelectorAll(".points").length, 12);
  await admin.click("Apri buzzer");
  deliver = (_, m) => (m.type === "buzz" ? [] : [1]);
  await clients[1].click("Prenotati");
  const persisted = { ...clients[1].win.localStorage };
  const pending = JSON.parse(persisted["scatto-quiz-v1-/quiz/last"]).pending;
  assert.ok(pending?.id);
  await clients[1].click("Esci");
  await clients[1].click("Esci");
  clients[1].win.close();
  deliver = () => [1];
  clients[1] = await browser("", persisted);
  await clients[1].click("Riprendi " + code + " · Nome1");
  await pause(150);
  const recovered = JSON.parse(
    admin.win.localStorage.getItem("scatto-quiz-v1-/quiz/last"),
  );
  assert.deepEqual(recovered.game.queue, [pending]);
  assert.ok(recovered.game.open);
  const adminStorage = { ...admin.win.localStorage };
  hostPeer.destroy();
  admin.win.close();
  admin = await browser("", adminStorage);
  await admin.click("Riprendi " + code + " · Admin");
  await pause(2100);
  assert.match(admin.text(), /Apri buzzer/);
  assert.equal(admin.doc.querySelectorAll(".points").length, 12);
  assert.match(clients[0].text(), /1 pt/);
  assert.match(clients[1].text(), /Connesso/);
  console.log("OK · host ripristinato, turno sospeso, QR generato");
  await admin.click("Apri buzzer");
  deliver = (_, msg) => (msg.type === "pong" ? [] : [1]);
  const resuming = clients[2];
  resuming.win.dispatchEvent(new resuming.win.Event("online"));
  await resuming.click("Prenotati");
  const savedTouch = session(resuming).pending;
  assert.ok(savedTouch.id && savedTouch.time === undefined);
  const savedGuest = { ...resuming.win.localStorage };
  await admin.click("Chiudi buzzer");
  await resuming.click("Esci");
  await resuming.click("Esci");
  resuming.win.close();
  await pause(520);
  deliver = () => [1];
  clients[2] = await browser("", savedGuest);
  await clients[2].click("Riprendi " + code + " · Nome2");
  await waitFor(
    () => clients[2].text().includes("Ricevuto"),
    "Ripresa durante il sync",
  );
  const [restored] = session(admin).game.queue;
  assert.equal(restored.local, savedTouch.local);
  assert.equal(restored.id, savedTouch.id);
  assert.ok(Number.isFinite(restored.time));
  console.log(
    "OK · tocco in sincronizzazione recuperato dopo refresh a buzzer chiuso",
  );
  await admin.click("Apri buzzer");
  deliver = (_, msg) => (msg.type === "pong" ? [] : [1]);
  const interrupted = clients[3];
  interrupted.win.dispatchEvent(new interrupted.win.Event("online"));
  await interrupted.click("Prenotati");
  await waitFor(
    () => admin.text().includes("Tocchi in sincronizzazione"),
    "Tocco in attesa",
  );
  await admin.click("Chiudi buzzer");
  await waitFor(() => admin.text().includes("Apri buzzer"), "Fine tolleranza");
  await admin.click("Apri buzzer");
  await waitFor(
    () => interrupted.doc.querySelector(".bigbuzz:enabled"),
    "Nuovo turno durante la sincronizzazione",
  );
  assert.equal(session(interrupted).pending, undefined);
  assert.equal(session(admin).receipts, undefined);
  deliver = () => [1];
  await interrupted.click("Prenotati");
  await waitFor(
    () => interrupted.text().includes("Ricevuto"),
    "Conferma nel nuovo turno",
  );
  assert.equal(session(admin).game.queue.length, 1);
  console.log(
    "OK · app compilata, demo, 12 giocatori simulati, buzzer, punti e rientro",
  );
} finally {
  windows.forEach((w) => w.close());
}
