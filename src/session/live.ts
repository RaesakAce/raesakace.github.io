import { Launch } from "./launch";
import { watchPage } from "./pageEvents";
import { Inbox } from "../quiz/media";
import { restoreThemes } from "../quiz/themes";
import { now, toggle, type Game, type Session } from "../game";
import { Relay } from "../network/relay";
import {
  backoff,
  createPeer,
  SignalRecovery,
  type Peer,
  type Link,
} from "../network/peer";
import { save } from "./storage";
import { HostRoom } from "./host";
import { send, type HostMessage, type TurnAction } from "../network/protocol";
import { applyUpdate } from "./replica";
import { PlayerBuzzer } from "./playerBuzzer";

// Owns one running session. PeerJS signaling may reconnect independently
// of the data channels and of the player's clock measurements.
export class Live {
  readonly launch = new Launch(this);
  readonly room: HostRoom;
  private turnPendingUntil = 0;
  readonly images = new Inbox();
  readonly relay = new Relay();
  peer?: Peer;
  host?: Link;
  online = false;
  state = "Connessione…";
  storageError = false;
  readonly buzzer: PlayerBuzzer;

  private recovery?: SignalRecovery;
  private started = 0;
  private unwatch?: () => void;
  private reconnect = 0;
  private attempt = 0;
  private retired = false;
  private wallDifference = Date.now() - now();

  constructor(
    readonly session: Session,
    readonly draw: () => void,
  ) {
    restoreThemes(session.game);
    const persistNow = () => this.persist(true);
    this.buzzer = new PlayerBuzzer(session, persistNow, draw);
    this.room = new HostRoom(session, persistNow, draw);
  }

  get director() {
    return this.room.director;
  }

  get turnChoices() {
    return this.guest &&
      this.online &&
      this.game.turn === this.session.id &&
      !this.game.open &&
      !this.game.countdown &&
      !this.game.slide
      ? this.game.turnCategories
      : undefined;
  }

  get turnPending() {
    return this.turnPendingUntil > now();
  }

  requestTurn(action: TurnAction) {
    if (!this.turnChoices || this.turnPending || !this.host?.open) return;
    // Wait for the authoritative state, with a fallback if the channel stalls.
    this.turnPendingUntil = now() + 2500;
    send(this.host, { type: "turn", rev: this.game.rev, ...action });
    this.draw();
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

  private get hasChannel() {
    return this.guest ? !!this.host?.open : this.room.links.size > 0;
  }

  persist(urgent = false) {
    if (!this.demo)
      save(this.session, urgent).catch(() => {
        this.storageError = true;
        this.draw();
      });
  }

  start() {
    if (!this.guest) {
      delete this.game.countdown;
      void this.director.restore();
    }
    if (this.demo) {
      this.state = "Prova locale";
      this.online = true;
      return;
    }
    if (!this.guest && this.game.open) toggle(this.game);
    // A guest is admitted only after the first snapshot. Saving a failed
    // login here would overwrite the last working identity for this room.
    if (!this.guest) this.persist(true);
    this.unwatch = watchPage(
      () => this.tick(),
      () => this.resync(),
      () => {
        if (!this.guest || this.online || this.session.pending)
          this.persist(true);
      },
    );
    this.connect();
  }

  private resync() {
    this.wallDifference = Date.now() - now();
    if (this.guest) this.buzzer.resetClock();
    else for (const c of this.room.links.values()) send(c, { type: "resync" });
  }

  private detach() {
    this.buzzer.disconnect();
    this.recovery = undefined;
    this.online = false;
    const p = this.peer;
    this.peer = undefined;
    this.host = undefined;
    this.room.clear();
    p?.destroy();
  }

  stop() {
    this.launch.stop();
    this.room.timer.stop();
    this.buzzer.stop();
    this.director.stop();
    this.images.clear();
    this.retired = true;
    this.unwatch?.();
    clearTimeout(this.reconnect);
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

  private apply(game: Game, host: Link, at: number) {
    restoreThemes(game);
    this.turnPendingUntil = 0;
    // Reconcile against the old round before installing the new snapshot.
    this.buzzer.reconcile(game);
    this.session.game = game;
    this.persist(!this.online);
    if (!this.online) {
      this.online = true;
      this.attempt = 0;
      this.buzzer.connect(host, at);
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
      switch (m.type) {
        case "reject":
          this.state = m.error;
          this.stop();
          break;
        case "game":
          if (
            !m.game ||
            m.game.code !== this.game.code ||
            m.game.rev < this.game.rev
          )
            return;
          this.apply(m.game, c, at);
          break;
        case "update": {
          if (m.rev <= this.game.rev) return;
          const game = applyUpdate(this.game, m);
          if (!game || !this.online) return send(c, { type: "sync" });
          this.apply(game, c, at);
          break;
        }
        case "resync":
          this.buzzer.resetClock();
          this.tick();
          break;
        case "pong":
          if (!this.buzzer.pong(m, at)) return;
          if (m.rev > this.game.rev) send(c, { type: "sync" });
          break;
        case "ack":
          this.buzzer.acknowledge(m);
          break;
      }
      this.draw();
    });
  }

  private tick() {
    if (this.retired || this.demo) return;
    const t = now();
    // A sleeping device can advance wall time without advancing performance.now().
    // In that case the clock offset from before sleep is no longer usable.
    if (Math.abs(Date.now() - t - this.wallDifference) > 100) this.resync();
    if (
      this.peer &&
      this.recovery?.tick(this.peer, t, this.hasChannel) === "restart"
    )
      return this.retry("Segnalazione assente. Riprovo…");
    if (!this.online && !this.reconnect && t - this.started > 15000)
      return this.retry("Connessione lenta. Riprovo…");
    if (this.guest && this.online) {
      const status = this.buzzer.tick(t);
      if (status === "lost")
        return this.retry("Presentatore assente. Riprovo…");
      this.state = status;
    }
    if (!this.guest) this.room.expire(t);
    this.draw();
  }
}
