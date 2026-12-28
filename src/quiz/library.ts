import { openDB } from "idb";
// Large blobs are written once, separately from the small session snapshots
// that must survive a refresh immediately after a buzz.
let connection: ReturnType<typeof openDB> | undefined;
export function library() {
  return (connection ??= openDB(
    "martigiochi-packs-" + location.pathname.replace(/index\.html$/, ""),
    1,
    {
      upgrade(db) {
        db.createObjectStore("packs");
      },
    },
  ));
}
