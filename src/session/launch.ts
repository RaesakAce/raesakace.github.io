import { graceMs, now, record } from "../game";
import type { Live } from "./live";

// Only the deadline is public during the countdown. Keep even the text
// options off the wire until the host commits the opening.
export class Launch {
  private timeout?: number;
  constructor(private live: Live) {}
  get ready() {
    const { game, director, room, session, online, demo } = this.live;
    if (
      director.busy ||
      director.revealed ||
      game.open ||
      (!online && !room.links.size) ||
      now() < game.closed + graceMs ||
      Object.keys(session.receipts ?? {}).length
    )
      return false;
    if (director.current?.tipo === "multipla") return !director.visible;
    const frame = director.active?.prepared;
    return (
      !!frame &&
      room.media.has(frame.key) &&
      (demo || game.players.every((p) => room.media.ready(frame.key, p.id)))
    );
  }
  start() {
    const { session, game, room } = this.live;
    if (game.countdown || !this.ready) return;
    room.timer.enableSound();
    if (!session.countdownEnabled) return this.commit();
    game.countdown = now() + 3000;
    record(game, "Conto alla rovescia");
    room.publish();
    this.timeout = window.setTimeout(() => this.commit(), 3000);
  }
  private commit() {
    const { game, director } = this.live;
    // Connections and acknowledgments can change during the countdown.
    if (!this.ready) {
      director.error =
        "Avvio sospeso. Controlla connessioni e tocchi in attesa.";
      return this.cancel();
    }
    delete game.countdown;
    director.error = "";
    if (director.current?.tipo === "multipla") director.showText(true);
    else director.showImage(true);
  }
  cancel() {
    this.stop();
    if (!this.live.game.countdown) return;
    delete this.live.game.countdown;
    record(this.live.game, "Avvio annullato");
    this.live.room.publish();
  }
  stop() {
    clearTimeout(this.timeout);
  }
}
