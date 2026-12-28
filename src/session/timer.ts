import { toggle, type Session } from "../game";

export type TimerSettings = {
  seconds: number;
  start: "manual" | "open" | "first";
  close: boolean;
  sound: boolean;
};
const defaults: TimerSettings = {
  seconds: 10,
  start: "manual",
  close: false,
  sound: false,
};

// Only the host owns a deadline. Persist preferences, never a delayed command
// that could close a different round after a reload.
export class RoundTimer {
  private end = 0;
  private left: number;
  private round: number;
  private received: boolean;
  private timeout?: number;
  private audio?: AudioContext;
  constructor(
    private session: Session,
    private publish: () => void,
    private draw: () => void,
    private save: () => void,
  ) {
    this.left = this.settings.seconds * 1000;
    this.round = session.game.round;
    this.received = !!session.game.queue.length;
  }
  get settings() {
    return this.session.timer ?? defaults;
  }
  get running() {
    return !!this.end;
  }
  get remaining() {
    return this.end ? Math.max(0, this.end - Date.now()) : this.left;
  }
  configure(patch: Partial<TimerSettings>) {
    this.session.timer = { ...this.settings, ...patch };
    if (patch.seconds) this.reset();
    if (patch.sound) this.enableSound();
    this.save();
    this.draw();
  }
  enableSound() {
    if (!this.settings.sound || typeof AudioContext === "undefined") return;
    try {
      this.audio ??= new AudioContext();
      void this.audio.resume().catch(() => {});
    } catch {
      /* The visual alarm also works without an audio device. */
    }
  }
  private beep() {
    const ctx = this.audio;
    if (!this.settings.sound || !ctx || ctx.state !== "running") return;
    const tone = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime;
    tone.frequency.value = 880;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    tone.connect(gain).connect(ctx.destination);
    tone.start();
    tone.stop(t + 0.5);
  }
  observe() {
    const g = this.session.game;
    if (this.round !== g.round) {
      this.round = g.round;
      this.received = false;
      this.reset();
      if (this.settings.start === "open") this.start();
    }
    if (g.queue.length && !this.received) {
      this.received = true;
      if (this.settings.start === "first" && g.open) this.start();
    }
  }
  start() {
    if (this.running) return;
    this.end = Date.now() + (this.left || this.settings.seconds * 1000);
    this.schedule();
  }
  private schedule() {
    clearTimeout(this.timeout);
    const round = this.session.game.round;
    this.timeout = window.setTimeout(() => {
      if (!this.running || this.session.game.round !== round) return;
      if (this.remaining > 0) return this.schedule();
      this.end = this.left = 0;
      if (this.settings.close && this.session.game.open) {
        toggle(this.session.game);
        this.publish();
      } else this.draw();
      this.beep();
    }, Math.ceil(this.remaining));
    this.draw();
  }
  pause() {
    this.left = this.remaining;
    this.end = 0;
    clearTimeout(this.timeout);
    this.draw();
  }
  add() {
    if (this.running) {
      this.end += 5000;
      this.schedule();
    } else {
      this.left += 5000;
      this.draw();
    }
  }
  reset() {
    this.end = 0;
    this.left = this.settings.seconds * 1000;
    clearTimeout(this.timeout);
    this.draw();
  }
  stop() {
    clearTimeout(this.timeout);
    void this.audio?.close().catch(() => {});
  }
}
