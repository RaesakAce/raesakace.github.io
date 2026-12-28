import assert from "node:assert/strict";
import {
  browser,
  closeBrowsers,
  session,
  waitFor,
  pause,
  network,
} from "./browser.mjs";

try {
  const host = await browser();
  await host.click("Crea stanza");
  const code = host.doc.querySelector(".strip b").textContent;
  const guests = [];
  for (const name of ["Irene", "Dario", "Anna"]) {
    const guest = await browser("?stanza=" + code);
    guest.write(name);
    await pause();
    await guest.click("Entra");
    guests.push(guest);
    await waitFor(
      () => guest.doc.querySelector(".player-score"),
      "Accesso di " + name,
    );
  }
  const [irene, dario, anna] = guests;
  await host.click("Ordine di gioco");
  await host.click("Sposta su Anna");
  await host.click("Dai il turno a Irene");
  await host.click("Turno successivo");
  await host.click("Scegli categoria");
  await host.click("Serie TV");
  await host.click("Scegli modalità");
  await host.click("1 v 1");
  await host.click("Scegli tipo di quiz");
  await host.click("Chi è?");
  await waitFor(
    () =>
      guests.every(
        (g) =>
          g.text().includes("Serie TV") &&
          g.text().includes("Chi è?") &&
          g.text().includes("1 v 1"),
      ),
    "Scelte visibili a tutti",
  );
  assert.match(anna.text(), /È il tuo turno/);
  assert.match(dario.text(), /Turno di Anna/);
  assert.equal(
    anna.doc.querySelector(".turn-mic").parentElement.textContent.trim(),
    "Anna (tu)",
  );
  assert.ok(
    guests.every(
      (g) => !g.doc.querySelector(".turn-control,.category-button,.pick-die"),
    ),
  );
  assert.equal(session(host).turnOrder.length, 3);
  assert.equal(session(anna).turnOrder, undefined);
  network.deliver = (_, m) => (m.type === "pong" ? [] : [1]);
  irene.win.dispatchEvent(new irene.win.Event("online"));
  await host.click("Apri buzzer");
  await waitFor(
    () => guests.every((g) => g.doc.querySelector(".bigbuzz:enabled")),
    "Turno solo informativo",
  );
  await irene.click("Prenotati");
  await waitFor(
    () => host.text().includes("Tocchi in sincronizzazione"),
    "Tocco in attesa",
  );
  const opening = session(host).game.roundId;
  await host.click("Turno successivo");
  await waitFor(
    () => dario.doc.querySelector(".my-turn"),
    "Avanzamento con buzzer aperto",
  );
  network.deliver = () => [1];
  await waitFor(
    () => irene.text().includes("Ricevuto"),
    "Tocco di chi non è di turno",
  );
  assert.equal(session(host).game.roundId, opening);
  assert.equal(session(host).game.queue.length, 1);
  assert.equal(session(host).game.category, "Serie TV");
  await host.click("Ordine di gioco");
  await host.click("Nessun turno attivo");
  await waitFor(
    () => guests.every((g) => !g.doc.querySelector(".turn-mic")),
    "Rimozione del turno",
  );
  assert.ok(anna.doc.querySelector(".bigbuzz:enabled"));
  console.log(
    "OK · scelte e ordine del conduttore, turno informativo e tocco in sincronizzazione",
  );
} finally {
  closeBrowsers();
}
