import { RoundTimer } from "./timer";
import { Director } from "../quiz/director";
import { applyTurnRequest, syncTurnChoices } from "./turnSetup";
import { Outbox } from "../quiz/media";
import {
  now,
  admit,
  receive,
  record,
  graceMs,
  type Session,
  type Touch,
  type Buzz,
} from "../game";
import type { Link } from "../network/peer";
import { send, type PlayerMessage } from "../network/protocol";
import { updateFor } from "./replica";
import { lost } from "../network/sync";

type Stats = { last: number; rtt?: number; error?: number };

// One authoritative roster per room. A reconnect replaces the player's
// channel, never their score, identity or outstanding reservation.
export class HostRoom {
  readonly links = new Map<string, Link>();
  readonly stats = new Map<string, Stats>();
  private published: number;
  readonly timer: RoundTimer;
  readonly media: Outbox;
  readonly director: Director;

  constructor(
    private readonly session: Session,
    private readonly persist: () => void,
    private readonly draw: () => void,
  ) {
    this.timer = new RoundTimer(session, () => this.publish(), draw, persist);
    this.published = session.game.rev;
    this.media = new Outbox(this.links, draw);
    this.director = new Director(session, this, draw, persist);
  }

  private get game() {
    return this.session.game;
  }

  clear() {
    this.links.clear();
    this.stats.clear();
  }

  expire(t: number) {
    for (const [id, v] of this.stats)
      if (t - v.last > lost) {
        this.links.get(id)?.close();
        this.stats.delete(id);
        this.links.delete(id);
      }
  }

  private snapshot(c: Link) {
    send(c, { type: "game", game: this.game });
  }

  // A delta requires exactly one new revision. Send a snapshot to newcomers
  // and whenever the previous revision is missing.
  publish(buzz?: Buzz, newcomer?: Link) {
    this.timer.observe();
    // A private deck change can affect the player even without a new slide.
    // Fold the controls into the same revision when an event already exists.
    if (syncTurnChoices(this.game, this.director)) {
      buzz = undefined;
      if (this.published === this.game.rev)
        record(
          this.game,
          this.director.active
            ? "Domanda selezionata"
            : "Scelte del turno aggiornate",
        );
    }
    const changed = this.published !== this.game.rev;
    const update =
      this.game.rev === this.published + 1
        ? updateFor(this.game, buzz)
        : undefined;
    this.published = this.game.rev;
    // A new round supersedes all outstanding reservations together.
    if (
      this.session.receipts &&
      Object.values(this.session.receipts).some(
        (t) => t.round !== this.game.round || t.roundId !== this.game.roundId,
      )
    )
      this.session.receipts = undefined;
    if (changed) this.persist();
    for (const c of this.links.values()) {
      if (c === newcomer || (changed && !update)) this.snapshot(c);
      else if (update) send(c, update);
    }
    this.draw();
  }

  // Reserve the first arrival while the guest measures the clock offset.
  // Keep this on the host so a refresh or a lost pong cannot move the deadline.
  private reserve(touch: Touch, id: string, arrived: number) {
    if (
      touch.round !== this.game.round ||
      touch.roundId !== this.game.roundId ||
      !this.game.round
    )
      return "Turno superato";
    if (this.game.excluded?.includes(id)) return "Hai già risposto";
    if (!touch.id || !Number.isFinite(touch.local)) return "Dati non validi";
    const previous =
      this.session.receipts?.[id] ??
      this.game.queue.find((b) => b.player === id);
    if (previous) return previous.id === touch.id ? "" : "Già prenotato";
    if (!this.game.open && arrived > this.game.closed + graceMs)
      return "Fuori tempo";
    this.session.receipts ??= {};
    this.session.receipts[id] = { ...touch, player: id, arrived };
    this.persist();
    this.draw();
    return "";
  }

  accept(c: Link, isCurrent: () => boolean) {
    let id = "";
    const drop = () => {
      if (this.links.get(id) === c) {
        this.links.delete(id);
        this.stats.delete(id);
        this.draw();
      }
    };
    c.on("close", drop);
    c.on("error", drop);
    c.on("data", (data) => {
      const m = data as PlayerMessage;
      if (!isCurrent() || !c.open || !m) return;
      const t2 = now();
      if (!id && m.type === "hello") {
        const error = admit(this.session, m.id, m.token, m.name);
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
        this.media.reconnect(c);
        return;
      }
      if (!id || this.links.get(id) !== c) return;
      if (m.type === "turn") {
        if (applyTurnRequest(this.game, this.director, id, m)) this.publish();
        else this.snapshot(c);
        return;
      }
      if (m.type === "ready") this.media.acknowledge(m.key, c);
      if (m.type === "sync") this.snapshot(c);
      if (m.type === "ping") {
        if (m.touch) {
          const error = this.reserve(m.touch, id, t2);
          if (error) return send(c, { type: "ack", id: m.touch.id, error });
        }
        this.stats.set(id, { last: t2, rtt: m.rtt, error: m.error });
        send(c, {
          type: "pong",
          seq: m.seq,
          t2,
          t3: now(),
          rev: this.game.rev,
        });
      }
      if (m.type === "buzz" && m.b) {
        const before = this.game.rev;
        const buzz: Buzz = { ...m.b, player: id };
        const receipt = this.session.receipts?.[id];
        const reserved =
          receipt &&
          receipt.id === buzz.id &&
          receipt.roundId === buzz.roundId &&
          receipt.round === buzz.round &&
          receipt.local === buzz.local;
        const error = receive(this.game, buzz, reserved ? receipt.arrived : t2);
        if (reserved) delete this.session.receipts![id];
        // ACK before disk I/O or fan-out. The queue also serves as a receipt.
        send(c, { type: "ack", id: buzz.id, error });
        if (error === "Fuori tempo")
          record(
            this.game,
            "Fuori tempo · " + this.game.players.find((p) => p.id === id)?.name,
          );
        if (before !== this.game.rev) this.publish(error ? undefined : buzz);
      }
    });
  }
}
