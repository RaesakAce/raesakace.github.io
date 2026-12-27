import { uid } from "../game";
import { lost } from "./sync";
import BundledPeer, { type DataConnection } from "peerjs";

export type Peer = BundledPeer;
export type Link = DataConnection;

declare global {
  interface Window {
    Peer?: typeof BundledPeer;
  }
}

export const backoff = (n: number) => Math.min(10000, 1000 * 2 ** n);

export function createPeer(
  code: string,
  guest: boolean,
  servers: RTCIceServer[],
) {
  // Keep the signaling namespace stable for players on an older build.
  const target = "scatto-v1-" + code;
  const PeerJS = window.Peer ?? BundledPeer;
  const peer = new PeerJS(guest ? "player-" + uid() : target, {
    secure: true,
    config: {
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun.cloudflare.com:3478" },
        ...servers,
      ],
    },
  });
  return { peer, target };
}

// Losing the signaling socket prevents new arrivals. Keep the existing
// data channels alive while PeerJS re-registers the same room.
export class SignalRecovery {
  private attempt = 0;
  private nextAttempt: number;
  private connectingSince?: number;

  constructor(private readonly since: number) {
    this.nextAttempt = since + backoff(this.attempt++);
  }

  tick(peer: Peer, at: number, hasPlayers: boolean) {
    if (at < this.nextAttempt) return;
    if (at - this.since > lost && !hasPlayers) return "restart";
    this.nextAttempt = at + backoff(this.attempt++);
    // PeerJS clears disconnected before the new socket opens. A handshake
    // that remains stuck needs another disconnect before reconnecting.
    if (
      !peer.disconnected &&
      !peer.open &&
      this.connectingSince !== undefined &&
      at - this.connectingSince >= lost
    )
      peer.disconnect();
    if (peer.disconnected) {
      this.connectingSince = at;
      try {
        peer.reconnect();
      } catch {
        // Retry on the next deadline.
      }
    }
  }
}
