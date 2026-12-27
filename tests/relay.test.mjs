import assert from "node:assert/strict";
import {
  browser,
  closeBrowsers,
  pause,
  peers,
  session,
  waitFor,
} from "./browser.mjs";
import worker from "../worker/index.mjs";
import { createHash, randomBytes } from "node:crypto";
import { pathStats } from "./ice.mjs";
const originalFetch = globalThis.fetch;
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
  console.log(
    "OK · attivazione, QR firmato, visitatori pubblici e fallback diretto",
  );
} finally {
  globalThis.fetch = originalFetch;
  closeBrowsers();
}
