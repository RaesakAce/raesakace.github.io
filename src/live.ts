import {
  now,
  admit,
  receive,
  graceMs,
  type Touch,
  record,
  toggle,
  uid,
  type Game,
  type Session,
  type Buzz,
} from "./game";
import { Relay } from "./relay";
import { loadPeer, type Peer, type Link } from "./peer";
import { save } from "./storage";
import { applyUpdate, updateFor } from "./replica";
import {
  ClockSync,
  heartbeat,
  lost,
  suspect,
  syncInterval,
  uncertainty,
} from "./sync";

type Stats = { last: number; rtt?: number; error?: number };
const backoff = (n: number) => Math.min(10000, 1000 * 2 ** n);
const send = (c: Link | undefined, m: unknown) => {
  if (c?.open)
    try {
      c.send(m);
    } catch {
      c.close();
    }
};

export class Live {
  relay = new Relay();
  peer?: Peer;
  links = new Map<string, Link>();
  stats = new Map<string, Stats>();
  host?: Link;
  state = "Connessione…";
  warning = "";
  storageError = false;
  message = "";
  private clock = new ClockSync();
  private probes: number[] = [];
  private retryBuzz = 0;
  private sends = 0;
  private acknowledged = false;
  private nextSync = 0;
  private signalLost = 0;
  private nextSignal = 0;
  private signalAttempt = 0;
  private signalConnectingSince = 0;
  private wallDifference = Date.now() - now();
  private network = (navigator as Navigator & { connection?: EventTarget })
    .connection;
  private published: number;
  last = 0;
  started = 0;
  timer = 0;
  reconnect = 0;
  attempt = 0;
  retired = false;
  online = false;
  nextPing = 0;
  constructor(
    public s: Session,
    public draw: () => void,
  ) {
    this.published = s.game.rev;
  }
  get guest() {
    return this.s.role === "guest";
  }
  get demo() {
    return this.s.role === "demo";
  }
  get g() {
    return this.s.game;
  }
  get pending() {
    return this.s.pending;
  }
  private get uncorrected() {
    return this.pending && !("time" in this.pending) ? this.pending : undefined;
  }
  get canBuzz() {
    return (
      this.guest &&
      !this.retired &&
      this.g.open &&
      !this.pending &&
      !this.message &&
      !this.g.queue.some((b) => b.player === this.s.id)
    );
  }
  get best() {
    return this.clock.best();
  }
  get ready() {
    return this.online && now() - this.last < suspect && this.clock.ready();
  }
  persist(urgent = false) {
    if (!this.demo)
      save(this.s, urgent).catch(() => {
        this.storageError = true;
        this.draw();
      });
  }
  private snapshot(c: Link) {
    send(c, { type: "game", game: this.g });
  }
  publish(buzz?: Buzz, newcomer?: Link) {
    const changed = this.published !== this.g.rev;
    const update =
      this.g.rev === this.published + 1 ? updateFor(this.g, buzz) : undefined;
    this.published = this.g.rev;
    // A new round supersedes all outstanding reservations together.
    if (
      this.s.receipts &&
      Object.values(this.s.receipts).some(
        (t) => t.round !== this.g.round || t.roundId !== this.g.roundId,
      )
    )
      this.s.receipts = undefined;
    if (changed) this.persist(true);
    for (const c of this.links.values()) {
      if (c === newcomer || (changed && !update)) this.snapshot(c);
      else if (changed) send(c, update);
    }
    this.draw();
  }
  start() {
    if (this.demo) {
      this.state = "Prova locale";
      this.online = true;
      return;
    }
    if (!this.guest && this.g.open) toggle(this.g);
    this.published = this.g.rev;
    this.persist(true);
    this.timer = window.setInterval(() => this.tick(), 500);
    document.addEventListener("visibilitychange", this.wake);
    window.addEventListener("online", this.wake);
    window.addEventListener("pageshow", this.wake);
    window.addEventListener("pagehide", this.hide);
    this.network?.addEventListener("change", this.wake);
    this.connect();
  }
  hide = () => {
    if (!this.guest || this.online || this.pending) this.persist(true);
  };
  wake = () => {
    if (document.hidden) {
      this.hide();
      return;
    }
    this.resync();
    this.tick();
  };
  private resetClock() {
    for (const timer of this.probes) clearTimeout(timer);
    this.probes = [];
    this.clock.reset();
    this.nextPing = this.nextSync = 0;
  }
  private resync() {
    this.wallDifference = Date.now() - now();
    if (this.guest) this.resetClock();
    else for (const c of this.links.values()) send(c, { type: "resync" });
  }
  private detach() {
    this.resetClock();
    clearTimeout(this.retryBuzz);
    this.signalLost = 0;
    this.warning = "";
    this.online = false;
    const p = this.peer;
    this.peer = undefined;
    this.host = undefined;
    this.links.clear();
    this.stats.clear();
    p?.destroy();
  }
  stop() {
    this.retired = true;
    clearInterval(this.timer);
    clearTimeout(this.reconnect);
    document.removeEventListener("visibilitychange", this.wake);
    window.removeEventListener("online", this.wake);
    window.removeEventListener("pageshow", this.wake);
    window.removeEventListener("pagehide", this.hide);
    this.network?.removeEventListener("change", this.wake);
    this.detach();
  }
  retry(text: string) {
    if (this.retired || this.reconnect) return;
    this.state = text;
    this.detach();
    this.reconnect = window.setTimeout(() => {
      this.reconnect = 0;
      this.connect();
    }, backoff(this.attempt++));
    this.draw();
  }
  async connect() {
    if (this.retired) return;
    this.started = now();
    try {
      const PeerJS = loadPeer();
      await this.relay.prepare(this.g.code, this.guest);
      if (this.retired || this.reconnect || this.peer) return;
      const target = "scatto-v1-" + this.g.code;
      const p = (this.peer = new PeerJS(
        this.guest ? "player-" + uid() : target,
        {
          secure: true,
          config: {
            iceServers: [
              { urls: "stun:stun.l.google.com:19302" },
              { urls: "stun:stun.cloudflare.com:3478" },
              ...this.relay.servers,
            ],
          },
        },
      ));
      p.on("error", (err) => {
        if (this.peer !== p) return;
        if (
          this.online &&
          (this.guest ? this.host?.open : this.links.size > 0)
        ) {
          if (
            p.disconnected ||
            err.type === "network" ||
            err.type === "socket-error"
          )
            this.signalInterrupted();
          return;
        }
        this.retry(
          err.type === "unavailable-id"
            ? "Codice stanza occupato. Riprovo…"
            : err.type === "peer-unavailable"
              ? "Stanza non trovata. Riprovo…"
              : "Connessione fallita. Riprovo…",
        );
      });
      p.on("disconnected", () => {
        if (this.peer === p) this.signalInterrupted();
      });
      p.on("close", () => {
        if (this.peer === p) this.retry("Riconnessione…");
      });
      p.on("connection", (c) => {
        if (!this.guest && this.peer === p) this.accept(c);
        else c.close();
      });
      p.on("open", () => {
        if (this.peer !== p) return;
        this.signalLost = 0;
        this.warning = "";
        if (this.guest) {
          if (!this.host) {
            // Binary serialization lets PeerJS split large recovery snapshots.
            const link = p.connect(target, {
              reliable: true,
              serialization: "binary",
            });
            if (!link) return this.retry("Stanza non disponibile. Riprovo…");
            this.join(link);
          }
        } else {
          this.online = true;
          this.attempt = 0;
          this.state = "Stanza attiva";
        }
        this.draw();
      });
    } catch {
      this.retry("Servizio non disponibile. Riprovo…");
    }
  }
  private signalInterrupted() {
    if (this.signalLost) return;
    this.signalLost = now();
    this.signalAttempt = 0;
    this.signalConnectingSince = 0;
    this.nextSignal = this.signalLost + backoff(this.signalAttempt++);
    this.warning = "Nuovi accessi sospesi. Riconnessione…";
    this.draw();
  }
  private restoreSignal(t: number) {
    const p = this.peer;
    if (!p || !this.signalLost || t < this.nextSignal) return;
    if (t - this.signalLost > lost && !this.links.size && !this.host?.open)
      return this.retry("Segnalazione assente. Riprovo…");
    this.nextSignal = t + backoff(this.signalAttempt++);
    // PeerJS clears disconnected before the signaling socket actually opens.
    // A stalled handshake can be restarted without destroying data channels.
    if (
      !p.disconnected &&
      !p.open &&
      this.signalConnectingSince &&
      t - this.signalConnectingSince >= lost
    )
      p.disconnect();
    if (p.disconnected) {
      this.signalConnectingSince = t;
      try {
        p.reconnect();
      } catch {
        /* retry on next deadline */
      }
    }
  }
  // Reserve the first arrival while the guest measures the clock offset.
  // Keep this on the host so a refresh or a lost pong cannot move the deadline.
  private reserve(touch: Touch, id: string, arrived: number) {
    if (
      touch.round !== this.g.round ||
      touch.roundId !== this.g.roundId ||
      !this.g.round
    )
      return "Turno superato";
    if (!touch.id || !Number.isFinite(touch.local)) return "Dati non validi";
    const previous =
      this.s.receipts?.[id] ?? this.g.queue.find((b) => b.player === id);
    if (previous) return previous.id === touch.id ? "" : "Già prenotato";
    if (!this.g.open && arrived > this.g.closed + graceMs) return "Fuori tempo";
    this.s.receipts ??= {};
    this.s.receipts[id] = { ...touch, player: id, arrived };
    this.persist(true);
    this.draw();
    return "";
  }
  accept(c: Link) {
    let id = "";
    const owner = this.peer;
    const drop = () => {
      if (this.links.get(id) === c) {
        this.links.delete(id);
        this.stats.delete(id);
        this.draw();
      }
    };
    c.on("close", drop);
    c.on("error", drop);
    c.on("data", (m: any) => {
      if (this.retired || this.peer !== owner || !c.open || !m) return;
      const t2 = now();
      if (!id && m.type === "hello") {
        const error = admit(this.s, m.id, m.token, m.name);
        if (error) {
          send(c, { type: "reject", error });
          return;
        }
        id = m.id;
        const old = this.links.get(id);
        this.links.set(id, c);
        old?.close();
        this.stats.set(id, { last: t2 });
        this.publish(undefined, c);
        return;
      }
      if (!id || this.links.get(id) !== c) return;
      if (m.type === "sync") this.snapshot(c);
      if (m.type === "ping") {
        if (m.touch) {
          const error = this.reserve(m.touch, id, t2);
          if (error) return send(c, { type: "ack", id: m.touch.id, error });
        }
        this.stats.set(id, { last: t2, rtt: m.rtt, error: m.error });
        send(c, { type: "pong", seq: m.seq, t2, t3: now(), rev: this.g.rev });
      }
      if (m.type === "buzz" && m.b) {
        const before = this.g.rev;
        const buzz: Buzz = { ...m.b, player: id };
        const receipt = this.s.receipts?.[id];
        const reserved =
          receipt &&
          receipt.id === buzz.id &&
          receipt.roundId === buzz.roundId &&
          receipt.round === buzz.round &&
          receipt.local === buzz.local;
        const error = receive(this.g, buzz, reserved ? receipt.arrived : t2);
        if (reserved) delete this.s.receipts![id];
        // ACK before disk I/O or fan-out. The queue also serves as a receipt.
        send(c, { type: "ack", id: buzz.id, error });
        if (error === "Fuori tempo")
          record(
            this.g,
            "Fuori tempo · " + this.g.players.find((p) => p.id === id)?.name,
          );
        if (before !== this.g.rev) this.publish(error ? undefined : buzz);
      }
    });
  }
  private apply(game: Game) {
    if (
      this.g.roundId !== game.roundId ||
      this.g.round !== game.round ||
      game.queue.some((b) => b.player === this.s.id)
    ) {
      this.clearPending();
      this.message = "";
    }
    const firstSnapshot = !this.online;
    this.s.game = game;
    this.persist(firstSnapshot);
    if (!this.online) {
      this.online = true;
      this.attempt = 0;
      if (this.pending) this.transmit(true);
      this.tick();
    }
  }
  join(c: Link) {
    this.host = c;
    const onLost = () => {
      if (this.host === c) this.retry("Riconnessione…");
    };
    c.on("error", onLost);
    c.on("close", onLost);
    c.on("open", () => {
      if (this.host !== c) return;
      const { id, token, name } = this.s;
      send(c, { type: "hello", id, token, name });
    });
    c.on("data", (m: any) => {
      if (this.host !== c || !m) return;
      const at = now();
      if (m.type === "reject") {
        this.state = m.error;
        this.stop();
        this.draw();
        return;
      }
      if (m.type === "game") {
        if (!m.game || m.game.code !== this.g.code || m.game.rev < this.g.rev)
          return;
        if (!this.online) this.last = at;
        this.apply(m.game);
      }
      if (m.type === "update") {
        if (m.rev <= this.g.rev) return;
        const game = applyUpdate(this.g, m);
        if (!game || !this.online) return send(c, { type: "sync" });
        this.apply(game);
      }
      if (m.type === "resync") {
        this.resetClock();
        this.tick();
      }
      if (m.type === "pong") {
        if (!this.clock.reply(m.seq, m.t2, m.t3, at)) return;
        this.last = at;
        const touch = this.uncorrected;
        if (touch) this.submit(touch);
        if (m.rev > this.g.rev) send(c, { type: "sync" });
      }
      if (m.type === "ack" && this.pending && this.pending.id === m.id) {
        if (m.error) {
          this.clearPending();
          this.message = m.error;
          this.persist(true);
        } else this.acknowledged = true;
      }
      this.draw();
    });
  }
  ping() {
    if (!this.online || !this.host?.open) return;
    const v = this.best;
    send(this.host, {
      type: "ping",
      ...this.clock.probe(),
      touch: this.uncorrected,
      rtt: v?.rtt,
      error: v ? uncertainty(v) : undefined,
    });
  }
  tick() {
    if (this.retired || this.demo) return;
    const t = now();
    if (Math.abs(Date.now() - t - this.wallDifference) > 100) this.resync();
    this.restoreSignal(t);
    if (!this.online && !this.reconnect && t - this.started > 15000)
      return this.retry("Connessione lenta. Riprovo…");
    if (this.guest && this.online) {
      if (t - this.last > lost)
        return this.retry("Presentatore assente. Riprovo…");
      if (t >= this.nextPing) {
        this.nextPing = t + heartbeat;
        this.ping();
        if (!this.clock.ready(t) || t >= this.nextSync) {
          this.nextSync = t + syncInterval;
          this.probes = [100, 220, 350].map((delay) =>
            window.setTimeout(() => this.ping(), delay),
          );
        }
      }
      this.state = this.ready
        ? "Connesso"
        : t - this.last > suspect
          ? "Rete instabile"
          : "Sincronizzazione…";
    }
    if (!this.guest)
      for (const [id, v] of this.stats)
        if (t - v.last > lost) {
          this.links.get(id)?.close();
          this.stats.delete(id);
          this.links.delete(id);
        }
    this.draw();
  }
  private clearPending() {
    clearTimeout(this.retryBuzz);
    this.s.pending = undefined;
    this.acknowledged = false;
  }
  private transmit(first = false) {
    clearTimeout(this.retryBuzz);
    if (!this.pending || !this.online || this.retired) return;
    if (first) {
      this.sends = 0;
      this.acknowledged = false;
    }
    // Two retries fit inside the 500 ms close window, independent of tick().
    const delay = [130, 170, 400][this.sends++] ?? 1000;
    this.retryBuzz = window.setTimeout(() => this.transmit(), delay);
    if (this.acknowledged) send(this.host, { type: "sync" });
    else if (this.uncorrected) this.ping();
    else send(this.host, { type: "buzz", b: this.s.pending });
  }
  private submit(touch: Touch) {
    const v = this.best;
    this.s.pending = v
      ? { ...touch, time: touch.local + v.offset, error: uncertainty(v) }
      : touch;
    this.persist(true);
    this.transmit(true);
  }
  buzz(eventTime: number) {
    if (!this.canBuzz) return;
    const local =
      eventTime > 1e12 ? eventTime : performance.timeOrigin + eventTime;
    // During resync, start a fresh measurement carrying the original touch.
    // Only a reply to a probe sent after this press can finalize its timestamp.
    if (!this.ready) this.clock.reset();
    this.submit({
      id: uid(),
      round: this.g.round,
      roundId: this.g.roundId,
      player: this.s.id,
      local,
    });
    this.draw();
  }
}
