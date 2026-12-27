import { openDB } from "idb";
import { now, type Session } from "../game";

// Keep the original database name so existing games can still be resumed.
const prefix =
  "scatto-quiz-v1-" + location.pathname.replace(/index\.html$/, "");

function bounded<T>(operation: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Archivio non disponibile")),
      2000,
    );
    operation.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

const db = bounded(
  Promise.resolve().then(() =>
    openDB(prefix, 1, {
      upgrade(db) {
        db.createObjectStore("sessions");
      },
    }),
  ),
).catch(() => undefined);

function local(key: string): Session | undefined {
  return JSON.parse(localStorage.getItem(prefix + key) || "null") ?? undefined;
}

function newest(a?: Session, b?: Session) {
  return (a?.savedAt ?? 0) >= (b?.savedAt ?? 0) ? (a ?? b) : b;
}

export async function saved(code?: string): Promise<Session | undefined> {
  const key = code ? "guest-" + code : "last";
  const store = await db;
  let primary: Session | undefined;
  let readable = false;
  try {
    if (store) {
      primary = await bounded(store.get("sessions", key));
      readable = true;
    }
  } catch {
    /* use the local copy */
  }
  try {
    return newest(primary, local(key));
  } catch (error) {
    if (!readable) throw error;
    return primary;
  }
}

function backup(s: Session, key: string) {
  const json = JSON.stringify(s);
  for (const k of [key, "last"]) {
    let previous;
    try {
      previous = local(k);
    } catch {
      /* replace malformed data */
    }
    if (newest(s, previous) === s) localStorage.setItem(prefix + k, json);
  }
}

// Start writes in invocation order. A delayed failure must never replace a
// newer backup. Urgent saves also survive a refresh before IDB commits.
export async function save(s: Session, urgent = false) {
  if (s.role === "demo") return;
  const key = s.role + "-" + s.game.code;
  s.savedAt = Math.max(now(), (s.savedAt ?? 0) + 0.01);
  const snapshot: Session = JSON.parse(JSON.stringify(s));
  let backedUp = false;
  if (urgent) {
    try {
      backup(snapshot, key);
      backedUp = true;
    } catch {
      /* try IndexedDB */
    }
  }
  const store = await db;
  if (store) {
    try {
      const tx = store.transaction("sessions", "readwrite");
      await bounded(
        Promise.all([
          tx.store.put(snapshot, "last"),
          tx.store.put(snapshot, key),
          tx.done,
        ]),
      );
      return;
    } catch {
      /* transaction aborted, timed out or quota exceeded */
    }
  }
  if (!backedUp) backup(snapshot, key);
}
