import { now, sample } from "../game";

type Sample = ReturnType<typeof sample>;
const maxAge = 7000;
export const heartbeat = 2000;
export const suspect = 4000;
export const lost = 8000;
export const syncInterval = 10000;

// Keep each reply bound to a single probe in the current connection/wake cycle.
export class ClockSync {
  private sent = new Map<number, number>();
  private sequence = 0;
  private samples: Sample[] = [];

  reset() {
    this.sent.clear();
    this.samples = [];
  }

  probe(t1 = now()) {
    for (const [seq, at] of this.sent)
      if (t1 - at > heartbeat) this.sent.delete(seq);
    const seq = ++this.sequence;
    this.sent.set(seq, t1);
    return { seq, t1 };
  }

  reply(seq: number, t2: number, t3: number, t4 = now()) {
    const t1 = this.sent.get(seq);
    this.sent.delete(seq);
    if (
      t1 === undefined ||
      ![t2, t3, t4].every(Number.isFinite) ||
      t4 < t1 ||
      t4 - t1 > heartbeat ||
      t3 < t2 ||
      t3 - t2 > t4 - t1 + 2
    )
      return false;
    const value = sample(t1, t2, t3, t4);
    const prior = this.best(t4);
    // Disjoint offset intervals imply a clock step or an invalid measurement.
    // A much slower path can also make the old minimum RTT misleading.
    if (
      prior &&
      (Math.abs(value.offset - prior.offset) >
        uncertainty(prior) + uncertainty(value) ||
        value.rtt > Math.max(100, prior.rtt * 3))
    )
      this.reset();
    this.samples = [...this.recent(t4).slice(-2), value];
    return true;
  }

  private recent(t: number) {
    return this.samples.filter((v) => t - v.at < maxAge);
  }
  best(t = now()): Sample | undefined {
    return this.recent(t).sort((a, b) => a.rtt - b.rtt)[0];
  }
  ready(t = now()) {
    const current = this.recent(t);
    return current.length >= 3 && t - current[current.length - 1].at < suspect;
  }
}
export function uncertainty(v: Sample) {
  return Math.ceil(v.rtt / 2) + 1;
}
