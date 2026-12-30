import assert from "node:assert/strict";
import { test } from "node:test";
import { browser, closeBrowsers, waitFor } from "./browser.mjs";

test("Un solo lettore per domanda, stabile durante il buzzer e rimosso alla chiusura", async (t) => {
  t.after(closeBrowsers);
  const host = await browser();
  const { doc, win } = host;
  const pack = {
    version: 1,
    titolo: "Serata",
    domande: [
      {
        id: "c1",
        tema: "Anime",
        tipo: "canzone",
        risposta: "Serie",
        url: "https://music.youtube.com/watch?v=Demo_Ab-123",
      },
    ],
  };
  await host.click("Prova in solitaria");
  await host.click("Domande");
  const input = doc.querySelector('input[type="file"]');
  Object.defineProperty(input, "files", {
    value: [new File([JSON.stringify(pack)], "quiz.json")],
  });
  input.dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(
    () => host.text().includes("Usa pacchetto"),
    "Importazione JSON",
  );
  await host.click("Usa pacchetto");
  await host.click("Estrai domanda");
  const player = () => doc.querySelector(".song-player iframe");
  assert.equal(player(), null);
  await host.click("Apri lettore");
  const frame = player();
  assert.ok(frame);
  await host.click("Apri buzzer");
  await host.click("Chiudi buzzer");
  assert.equal(doc.querySelectorAll(".song-player").length, 1);
  assert.equal(player(), frame);
  await host.click("Chiudi lettore");
  assert.equal(player(), null);
  await host.click("Apri lettore");
  await host.click("Rivela risposta");
  assert.ok(player());
  await host.click("Termina domanda");
  assert.equal(player(), null);
});
