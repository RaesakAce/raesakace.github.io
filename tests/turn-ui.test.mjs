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
  const code = await host.createRoom();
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
  const controls = (g) =>
    g.doc.querySelectorAll(".turn-category, .dice-player button").length;
  assert.ok(guests.every((g) => !controls(g)));
  await host.click("Ordine di gioco");
  await host.click("Sposta su Anna");
  await host.click("Dai il turno a Irene");
  await host.click("Turno successivo");
  await host.click("Scegli tema");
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
  assert.deepEqual(guests.map(controls), [0, 0, 3]);
  await anna.click("Scegli tema");
  assert.equal(anna.doc.querySelectorAll(".choice-menu button").length, 5);
  assert.doesNotMatch(anna.text(), /Categoria|Anime e Manga/);
  await anna.click("Anime");
  await waitFor(
    () =>
      [host, ...guests].every(
        (g) => g.doc.querySelector(".category-name")?.textContent === "Anime",
      ),
    "Tema del giocatore visibile a tutti",
  );
  assert.equal(session(host).game.history[0].text, "Tema · Anime · Anna");
  network.deliver = (_, m) => (m.type === "turn" ? [1, 120] : [1]);
  await anna.click("Lancia modalità");
  await waitFor(() => session(anna).game.rolls === 1, "Tiro modalità");
  await anna.click("Lancia tipo di quiz");
  await waitFor(
    () => guests.every((g) => session(g).game.quiz.rolls === 1),
    "Tiro tipo di quiz",
  );
  await pause(150);
  for (const app of [host, ...guests]) {
    const { game } = session(app);
    assert.equal(game.rolls, 1);
    assert.equal(game.quiz.rolls, 1);
    assert.equal(game.mode, session(host).game.mode);
    assert.equal(game.quiz.type, session(host).game.quiz.type);
    assert.ok(
      game.history.slice(0, 3).every((e) => e.text.endsWith(" · Anna")),
    );
  }
  await anna.click("Scegli tema");
  await host.click("Turno successivo");
  await waitFor(
    () => !anna.doc.querySelector(".modal") && controls(dario) === 3,
    "Il menu si chiude quando cambia il turno",
  );
  await host.click("Turno precedente");
  await host.click("Scegli tema");
  await host.click("Serie TV");
  await waitFor(() => controls(anna) === 3, "Restituzione turno");
  await anna.click("Scegli tema");
  network.deliver = (_, m) => (m.type === "pong" ? [] : [1]);
  irene.win.dispatchEvent(new irene.win.Event("online"));
  await host.click("Apri buzzer");
  await waitFor(
    () => guests.every((g) => g.doc.querySelector(".bigbuzz:enabled")),
    "Buzzer disponibile a tutti",
  );
  assert.equal(anna.doc.querySelector(".modal"), null);
  assert.ok(guests.every((g) => !controls(g)));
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
    "OK · scelte del conduttore e del giocatore, duplicati e tocco in sincronizzazione",
  );
} finally {
  closeBrowsers();
}
