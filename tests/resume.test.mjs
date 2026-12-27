import assert from "node:assert/strict";
import { browser, closeBrowsers, pause, session, waitFor } from "./browser.mjs";

try {
  const host = await browser();
  await host.click("Crea stanza");
  const code = session(host).game.code;
  const join = async (name, storage) => {
    const guest = await browser("?stanza=" + code, storage);
    guest.write(name);
    await pause();
    await guest.click("Entra");
    return guest;
  };
  const alice = await join("Alice");
  await waitFor(() => alice.text().includes("Connesso"), "Primo ingresso");
  const original = session(alice);
  const local = { ...alice.win.localStorage };
  await join("Bruno");
  // Same browser, wrong name. A rejection must leave both resume keys intact.
  const refused = await join("Bruno", local);
  await waitFor(
    () => refused.text().includes("Nome già in uso"),
    "Nome occupato",
  );
  assert.equal(session(refused).id, original.id);
  const restored = await browser("?stanza=" + code, {
    ...refused.win.localStorage,
  });
  await restored.click("Riprendi " + code + " · Alice");
  await waitFor(
    () => restored.text().includes("Connesso"),
    "Rientro dopo rifiuto",
  );
  assert.equal(session(restored).id, original.id);
  assert.equal(session(host).game.players.length, 2);
} finally {
  closeBrowsers();
}
