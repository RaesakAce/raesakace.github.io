import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import worker from "./index.mjs";

const owner = randomBytes(32).toString("hex");
const env = {
  HOST_HASH: createHash("sha256").update(owner).digest("hex"),
  INVITE_SECRET: randomBytes(32).toString("hex"),
  TURN_KEY_ID: "test",
  TURN_KEY_API_TOKEN: "private-token",
  ISSUANCE: { limit: async () => ({ success: true }) },
};
const origin = "https://play.martigiochi.net";
function call(token, room = "ABCDE", path = "/ice", source = origin) {
  return worker.fetch(
    new Request("https://worker.invalid" + path, {
      method: "POST",
      headers: {
        Origin: source,
        Authorization: "Bearer " + token,
        "X-Room": room,
      },
    }),
    env,
  );
}
const durations = [];
const originalFetch = globalThis.fetch,
  originalTime = Date.now;
let now = originalTime();
Date.now = () => now;
globalThis.fetch = async (url, init) => {
  assert.equal(
    url,
    "https://rtc.live.cloudflare.com/v1/turn/keys/test/credentials/generate-ice-servers",
  );
  assert.equal(init.headers.Authorization, "Bearer private-token");
  durations.push(JSON.parse(init.body).ttl);
  return Response.json({
    iceServers: [
      { urls: ["stun:example.org"] },
      {
        urls: [
          "turn:example.org:53?transport=udp",
          "turn:example.org:3478",
          "turns:example.org:443?transport=tcp",
        ],
        username: "temp",
        credential: "test-only",
      },
    ],
  });
};
try {
  const activation = await call(owner, "ABCDE", "/activate");
  assert.equal(activation.status, 204);
  assert.equal(activation.headers.get("Access-Control-Allow-Origin"), origin);
  assert.equal(
    (await call(owner, "ABCDE", "/activate", "https://git.raesak.cloud")).status,
    403,
  );
  for (const path of ["/activate", "/ice"]) {
    const preflight = await worker.fetch(
      new Request("https://worker.invalid" + path, {
        method: "OPTIONS",
        headers: { Origin: origin },
      }),
      env,
    );
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), origin);
  }
  assert.equal(
    (await call(owner, "ABCDE", "/ice", "https://other.invalid")).status,
    403,
  );
  assert.equal((await call("ABCDE")).status, 403);
  assert.equal((await call("0".repeat(64))).status, 403);
  assert.equal((await call(owner, "ABCDE1")).status, 400);
  assert.deepEqual(durations, []);
  const response = await call(owner);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const host = await response.json();
  assert.equal(host.servers.length, 1);
  assert.deepEqual(host.servers[0].urls, [
    "turn:example.org:3478",
    "turns:example.org:443?transport=tcp",
  ]);
  assert.ok(!JSON.stringify(host).includes(owner));
  assert.ok(!JSON.stringify(host).includes(env.TURN_KEY_API_TOKEN));
  const { invite } = host;
  assert.equal((await call(invite, "ABCDE", "/activate")).status, 403);
  assert.equal((await call(invite, "ZYXWV")).status, 403);
  assert.equal(
    (await call(invite.replace("ABCDE", "ZYXWV"), "ZYXWV")).status,
    403,
  );
  now += 3600000;
  const guest = await (await call(invite)).json();
  assert.ok(!guest.invite);
  assert.equal(guest.ttl, 39600);
  assert.deepEqual(durations, [43200, 39600]);
  now += 39600000;
  assert.equal((await call(invite)).status, 403);
  env.ISSUANCE.limit = async () => ({ success: false });
  assert.equal((await call(owner)).status, 429);
  assert.deepEqual(durations, [43200, 39600]);
  env.ISSUANCE.limit = async () => ({ success: true });
  globalThis.fetch = async () => {
    throw Error("offline");
  };
  assert.equal((await call(owner)).status, 503);
  console.log(
    "OK · autorizzazione, inviti firmati, scadenze, limiti e guasti TURN",
  );
} finally {
  globalThis.fetch = originalFetch;
  Date.now = originalTime;
}
