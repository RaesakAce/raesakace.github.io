import type { Link } from "../network/peer";
import { send, type Chunk } from "../network/protocol";
import { decode } from "./images";

const chunkSize = 8192;
type Transfer = { bytes: ArrayBuffer; ready: Set<Link>; pending: Set<Link> };

// Reliable PeerJS channel. A small, paced window leaves room for pings,
// touches and acknowledgements even if all phones request an image at once.
export class Outbox {
  private frames = new Map<string, Transfer>();
  constructor(
    private links: Map<string, Link>,
    private draw: () => void,
  ) {}
  has(key: string) {
    return this.frames.has(key);
  }
  ready(key: string, id: string) {
    const link = this.links.get(id);
    return !!link && !!this.frames.get(key)?.ready.has(link);
  }
  acknowledge(key: string, link: Link) {
    const frame = this.frames.get(key);
    if (frame) {
      frame.ready.add(link);
      this.draw();
    }
  }
  keep(keys: string[]) {
    for (const key of this.frames.keys())
      if (!keys.includes(key)) this.frames.delete(key);
  }
  add(key: string, bytes: ArrayBuffer) {
    this.frames.set(key, { bytes, ready: new Set(), pending: new Set() });
    for (const link of this.links.values()) this.sendTo(link, key);
  }
  reconnect(link: Link) {
    for (const key of this.frames.keys()) this.sendTo(link, key);
  }
  resend(key: string) {
    for (const link of this.links.values()) this.sendTo(link, key);
  }
  private sendTo(link: Link, key: string) {
    const frame = this.frames.get(key);
    if (!frame || frame.ready.has(link) || frame.pending.has(link)) return;
    frame.pending.add(link);
    const count = Math.ceil(frame.bytes.byteLength / chunkSize);
    let index = 0;
    const pump = () => {
      if (
        this.frames.get(key) !== frame ||
        !link.open ||
        frame.ready.has(link) ||
        index === count
      ) {
        frame.pending.delete(link);
        return;
      }
      if ((link.dataChannel?.bufferedAmount ?? 0) < chunkSize * 2) {
        const start = index * chunkSize;
        send(link, {
          type: "chunk",
          key,
          index,
          count,
          bytes: frame.bytes.slice(start, start + chunkSize),
        });
        index++;
      }
      window.setTimeout(pump, 20);
    };
    window.setTimeout(pump, 0);
  }
}

export class Inbox {
  private incoming = new Map<string, Map<number, ArrayBuffer>>();
  private images = new Map<string, string>();
  get(key: string) {
    return this.images.get(key);
  }
  clear() {
    this.incoming.clear();
    for (const url of this.images.values()) URL.revokeObjectURL(url);
    this.images.clear();
  }
  async receive(m: Chunk, link: Link, draw: () => void) {
    const { key, index, count, bytes } = m;
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > 32 ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= count ||
      !(bytes instanceof ArrayBuffer) ||
      bytes.byteLength > chunkSize
    )
      return;
    if (this.images.has(key)) {
      if (!index) send(link, { type: "ready", key });
      return;
    }
    if (!this.incoming.has(key)) {
      if (this.incoming.size >= 3)
        this.incoming.delete(this.incoming.keys().next().value!);
      this.incoming.set(key, new Map());
    }
    const parts = this.incoming.get(key)!;
    parts.set(index, bytes);
    if (parts.size !== count) return;
    const blob = new Blob(
      Array.from({ length: count }, (_, i) => parts.get(i)!),
      { type: "image/jpeg" },
    );
    try {
      await decode(blob);
      if (this.incoming.get(key) !== parts || !link.open) return;
      if (this.images.size >= 3) {
        const old = this.images.keys().next().value!;
        URL.revokeObjectURL(this.images.get(old)!);
        this.images.delete(old);
      }
      this.images.set(key, URL.createObjectURL(blob));
      send(link, { type: "ready", key });
      draw();
    } catch {
      /* No ACK. The presenter can retry or proceed. */
    } finally {
      if (this.incoming.get(key) === parts) this.incoming.delete(key);
    }
  }
}
