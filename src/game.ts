import { quizTypes } from "./quiz/kinds";
export { quizTypes };
import type { Category, Progress, Slide } from "./quiz/model";
export const faces = [
  "Normale",
  "Normale",
  "Normale",
  "1 v 1",
  "Jolly",
  "Tutti contro tutti",
] as const;
// Only the first arrival must meet this deadline. A clock correction can
// complete later if the host still has the same round and its receipt.
export const graceMs = 500;
export const maxPlayers = 12;
export const historyLimit = 150;

export type Player = { id: string; name: string; score: number };
export type Buzz = {
  id: string;
  player: string;
  round: number;
  roundId?: string;
  local: number;
  time: number;
  error: number;
};
export type Touch = Omit<Buzz, "time" | "error">;
export type Entry = {
  id?: string;
  at: number;
  text: string;
  points?: { player: string; delta: number };
  reverses?: string;
};
export type Game = {
  code: string;
  players: Player[];
  rev: number;
  round: number;
  roundId?: string;
  open: boolean;
  opened: number;
  closed: number;
  // The turn grants setup controls only. It never gates the buzzer.
  turn?: string;
  // Absent while setup is locked. An empty list means the pack is exhausted.
  turnCategories?: Category[];
  category?: Category;
  // Only for the current question when drawing without a fixed category.
  drawnCategory?: Category;
  modeManual?: boolean;
  mode: string;
  rolls: number;
  // Changing category may clear the selection without losing the roll count.
  quiz?: {
    type?: (typeof quizTypes)[number];
    rolls: number;
    source?: "manual" | "deck";
  };
  slide?: Slide;
  queue: Buzz[];
  passed?: string[];
  excluded?: string[];
  countdown?: number;
  history: Entry[];
};
// Only Game is replicated. Session also holds private data needed to resume.
export type Session = {
  role: "host" | "guest" | "demo";
  game: Game;
  id: string;
  name: string;
  token: string;
  keys: Record<string, string>;
  pending?: Touch | Buzz;
  receipts?: Record<string, Touch & { arrived: number }>;
  turnOrder?: string[];
  deck?: Progress;
  timer?: import("./session/timer").TimerSettings;
  countdownEnabled?: boolean;
  savedAt?: number;
};
export const now = () => performance.timeOrigin + performance.now();
export function random(n: number) {
  const a = new Uint32Array(1);
  do {
    crypto.getRandomValues(a);
  } while (a[0] >= 2 ** 32 - (2 ** 32 % n));
  return a[0] % n;
}
export function uid() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export function roomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 5 }, () => chars[random(chars.length)]).join("");
}
export function create(
  role: Session["role"],
  code = roomCode(),
  name = "",
): Session {
  const players =
    role === "demo"
      ? ["Marta", "Luca", "Sofia", "Leo"].map((name, i) => ({
          name,
          id: "demo" + i,
          score: 0,
        }))
      : [];
  return {
    role,
    id: uid(),
    name,
    token: uid(),
    keys: {},
    game: {
      code,
      players,
      rev: 0,
      round: 0,
      open: false,
      opened: 0,
      closed: 0,
      mode: "",
      rolls: 0,
      queue: [],
      history: [],
    },
  };
}
export function record(g: Game, text: string) {
  g.rev++;
  g.history.unshift({ id: uid(), text, at: now() });
  g.history.length = Math.min(historyLimit, g.history.length);
}
export function admit(s: Session, id: string, token: string, name: string) {
  if (
    !/^[a-f0-9]{32}$/.test(id) ||
    !/^[a-f0-9]{32}$/.test(token) ||
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 18
  )
    return "Dati di accesso non validi.";
  if (s.keys[id])
    return s.keys[id] === token ? "" : "Identità non riconosciuta.";
  const g = s.game;
  if (g.players.length >= maxPlayers)
    return `Stanza piena. Massimo ${maxPlayers} giocatori.`;
  if (g.players.some((p) => p.name.toLowerCase() === name.trim().toLowerCase()))
    return "Nome già in uso. Scegline un altro.";
  s.keys[id] = token;
  g.players.push({ name: name.trim(), id, score: 0 });
  record(g, name + " entra in partita");
  return "";
}
export function toggle(g: Game, at = now(), excludePassed = false) {
  if (g.countdown) return;
  if (!g.open && g.closed && at < g.closed + graceMs) return;
  if (g.open) {
    g.open = false;
    g.closed = at;
    record(g, "Buzzer chiuso · apertura " + g.round);
  } else {
    const skipped = excludePassed ? passedPlayers(g) : [];
    if (excludePassed && skipped.length >= g.players.length) return;
    g.excluded = skipped.map((p) => p.id);
    g.passed = [];
    g.open = true;
    g.queue = [];
    g.round++;
    g.roundId = uid();
    g.opened = at;
    g.closed = 0;
    record(
      g,
      "Buzzer aperto · apertura " +
        g.round +
        (skipped.length
          ? " · Esclusi " + skipped.map((p) => p.name).join(", ")
          : ""),
    );
  }
}
export function passedPlayers(g: Game) {
  return g.players.filter(
    (p) => g.passed?.includes(p.id) || g.excluded?.includes(p.id),
  );
}
export function pass(g: Game, id: string) {
  const player = g.players.find((p) => p.id === id);
  if (!player || !g.queue.some((b) => b.player === id)) return;
  const passed = g.passed ?? [];
  const restore = passed.includes(id);
  g.passed = restore ? passed.filter((p) => p !== id) : [...passed, id];
  record(g, player.name + (restore ? " torna in coda" : " ha già risposto"));
}
export function roll(g: Game) {
  if (g.open || g.countdown) return;
  delete g.modeManual;
  g.mode = faces[random(faces.length)];
  g.rolls++;
  record(g, "Modalità · tiro " + g.rolls + " · " + g.mode);
}
export function rollQuiz(
  g: Game,
  choices: readonly (typeof quizTypes)[number][] = quizTypes,
) {
  if (g.open || g.countdown || !choices.length) return;
  g.quiz = {
    type: choices[random(choices.length)],
    rolls: (g.quiz?.rolls ?? 0) + 1,
  };
  record(g, "Tipo di quiz · tiro " + g.quiz.rolls + " · " + g.quiz.type);
}
export function score(g: Game, id: string, delta: number) {
  const p = g.players.find((x) => x.id === id);
  if (!p || !Number.isSafeInteger(delta) || !delta) return;
  p.score += delta;
  record(
    g,
    p.name + " " + (delta > 0 ? "+" : "") + delta + " → " + p.score + " pt",
  );
  g.history[0].points = { player: id, delta };
}
// History deltas are append-only. A correction offsets the original amount
// even if more points have since been assigned to that player.
export function undoScore(g: Game, id: string) {
  const change = g.history.find((e) => e.id === id)?.points;
  if (!change || g.history.some((e) => e.reverses === id)) return;
  const player = g.players.find((p) => p.id === change.player);
  if (!player) return;
  player.score -= change.delta;
  record(
    g,
    "Annullati " +
      (change.delta > 0 ? "+" : "") +
      change.delta +
      " · " +
      player.name +
      " → " +
      player.score +
      " pt",
  );
  g.history[0].reverses = id;
}
export function receive(g: Game, b: Buzz, arrived = now()) {
  if (!b || b.round !== g.round || b.roundId !== g.roundId || !g.round)
    return "Turno superato";
  const p = g.players.find((x) => x.id === b.player);
  if (
    !p ||
    typeof b.id !== "string" ||
    !b.id ||
    ![b.time, b.local, b.error].every(Number.isFinite) ||
    b.error < 0
  )
    return "Dati non validi";
  if (g.excluded?.includes(b.player)) return "Hai già risposto";
  const previous = g.queue.find((x) => x.player === b.player);
  if (previous) return previous.id === b.id ? "" : "Già prenotato";
  if (g.queue.some((x) => x.id === b.id)) return "Evento duplicato";
  if (
    b.time < g.opened - b.error ||
    (!g.open && (b.time - b.error > g.closed || arrived > g.closed + graceMs))
  )
    return "Fuori tempo";
  g.queue.push(b);
  g.queue.sort((a, c) => a.time - c.time);
  record(
    g,
    "Apertura " +
      g.round +
      " · " +
      p.name +
      " · " +
      clock(b.time) +
      " (locale " +
      clock(b.local) +
      ")",
  );
  return "";
}
export function possibleTies(queue: Buzz[], index: number) {
  const b = queue[index];
  return queue
    .slice(0, index)
    .filter((other) => b.time - other.time <= other.error + b.error);
}
export function clock(t: number) {
  const d = new Date(Math.round(t));
  return (
    d.toTimeString().slice(0, 8) +
    "." +
    String(d.getMilliseconds()).padStart(3, "0")
  );
}
export function sample(t1: number, t2: number, t3: number, t4: number) {
  const rtt = Math.max(0, t4 - t1 - (t3 - t2));
  return { rtt, offset: (t2 - t1 + (t3 - t4)) / 2, at: t4 };
}
