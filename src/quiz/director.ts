import { keepAvailableType } from "./draw";
import { typeName } from "./kinds";
import { library } from "./library";
import { parseQuestion } from "./validation";
import { now, uid, record, toggle, type Session } from "../game";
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
import { isRevealed, revealSlide } from "./slides";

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
  get revealed() {
    return isRevealed(this.visible);
  }
  get disabled() {
    return this.busy || this.game.open || !!this.game.countdown;
  }
  stop() {
    this.stopped = true;
    this.room.media.keep([]);
  }
  private refreshChoices() {
    if (this.game.turn) this.room.publish();
    else this.draw();
  }
  private update(message?: string) {
    if (this.stopped) return;
    if (message) {
      record(this.game, message);
      this.room.publish();
    } else {
      this.save();
      this.refreshChoices();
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
      // Saved packs predate theme renames. Reuse the importer's normalization.
      this.pack = { ...pack, domande: pack.domande.map(parseQuestion) };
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
      if (!this.stopped) this.refreshChoices();
    }
  }
  private clearAttempts() {
    this.room.timer?.reset();
    const changed =
      this.game.passed?.length ||
      this.game.excluded?.length ||
      !!this.game.drawnCategory;
    delete this.game.drawnCategory;
    delete this.game.passed;
    delete this.game.excluded;
    return changed;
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
      const flags = pack === this.pack ? this.progress?.flags : undefined;
      this.pack = pack;
      this.session.deck = pack ? { key, used: [], flags } : undefined;
      const shown = this.clearAttempts() || !!this.visible;
      delete this.game.slide;
      const kept = keepAvailableType(this.game, pack?.domande);
      this.update(
        !kept
          ? "Tipo di quiz non disponibile nel nuovo mazzo"
          : shown
            ? "Domanda terminata"
            : undefined,
      );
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
  flag(id: string, note?: string) {
    const deck = this.progress;
    if (!deck || !this.pack?.domande.some((q) => q.id === id)) return;
    deck.flags = deck.flags?.filter((f) => f.id !== id) ?? [];
    if (note !== undefined) deck.flags.push({ id, note: note.trim() });
    this.update();
  }
  restoreUsed(id: string) {
    const deck = this.progress;
    if (!deck || this.disabled || deck.active) return;
    deck.used = deck.used.filter((x) => x !== id);
    this.update();
  }
  // Keep the low-level preview private, including when used without the dice.
  select(category: Category | "", kind: Kind | "", announce = false) {
    if (!this.progress || this.disabled || this.active) return;
    const q = pick(this.remaining, category, kind);
    if (!q) return;
    this.error = "";
    this.progress.active = prepare(q);
    this.progress.previousRound = this.game.round;
    const changed = this.clearAttempts();
    const type = typeName(q.tipo);
    if (
      announce &&
      (!category ||
        this.game.category !== category ||
        this.game.quiz?.type !== type)
    ) {
      // Only publish the two labels. A wildcard draw must not lock later
      // draws to the category that happened to come up this time.
      if (category) this.game.category = category;
      else {
        delete this.game.category;
        this.game.drawnCategory = q.tema;
      }
      if (this.game.quiz?.type !== type)
        this.game.quiz = {
          type,
          rolls: this.game.quiz?.rolls ?? 0,
          source: "deck",
        };
      this.update("Estrazione · " + q.tema + " · " + type);
    } else this.update(changed ? "Nuova domanda" : undefined);
  }
  extract(category: Category | "", kind: Kind | "") {
    this.select(category, kind, true);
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
    else {
      this.markUsed();
      progress.last = this.active!.id;
    }
    this.error = "";
    progress.active = undefined;
    progress.previousRound = this.game.round;
    this.room.media.keep([]);
    const shown = this.clearAttempts() || !!this.visible;
    delete this.game.slide;
    this.update(shown ? "Domanda terminata" : undefined);
  }
  private present(message: string, open: boolean) {
    // One revision carries both the slide and the new round. Phones never
    // receive a separate open command before the corresponding clue.
    if (!open) return this.update(message);
    toggle(this.game);
    this.room.publish();
  }
  async reveal() {
    const q = this.current;
    if (this.stopped || this.disabled || !q || this.revealed) return;
    let clue = this.visible;
    if (
      q.tipo === "personaggio" &&
      clue?.kind === "image" &&
      clue.phase === "crop"
    ) {
      if (this.active?.prepared?.phase !== "full") await this.preload("full");
      // The host can reopen the buzzer while the image is being encoded.
      // Publish the full frame and the answer in a single revision.
      if (
        this.stopped ||
        this.disabled ||
        this.active?.prepared?.phase !== "full"
      )
        return;
      clue = this.takeFrame(now());
      if (!clue) return;
    }
    const slide = revealSlide(q, clue);
    if (!slide) return;
    this.game.slide = slide;
    this.markUsed();
    this.update("Risposta rivelata");
  }
  showText(open = false) {
    const q = this.current,
      options = this.active?.options;
    if (this.disabled || this.visible || q?.tipo !== "multipla" || !options)
      return;
    this.game.slide = {
      kind: "text",
      question: q.domanda,
      options: [...options],
    };
    this.markUsed();
    this.present("Domanda a scelta multipla", open);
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
  private takeFrame(showAt: number) {
    const frame = this.active?.prepared;
    if (!frame || !this.room.media.has(frame.key)) return;
    delete this.active!.prepared;
    this.room.media.keep([frame.key]);
    return { kind: "image" as const, ...frame, showAt };
  }
  showImage(open = false) {
    if (this.disabled) return;
    // Schedule against host time, using a bounded lead for slower peers.
    const rtts = Array.from(this.room.stats.values(), (v) => v.rtt ?? 0);
    const lead =
      open || this.session.role === "demo"
        ? 0
        : Math.min(1800, Math.max(500, ...rtts.map((r) => r + 150)));
    const frame = this.takeFrame(now() + lead);
    if (!frame) return;
    // A resumed session from an older version may have revealed the crop.
    this.game.slide =
      this.visible?.kind === "image" ? { ...this.visible, ...frame } : frame;
    this.markUsed();
    this.present(
      frame.phase === "crop" ? "Dettaglio mostrato" : "Immagine mostrata",
      open,
    );
  }
}
