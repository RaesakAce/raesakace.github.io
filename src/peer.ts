import BundledPeer, { type DataConnection } from "peerjs";

export type Peer = BundledPeer;
export type Link = DataConnection;

declare global {
  interface Window {
    Peer?: typeof BundledPeer;
  }
}

export function loadPeer() {
  return window.Peer ?? BundledPeer;
}
