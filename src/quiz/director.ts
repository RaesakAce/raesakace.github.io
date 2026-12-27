import { openDB } from "idb";
import { now, uid, record, type Session } from "../game";
import type { HostRoom } from "../session/host";
import {
  available,
  pick,
  prepare,
  type Pack,
  type Crop,
  type Frame,
  type Category,
  type Phase,
  type Kind,
} from "./model";
import { renderImage } from "./images";

// Large blobs are written once, separately from the small session snapshots
// that must survive a refresh immediately after a buzz.
let connection: ReturnType<typeof openDB> | undefined;
function library() {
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

export class Director {
  pack?: Pack;
  busy = false;
  warning = "";
  error = "";
  private stopped = false;
  constructor(
    private session: Session,
    private room: HostRoom,
    private draw: () => void,
    private save: () => void,
  ) {}
  get progress() {
    return this.session.deck;
  }
  get active() {
    return this.progress?.active;
  }
  get current() {
    return this.pack?.domande.find((q) => q.id === this.active?.id);
  }
  get remaining() {
    return this.pack && this.progress
      ? available(this.pack, this.progress)
      : [];
  }
  private get game() {
    return this.session.game;
  }
  get visible() {
    return this.game.slide;
  }
  get disabled() {
    return this.busy || this.game.open;
  }
  stop() {
    this.stopped = true;
    this.room.media.keep([]);
  }
  private update(message?: string) {
    if (this.stopped) return;
    if (message) {
      record(this.game, message);
      this.room.publish();
    } else {
      this.save();
      this.draw();
    }
  }
  async restore() {
    if (!this.progress) return;
    this.busy = true;
    try {
      const pack = (await (await library()).get("packs", this.progress.key)) as
        | Pack
        | undefined;
      if (!pack || this.stopped) throw Error();
      this.pack = pack;
      // A returning player may need both the visible hint and a staged image.
      if (this.visible?.kind === "image") await this.loadFrame(this.visible);
      if (this.active?.prepared) await this.loadFrame(this.active.prepared);
    } catch {
      this.pack = undefined;
      this.room.media.keep([]);
      this.error =
        "Pacchetto non recuperabile. Ricarica il file per continuare.";
    } finally {
      this.busy = false;
      if (!this.stopped) this.draw();
    }
  }
  async install(pack?: Pack) {
    if (this.disabled || this.stopped) return;
    const previous = this.progress?.key;
    this.busy = true;
    this.error = this.warning = "";
    const key = uid();
    this.draw();
    try {
      if (pack && this.session.role !== "demo") {
        try {
          await (await library()).put("packs", pack, key);
        } catch {
          this.warning =
            "Pacchetto in memoria. Dopo un aggiornamento dovrai ricaricare il file.";
        }
      }
      if (this.stopped) return;
      this.room.media.keep([]);
      this.pack = pack;
      this.session.deck = pack ? { key, used: [] } : undefined;
      const shown = !!this.visible;
      delete this.game.slide;
      this.update(shown ? "Domanda terminata" : undefined);
      if (previous && this.session.role !== "demo") {
        void library()
          .then((db) => db.delete("packs", previous))
          .catch(() => {});
      }
    } finally {
      this.busy = false;
      if (!this.stopped) this.draw();
    }
  }
  select(category: Category | "", kind: Kind) {
    if (!this.progress || this.disabled || this.active) return;
    const q = pick(this.remaining, category, kind);
    if (!q) return;
    this.error = "";
    this.progress.active = prepare(q);
    this.update();
  }
  private markUsed() {
    if (
      this.progress &&
      this.active &&
      !this.progress.used.includes(this.active.id)
    )
      this.progress.used.push(this.active.id);
  }
  finish(putBack = false) {
    const progress = this.progress;
    if (this.disabled || !progress?.active) return;
    if (putBack)
      progress.used = progress.used.filter((id) => id !== this.active!.id);
    else this.markUsed();
    this.error = "";
    progress.active = undefined;
    this.room.media.keep([]);
    const shown = !!this.visible;
    delete this.game.slide;
    this.update(shown ? "Domanda terminata" : undefined);
  }
  showText(reveal = false) {
    const q = this.current,
      options = this.active?.options;
    if (this.disabled || q?.tipo !== "multipla" || !options) return;
    if (reveal && this.visible?.kind !== "text") return;
    this.game.slide = {
      kind: "text",
      question: q.domanda,
      options: [...options],
      ...(reveal ? { correct: options.indexOf(q.corretta) } : {}),
    };
    this.markUsed();
    this.update(reveal ? "Risposta rivelata" : "Domanda a scelta multipla");
  }
  setCrop(crop: Crop) {
    if (!this.active || this.disabled || this.visible) return;
    this.active.crop = crop;
    delete this.active.prepared;
    this.room.media.keep([]);
    this.update();
  }
  private async loadFrame(frame: Frame) {
    const q = this.current;
    if (!q || !("immagine" in q)) throw Error();
    const source = this.pack!.images.get(q.immagine)!;
    const crop = frame.phase === "crop" ? this.active?.crop : undefined;
    if (frame.phase === "crop" && !crop) throw Error();
    const bytes = await (await renderImage(source, crop)).arrayBuffer();
    if (!this.stopped) this.room.media.add(frame.key, bytes);
  }
  async preload(phase: Phase) {
    const active = this.active;
    if (this.disabled || !active || this.stopped) return;
    const frame = { key: uid(), phase };
    this.busy = true;
    this.error = "";
    this.draw();
    try {
      await this.loadFrame(frame);
      if (this.stopped) return;
      active.prepared = frame;
      this.room.media.keep([
        frame.key,
        ...(this.visible?.kind === "image" ? [this.visible.key] : []),
      ]);
      this.update();
    } catch {
      this.error = "Immagine non disponibile. Riprova.";
    } finally {
      this.busy = false;
      if (!this.stopped) this.draw();
    }
  }
  showImage() {
    const frame = this.active?.prepared;
    if (this.disabled || !frame || !this.room.media.has(frame.key)) return;
    // Schedule against host time, using a bounded lead for slower peers.
    const rtts = Array.from(this.room.stats.values(), (v) => v.rtt ?? 0);
    const lead =
      this.session.role === "demo"
        ? 0
        : Math.min(1800, Math.max(500, ...rtts.map((r) => r + 150)));
    this.game.slide = { kind: "image", ...frame, showAt: now() + lead };
    delete this.active!.prepared;
    this.room.media.keep([frame.key]);
    this.markUsed();
    this.update(
      frame.phase === "crop" ? "Dettaglio mostrato" : "Immagine mostrata",
    );
  }
}
