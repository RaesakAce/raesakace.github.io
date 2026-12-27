import assert from "node:assert/strict";
import { test } from "node:test";
import { source } from "./source.mjs";

const { SignalRecovery } = await source("src/network/peer.ts");

test("Ritenta il signaling bloccato senza distruggere i canali aperti", () => {
  const events = [];
  const peer = {
    open: false,
    disconnected: true,
    reconnect() {
      events.push("reconnect");
      this.disconnected = false;
      // The signaling server never confirms the connection.
    },
    disconnect() {
      events.push("disconnect");
      this.disconnected = true;
    },
  };
  const recovery = new SignalRecovery(0);
  recovery.tick(peer, 999, true);
  assert.deepEqual(events, []);
  recovery.tick(peer, 1000, true);
  recovery.tick(peer, 3000, true);
  assert.deepEqual(events, ["reconnect"]);
  assert.equal(recovery.tick(peer, 10000, true), undefined);
  assert.deepEqual(events, ["reconnect", "disconnect", "reconnect"]);
  assert.equal(recovery.tick(peer, 20000, false), "restart");
});
