import { now, uid, type Game, type Touch, type Session } from "../game";
import type { Link } from "../network/peer";
import { send, type HostMessage } from "../network/protocol";
import {
  ClockSync,
  heartbeat,
  lost,
  suspect,
  syncInterval,
  uncertainty,
} from "../network/sync";

// A tap belongs to the round, not to the underlying data channel. Reconnects
// invalidate clock samples and timers but retain the unsent tap in Session.
export class PlayerBuzzer {
  private host?: Link;
  private stopped = false;
  message = "";
  private readonly clock = new ClockSync();
  private probes: number[] = [];
  private lastPong = 0;
  private nextPing = 0;
  private nextSync = 0;

  private retryBuzz = 0;
  private sends = 0;
  private acknowledged = false;

  constructor(
    private readonly session: Session,
    private readonly save: () => void,
    private readonly draw: () => void,
  ) {}
  private get game() {
    return this.session.game;
  }

  get pending() {
    return this.session.pending;
  }

  private get uncorrected() {
    return this.pending && !("time" in this.pending) ? this.pending : undefined;
  }

  // Sync may still be in progress. Capture first and correct the timestamp later.
  get canBuzz() {
    return (
      this.session.role === "guest" &&
      !this.stopped &&
      this.game.open &&
      !this.game.excluded?.includes(this.session.id) &&
      !this.pending &&
      !this.message &&
      !this.game.queue.some((b) => b.player === this.session.id)
    );
  }

  get best() {
    return this.clock.best();
  }

  private get ready() {
    return !!this.host && now() - this.lastPong < suspect && this.clock.ready();
  }

  resetClock() {
    for (const timer of this.probes) clearTimeout(timer);
    this.probes = [];
    this.clock.reset();
    this.nextPing = this.nextSync = 0;
  }

  disconnect() {
    this.resetClock();
    clearTimeout(this.retryBuzz);
    this.host = undefined;
  }

  stop() {
    this.stopped = true;
    this.disconnect();
  }

  // Wait for the first full snapshot before retransmitting. It may show
  // that the previous tap was accepted, or that its round has ended.
  connect(host: Link, at: number) {
    this.host = host;
    this.lastPong = at;
    if (this.pending) this.transmit(true);
  }

  // A queue entry also confirms delivery when the explicit ACK was lost.
  // Never resend an old touch into a new round after a reconnect.
  reconcile(game: Game) {
    if (
      this.game.roundId !== game.roundId ||
      this.game.round !== game.round ||
      game.queue.some((b) => b.player === this.session.id)
    ) {
      this.clearPending();
      this.message = "";
    }
  }

  acknowledge({ id, error }: Extract<HostMessage, { type: "ack" }>) {
    if (this.pending?.id !== id) return;
    if (error) {
      this.clearPending();
      this.message = error;
      this.save();
    } else this.acknowledged = true;
  }

  pong({ seq, t2, t3 }: Extract<HostMessage, { type: "pong" }>, at: number) {
    if (!this.clock.reply(seq, t2, t3, at)) return false;
    this.lastPong = at;
    const touch = this.uncorrected;
    if (touch) this.submit(touch);
    return true;
  }
  private ping() {
    if (!this.host?.open) return;
    const v = this.best;
    send(this.host, {
      type: "ping",
      ...this.clock.probe(),
      touch: this.uncorrected,
      rtt: v?.rtt,
      error: v ? uncertainty(v) : undefined,
    });
  }

  tick(t: number) {
    if (t - this.lastPong > lost) return "lost";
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
    return this.ready
      ? "Connesso"
      : t - this.lastPong > suspect
        ? "Rete instabile"
        : "Sincronizzazione…";
  }

  private clearPending() {
    clearTimeout(this.retryBuzz);
    this.session.pending = undefined;
    this.acknowledged = false;
  }

  private transmit(first = false) {
    clearTimeout(this.retryBuzz);
    if (!this.pending || !this.host || this.stopped) return;
    if (first) {
      this.sends = 0;
      this.acknowledged = false;
    }
    // Two retries fit inside the 500 ms close window, independent of tick().
    const delay = [130, 170, 400][this.sends++] ?? 1000;
    this.retryBuzz = window.setTimeout(() => this.transmit(), delay);
    // After an ACK, ask only for the missed queue update. Keep the saved tap
    // until the authoritative queue or a new round confirms it is safe to drop.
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
    this.save();
    this.transmit(true);
  }

  buzz(eventTime: number) {
    if (!this.canBuzz) return;
    // Event timestamps may be absolute or relative to this tab's time origin.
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
