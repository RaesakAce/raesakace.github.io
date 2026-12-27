import { Inbox } from "./quiz/media";
import { Director } from "./quiz/director";
import { now, type Touch, toggle, uid, type Game, type Session } from "./game";
import { Relay } from "./relay";
import {
  backoff,
  createPeer,
  SignalRecovery,
  type Peer,
  type Link,
} from "./peer";
import { save } from "./storage";
import { HostRoom } from "./host";
import { send, type HostMessage } from "./protocol";
import { applyUpdate } from "./replica";
import {
  ClockSync,
  heartbeat,
  lost,
  suspect,
  syncInterval,
  uncertainty,
} from "./sync";

// Owns one running session. PeerJS signaling may reconnect independently
// of the data channels and of the player's clock measurements.
export class Live {
  readonly room: HostRoom;
  readonly director: Director;
  readonly images = new Inbox();
  readonly relay = new Relay();
  peer?: Peer;
  host?: Link;
  online = false;
  state = "Connessione…";
  storageError = false;
  message = "";

  private recovery?: SignalRecovery;
  private started = 0;
  private timer = 0;
  private reconnect = 0;
  private attempt = 0;
  private retired = false;
  private readonly network = (
    navigator as Navigator & { connection?: EventTarget }
  ).connection;

  private readonly clock = new ClockSync();
  private wallDifference = Date.now() - now();
  private probes: number[] = [];
  private lastPong = 0;
  private nextPing = 0;
  private nextSync = 0;

  private retryBuzz = 0;
  private sends = 0;
  private acknowledged = false;

  constructor(
    readonly session: Session,
    readonly draw: () => void,
  ) {
    this.room = new HostRoom(session, () => this.persist(true), draw);
    this.director = new Director(session, this.room, draw, () =>
      this.persist(true),
    );
  }

  get warning() {
    return this.recovery ? "Nuovi accessi sospesi. Riconnessione…" : "";
  }

  get guest() {
    return this.session.role === "guest";
  }

  get demo() {
    return this.session.role === "demo";
  }

  get game() {
    return this.session.game;
  }

  get pending() {
    return this.session.pending;
  }

  private get uncorrected() {
    return this.pending && !("time" in this.pending) ? this.pending : undefined;
  }

  private get hasChannel() {
    return this.guest ? !!this.host?.open : this.room.links.size > 0;
  }

  // Sync may still be in progress. Capture first and correct the timestamp later.
  get canBuzz() {
    return (
      this.guest &&
      !this.retired &&
      this.game.open &&
      !this.pending &&
      !this.message &&
      !this.game.queue.some((b) => b.player === this.session.id)
    );
  }

  get best() {
    return this.clock.best();
  }

  private get ready() {
    return this.online && now() - this.lastPong < suspect && this.clock.ready();
  }

  persist(urgent = false) {
    if (!this.demo)
      save(this.session, urgent).catch(() => {
        this.storageError = true;
        this.draw();
      });
  }

  start() {
    if (!this.guest) void this.director.restore();
    if (this.demo) {
      this.state = "Prova locale";
      this.online = true;
      return;
    }
    if (!this.guest && this.game.open) toggle(this.game);
    // A guest is admitted only after the first snapshot. Saving a failed
    // login here would overwrite the last working identity for this room.
    if (!this.guest) this.persist(true);
    this.timer = window.setInterval(() => this.tick(), 500);
    document.addEventListener("visibilitychange", this.wake);
    window.addEventListener("online", this.wake);
    window.addEventListener("pageshow", this.wake);
    window.addEventListener("pagehide", this.hide);
    this.network?.addEventListener("change", this.wake);
    this.connect();
  }

  private hide = () => {
    if (!this.guest || this.online || this.pending) this.persist(true);
  };
  private wake = () => {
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
    else for (const c of this.room.links.values()) send(c, { type: "resync" });
  }

  private detach() {
    this.resetClock();
    clearTimeout(this.retryBuzz);
    this.recovery = undefined;
    this.online = false;
    const p = this.peer;
    this.peer = undefined;
    this.host = undefined;
    this.room.clear();
    p?.destroy();
  }

  stop() {
    this.director.stop();
    this.images.clear();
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

  private retry(text: string) {
    if (this.retired || this.reconnect) return;
    this.state = text;
    this.detach();
    this.reconnect = window.setTimeout(() => {
      this.reconnect = 0;
      this.connect();
    }, backoff(this.attempt++));
    this.draw();
  }

  // PeerJS may still deliver callbacks from a previous connection after retry.
  // Every callback checks that it still owns the peer or channel.
  private async connect() {
    if (this.retired) return;
    this.started = now();
    try {
      await this.relay.prepare(this.game.code, this.guest);
      if (this.retired || this.reconnect || this.peer) return;
      const { peer: p, target } = createPeer(
        this.game.code,
        this.guest,
        this.relay.servers,
      );
      this.peer = p;
      p.on("error", (err) => {
        if (this.peer !== p) return;
        if (this.online && this.hasChannel) {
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
        if (!this.guest && this.peer === p)
          this.room.accept(c, () => this.peer === p);
        else c.close();
      });
      p.on("open", () => {
        if (this.peer !== p) return;
        this.recovery = undefined;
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
    if (this.recovery) return;
    this.recovery = new SignalRecovery(now());
    this.draw();
  }

  // A queue entry also confirms delivery when the explicit ACK was lost.
  // Never resend an old touch into a new round after a reconnect.
  private apply(game: Game) {
    if (
      this.game.roundId !== game.roundId ||
      this.game.round !== game.round ||
      game.queue.some((b) => b.player === this.session.id)
    ) {
      this.clearPending();
      this.message = "";
    }
    const firstSnapshot = !this.online;
    this.session.game = game;
    this.persist(firstSnapshot);
    if (!this.online) {
      this.online = true;
      this.attempt = 0;
      if (this.pending) this.transmit(true);
      this.tick();
    }
  }

  private join(c: Link) {
    this.host = c;
    const onLost = () => {
      if (this.host === c) this.retry("Riconnessione…");
    };
    c.on("error", onLost);
    c.on("close", onLost);
    c.on("open", () => {
      if (this.host !== c) return;
      const { id, token, name } = this.session;
      send(c, { type: "hello", id, token, name });
    });
    c.on("data", (data) => {
      const m = data as HostMessage;
      if (this.host !== c || !m) return;
      if (m.type === "chunk") return void this.images.receive(m, c, this.draw);
      const at = now();
      if (m.type === "reject") {
        this.state = m.error;
        this.stop();
        this.draw();
        return;
      }
      if (m.type === "game") {
        if (
          !m.game ||
          m.game.code !== this.game.code ||
          m.game.rev < this.game.rev
        )
          return;
        if (!this.online) this.lastPong = at;
        this.apply(m.game);
      }
      if (m.type === "update") {
        if (m.rev <= this.game.rev) return;
        const game = applyUpdate(this.game, m);
        if (!game || !this.online) return send(c, { type: "sync" });
        this.apply(game);
      }
      if (m.type === "resync") {
        this.resetClock();
        this.tick();
      }
      if (m.type === "pong") {
        if (!this.clock.reply(m.seq, m.t2, m.t3, at)) return;
        this.lastPong = at;
        const touch = this.uncorrected;
        if (touch) this.submit(touch);
        if (m.rev > this.game.rev) send(c, { type: "sync" });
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

  private ping() {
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

  private tick() {
    if (this.retired || this.demo) return;
    const t = now();
    if (Math.abs(Date.now() - t - this.wallDifference) > 100) this.resync();
    if (
      this.peer &&
      this.recovery?.tick(this.peer, t, this.hasChannel) === "restart"
    )
      return this.retry("Segnalazione assente. Riprovo…");
    if (!this.online && !this.reconnect && t - this.started > 15000)
      return this.retry("Connessione lenta. Riprovo…");
    if (this.guest && this.online) {
      if (t - this.lastPong > lost)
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
        : t - this.lastPong > suspect
          ? "Rete instabile"
          : "Sincronizzazione…";
    }
    if (!this.guest) this.room.expire(t);
    this.draw();
  }

  private clearPending() {
    clearTimeout(this.retryBuzz);
    this.session.pending = undefined;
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
    else if ("time" in this.pending)
      send(this.host, { type: "buzz", b: this.pending });
    else this.ping();
  }

  private submit(touch: Touch) {
    const v = this.best;
    this.session.pending = v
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
      round: this.game.round,
      roundId: this.game.roundId,
      player: this.session.id,
      local,
    });
    this.draw();
  }
}
