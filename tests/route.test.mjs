import assert from "node:assert/strict";
import { source } from "./source.mjs";
import { pathStats } from "./ice.mjs";
const { selectedRoute } = await source("src/network/route.ts");
assert.equal(await selectedRoute(pathStats("host", "srflx")), "Diretta");
assert.equal(await selectedRoute(pathStats("prflx", "relay")), "TURN");
assert.equal(await selectedRoute(pathStats("relay", "host", true)), "TURN");
assert.equal(
  await selectedRoute(pathStats("host", undefined)),
  "Percorso non rilevabile",
);
assert.equal(
  await selectedRoute({
    getStats: async () => {
      throw Error();
    },
  }),
  "Percorso non rilevabile",
);
assert.equal(
  await selectedRoute({
    sctp: {
      transport: {
        iceTransport: {
          getSelectedCandidatePair: () => ({
            local: { type: "relay" },
            remote: { type: "host" },
          }),
        },
      },
    },
  }),
  "TURN",
);
console.log("OK · percorso ICE selezionato, relay remoto, percorso ignoto");
