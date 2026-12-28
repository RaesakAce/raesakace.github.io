const origin = "https://play.martigiochi.net";
const lifetime = 12 * 60 * 60;
const bytes = (value) => new TextEncoder().encode(value);
const hex = (buffer) =>
  Array.from(new Uint8Array(buffer), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");

function reply(status, body) {
  return new Response(body ? JSON.stringify(body) : null, {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Authorization, X-Room",
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Max-Age": "600",
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
    },
  });
}

async function grant(request, env) {
  if (request.headers.get("Origin") !== origin) return reply(403);
  const path = new URL(request.url).pathname;
  if (path !== "/ice" && path !== "/activate") return reply(404);
  if (request.method === "OPTIONS") return reply(204);
  if (request.method !== "POST") return reply(405);
  const auth = request.headers.get("Authorization") || "";
  if (!/^Bearer [a-zA-Z0-9.]{64,100}$/.test(auth)) return reply(403);
  if (
    !env.INVITE_SECRET ||
    !env.HOST_HASH ||
    !env.TURN_KEY_ID ||
    !env.TURN_KEY_API_TOKEN
  )
    return reply(503);
  const token = auth.slice(7);
  const owner =
    hex(await crypto.subtle.digest("SHA-256", bytes(token))) === env.HOST_HASH;
  if (path === "/activate") return reply(owner ? 204 : 403);
  if (!owner && !/^v1\.[A-Z0-9]{5}\.\d{10}\.[0-9a-f]{64}$/.test(token))
    return reply(403);

  // The short room code identifies a game. It never authorizes a TURN allocation.
  const room = request.headers.get("X-Room") || "";
  if (!/^[A-Z0-9]{5}$/.test(room)) return reply(400);
  const key = await crypto.subtle.importKey(
    "raw",
    bytes(env.INVITE_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  const now = Math.floor(Date.now() / 1000);
  let ttl = lifetime,
    invite;
  if (owner) {
    const payload = "v1." + room + "." + (now + lifetime);
    invite =
      payload +
      "." +
      hex(await crypto.subtle.sign("HMAC", key, bytes(payload)));
  } else {
    const [, code, expiry, signature] = token.split(".");
    ttl = Number(expiry) - now;
    if (
      room !== code ||
      ttl < 60 ||
      ttl > lifetime ||
      !(await crypto.subtle.verify(
        "HMAC",
        key,
        Uint8Array.from(signature.match(/../g), (b) => parseInt(b, 16)),
        bytes(token.slice(0, -65)),
      ))
    )
      return reply(403);
  }

  if (!(await env.ISSUANCE.limit({ key: "all" })).success) return reply(429);
  const response = await fetch(
    "https://rtc.live.cloudflare.com/v1/turn/keys/" +
      env.TURN_KEY_ID +
      "/credentials/generate-ice-servers",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.TURN_KEY_API_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttl }),
    },
  );
  if (!response.ok) return reply(502);
  const { iceServers } = await response.json();
  const servers = [];
  for (const { urls, username, credential } of iceServers) {
    const turn = [urls]
      .flat()
      .filter((url) => /^turns?:/.test(url) && !/:53(\?|$)/.test(url));
    if (turn.length && username && credential)
      servers.push({ urls: turn, username, credential });
  }
  if (!servers.length) return reply(502);
  return reply(200, { servers, invite, ttl });
}

export default {
  async fetch(request, env) {
    try {
      return await grant(request, env);
    } catch {
      return reply(503);
    }
  },
};
