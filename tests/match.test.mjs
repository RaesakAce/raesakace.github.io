import assert from "node:assert/strict";
import {
  network,
  browser,
  closeBrowsers,
  pause,
  peers,
  session,
  waitFor,
} from "./browser.mjs";
const playerCount = 20;

// The home screen renders before the saved session is read from storage.
async function resume(app, code, name) {
  const label = "Riprendi " + code + " · " + name;
  await waitFor(() => app.text().includes(label), label);
  await app.click(label);
}

try {
  let admin = await browser();
  assert.equal(admin.doc.querySelector(".logo").textContent, "martiGiochi™");
  assert.doesNotMatch(admin.text(), /quiz tra amici/i);
  await admin.click("Prova in solitaria");
  await admin.click("Lancia modalità");
  await admin.click("Lancia tipo di quiz");
  assert.equal(admin.doc.querySelectorAll(".dice .toss").length, 2);
  await admin.click("Apri buzzer");
  await admin.click("Marta");
  await admin.click("Chiudi buzzer");
  assert.match(admin.text(), /Locale /);
  await admin.click("Aggiungi un punto a Marta");
  assert.equal(admin.doc.querySelector(".points").textContent, "1");
  await admin.click("Esci");
  await admin.click("Esci");
  const code = await admin.createRoom();
  await admin.click("Invita");
  assert.match(admin.doc.querySelector("img").src, /^data:image\/svg/);
  await admin.click("Chiudi pannello");
  // Hold all clock replies until the turn is open on every phone.
  network.deliver = (_, m) => (m.type === "pong" ? [] : [1]);
  const clients = await Promise.all(
    Array.from({ length: playerCount }, async (_, i) => {
      const client = await browser("?stanza=" + code);
      client.write("Nome" + i);
      await pause();
      await client.click("Entra");
      return client;
    }),
  );
  await waitFor(
    () => admin.doc.querySelectorAll(".points").length === playerCount,
    `${playerCount} ingressi`,
  );
  assert.ok(admin.text().includes(`${playerCount} giocatori`));
  await admin.click("Lancia tipo di quiz");
  const quiz = session(admin).game.quiz;
  await waitFor(
    () =>
      clients.every(
        (client) =>
          client.doc.querySelector('[aria-label="Tipo di quiz"] h2')
            ?.textContent === quiz.type,
      ),
    "Il tipo di quiz deve coincidere su tutti i telefoni",
  );
  assert.ok(
    clients.every((client) => !client.doc.querySelector(".dice button")),
  );
  await admin.click("Apri buzzer");
  assert.equal(admin.doc.querySelectorAll(".dice button:disabled").length, 2);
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
  network.deliver = (_, msg) => {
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
  network.deliver = () => [1];
  for (const client of clients)
    client.win.dispatchEvent(new client.win.Event("online"));
  await waitFor(
    () => clients.every((c) => c.text().includes("Connesso")),
    "Risincronizzazione",
  );
  console.log(
    "OK · buzzer durante il sync, orologi sfalsati, ordine corretto dopo la chiusura",
  );
  assert.equal(admin.doc.querySelectorAll(".points").length, playerCount);
  await admin.click("Apri buzzer");
  const hostPeer = peers.get("scatto-v1-" + code);
  const oldSnapshot = JSON.parse(
    admin.win.localStorage.getItem("scatto-quiz-v1-/quiz/last"),
  ).game;
  let delayedPlayer,
    attempts = 0,
    missingAck = 0;
  network.deliver = (channel, msg) => {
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
  await waitFor(
    () => clients.every((c) => c.text().includes("Ricevuto")),
    "Tutti i giocatori devono ricevere conferma anche se gli ACK si perdono",
  );
  assert.equal(admin.doc.querySelectorAll(".rank").length, playerCount);
  assert.ok(attempts >= 3 && missingAck >= playerCount);
  for (const channel of hostPeer.links)
    channel.send({ type: "game", game: oldSnapshot });
  await pause();
  assert.ok(clients.every((c) => c.text().includes("Ricevuto")));

  let skipped,
    requests = 0;
  network.deliver = (channel, msg) => {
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
  network.deliver = () => [1];
  hostPeer.disconnected = true;
  hostPeer.emit("disconnected");
  await pause(1600);
  assert.equal(hostPeer.disconnected, false);
  assert.equal(peers.get("scatto-v1-" + code), hostPeer);
  await clients[0].click("Esci");
  await clients[0].click("Esci");
  await resume(clients[0], code, "Nome0");
  await waitFor(
    () => clients[0].text().includes("1 pt"),
    "Punteggio al rientro",
  );
  assert.equal(admin.doc.querySelectorAll(".points").length, playerCount);
  await admin.click("Apri buzzer");
  network.deliver = (_, m) => (m.type === "buzz" ? [] : [1]);
  await clients[1].click("Prenotati");
  const persisted = { ...clients[1].win.localStorage };
  const pending = JSON.parse(persisted["scatto-quiz-v1-/quiz/last"]).pending;
  assert.ok(pending?.id);
  await clients[1].click("Esci");
  await clients[1].click("Esci");
  clients[1].win.close();
  network.deliver = () => [1];
  clients[1] = await browser("", persisted);
  await resume(clients[1], code, "Nome1");
  await waitFor(
    () => session(admin).game.queue.length === 1,
    "Tocco recuperato",
  );
  const recovered = JSON.parse(
    admin.win.localStorage.getItem("scatto-quiz-v1-/quiz/last"),
  );
  assert.deepEqual(recovered.game.queue, [pending]);
  assert.ok(recovered.game.open);
  const adminStorage = { ...admin.win.localStorage };
  hostPeer.destroy();
  admin.win.close();
  admin = await browser("", adminStorage);
  await resume(admin, code, "Admin");
  await waitFor(
    () => clients.every((c) => c.text().includes("Connesso")),
    "Riconnessione di tutti i giocatori dopo il riavvio del presentatore",
  );
  assert.match(admin.text(), /Apri buzzer/);
  assert.equal(admin.doc.querySelectorAll(".points").length, playerCount);
  assert.match(clients[0].text(), /1 pt/);
  assert.match(clients[1].text(), /Connesso/);
  assert.deepEqual(session(admin).game.quiz, quiz);
  assert.ok(clients[1].text().includes(quiz.type));
  console.log(
    "OK · host ripristinato, turno sospeso, tipo di quiz conservato, QR generato",
  );
  await admin.click("Apri buzzer");
  network.deliver = (_, msg) => (msg.type === "pong" ? [] : [1]);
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
  network.deliver = () => [1];
  clients[2] = await browser("", savedGuest);
  await resume(clients[2], code, "Nome2");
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
  network.deliver = (_, msg) => (msg.type === "pong" ? [] : [1]);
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
  network.deliver = () => [1];
  await interrupted.click("Prenotati");
  await waitFor(
    () => interrupted.text().includes("Ricevuto"),
    "Conferma nel nuovo turno",
  );
  assert.equal(session(admin).game.queue.length, 1);
  console.log(
    `OK · app compilata, demo, ${playerCount} giocatori simulati, buzzer, punti e rientro`,
  );
} finally {
  closeBrowsers();
}
