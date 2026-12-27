// The Worker URL is public. The presenter key is never part of a game snapshot.
const endpoint = "https://martigiochi-turn.raesak.workers.dev";
const ownerKey = "martigiochi:presenter";
const guestKey = (room: string) => "martigiochi:invite:" + room;
let presenter = "";
const invitations = new Map<string, string>();

function read(key: string) {
  try {
    return (
      (key === ownerKey ? localStorage : sessionStorage).getItem(key) || ""
    );
  } catch {
    return "";
  }
}

export function enabled() {
  return !!(presenter || read(ownerKey));
}

export function forget() {
  presenter = "";
  try {
    localStorage.removeItem(ownerKey);
  } catch {}
}

async function request(path: string, token: string, room?: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch(endpoint + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        ...(room ? { "X-Room": room } : {}),
      },
      redirect: "error",
      referrerPolicy: "no-referrer",
      credentials: "omit",
      signal: controller.signal,
    });
    if (!response.ok) throw Error();
    if (room) return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// Strip fragments before rendering, copying links or writing history.
export function readLink(room: string) {
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has("attiva") && !params.has("invito")) return;
  history.replaceState(null, "", location.pathname + location.search);
  const invitation = params.get("invito");
  if (room && invitation?.startsWith("v1." + room + ".")) {
    invitations.set(room, invitation);
    try {
      sessionStorage.setItem(guestKey(room), invitation);
    } catch {}
  }
  return params.get("attiva");
}

export async function activate(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) throw Error();
  await request("/activate", token);
  presenter = token;
  try {
    localStorage.setItem(ownerKey, token);
    return true;
  } catch {
    return false;
  }
}

type Access = { servers: RTCIceServer[]; invite?: string; ttl: number };

export class Relay {
  private access?: Access;
  private refresh = 0;
  private pending?: Promise<void>;
  failed = false;

  get invite() {
    return this.access?.invite;
  }

  get servers() {
    return this.access?.servers || [];
  }

  prepare(room: string, guest: boolean) {
    if (this.pending || Date.now() < this.refresh) return this.pending;
    const token = guest
      ? invitations.get(room) || read(guestKey(room))
      : presenter || read(ownerKey);
    if (!token) return;
    this.pending = request("/ice", token, room)
      .then((access: Access) => {
        if (
          !access.servers?.length ||
          !access.servers.every(
            (server) =>
              Array.isArray(server.urls) &&
              server.urls.length &&
              server.urls.every((url) =>
                /^turns?:turn\.cloudflare\.com:\d+(\?transport=(tcp|udp))?$/.test(
                  url,
                ),
              ) &&
              typeof server.username === "string" &&
              typeof server.credential === "string",
          ) ||
          !Number.isFinite(access.ttl) ||
          access.ttl < 60 ||
          access.ttl > 43200
        )
          throw Error();
        this.access = access;
        this.refresh = Date.now() + (access.ttl - 30) * 1000;
        this.failed = false;
      })
      .catch(() => {
        this.access = undefined;
        this.failed = true;
        this.refresh = Date.now() + 15000;
      })
      .finally(() => {
        this.pending = undefined;
      });
    return this.pending;
  }
}
