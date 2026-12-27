import assert from "node:assert/strict";
import { source } from "./source.mjs";
const { create, admit, uid, score } = await source("src/game.ts");
const host = create("host"),
  g = host.game;
admit(host, uid(), uid(), "Alice");
const [a] = g.players;
await import("fake-indexeddb/auto");
globalThis.location = { pathname: "/martigiochi/" };
const values = new Map();
globalThis.localStorage = {
  getItem: (key) => values.get(key),
  setItem: (key, v) => values.set(key, v),
};
const { save, saved } = await source("src/session/storage.ts");
await save(host);
assert.equal((await saved()).game.rev, g.rev);
const tx = IDBDatabase.prototype.transaction;
IDBDatabase.prototype.transaction = function () {
  throw new Error("storage suspended");
};
score(g, a.id, 1);
await save(host);
assert.equal((await saved()).game.rev, g.rev);
IDBDatabase.prototype.transaction = tx;
assert.equal((await saved()).game.rev, g.rev);
const put = IDBObjectStore.prototype.put;
IDBObjectStore.prototype.put = function (...args) {
  const request = put.apply(this, args);
  queueMicrotask(() => {
    try {
      this.transaction.abort();
    } catch {}
  });
  return request;
};
score(g, a.id, 1);
await save(host);
IDBObjectStore.prototype.put = put;
assert.equal((await saved()).game.rev, g.rev);
console.log(
  "OK · fallback dopo errore di lettura, scrittura e abort della transazione",
);
