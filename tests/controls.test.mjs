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
  const guests = await Promise.all(
    ["Ada", "Leo"].map(async (name) => {
      const guest = await browser("?stanza=" + code);
      guest.write(name);
      await pause();
      await guest.click("Entra");
      return guest;
    }),
  );
  const [ada, leo] = guests;
  const enabled = (p) => p.doc.querySelector(".bigbuzz:enabled");
  await waitFor(
    () => host.doc.querySelectorAll(".points").length === 2,
    "Due partecipanti",
  );
  await host.click("Apri buzzer");
  await waitFor(() => guests.every(enabled), "Aperti entrambi");
  await ada.click("Prenotati");
  await waitFor(
    () => host.doc.querySelector(".queue-actions"),
    "Comandi del conduttore",
  );
  await leo.click("Prenotati");
  await waitFor(
    () => host.doc.querySelectorAll(".reservation").length === 2,
    "Due prenotazioni",
  );
  assert.ok(!ada.doc.querySelector(".queue-actions"));
  await host.click("+2 · Ada");
  await host.click("Annulla");
  await host.click("Passa Ada");
  assert.match(host.doc.querySelector(".up-next").textContent, /Leo/);
  await host.click("Chiudi buzzer");
  await waitFor(
    () => host.text().includes("Riapri a tutti"),
    "Tolleranza completata",
  );
  await host.click("Riapri senza Ada");
  await waitFor(
    () => enabled(leo) && ada.text().includes("Hai già risposto"),
    "Riapertura selettiva",
  );
  assert.ok(!enabled(ada));
  assert.equal(
    session(host).game.players.find((p) => p.name === "Ada").score,
    0,
  );
  await host.click("Chiudi buzzer");
  await waitFor(
    () => host.text().includes("Riapri a tutti"),
    "Seconda tolleranza",
  );
  network.deliver = (_, m) => (m.type === "pong" ? [] : [1]);
  ada.win.dispatchEvent(new ada.win.Event("online"));
  await host.click("Riapri a tutti");
  await waitFor(
    () => guests.every(enabled),
    "L’esclusione viene tolta anche durante la sincronizzazione",
  );
  await ada.click("Prenotati");
  await waitFor(
    () => host.text().includes("Tocchi in sincronizzazione"),
    "Il tocco dopo la riapertura viene conservato",
  );
  network.deliver = () => [1];
  await waitFor(() => ada.text().includes("Ricevuto"), "Conferma dopo il sync");
  console.log(
    "OK · punti dalla coda, annullamento, esclusione e riapertura durante il sync",
  );
} finally {
  closeBrowsers();
}
