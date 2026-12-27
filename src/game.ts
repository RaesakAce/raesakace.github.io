import type { Progress, Slide } from "./quiz/model";
export const faces = [
  "Normale",
  "Normale",
  "Normale",
  "1 v 1",
  "Jolly",
  "Tutti contro tutti",
] as const;
export const quizTypes = [
  "Risposta Multipla",
  "Canzoni",
  "Dove siamo?",
  "Chi è?",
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
export type Entry = { id?: string; at: number; text: string };
export type Game = {
  code: string;
  players: Player[];
  rev: number;
  round: number;
  roundId?: string;
  open: boolean;
  opened: number;
  closed: number;
  mode: string;
  rolls: number;
  // Absent until the first quiz roll, including in games saved before this die.
  quiz?: { type: (typeof quizTypes)[number]; rolls: number };
  slide?: Slide;
  queue: Buzz[];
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
  deck?: Progress;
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
export function toggle(g: Game, at = now()) {
  if (!g.open && g.closed && at < g.closed + graceMs) return;
  if (g.open) {
    g.open = false;
    g.closed = at;
    record(g, "Buzzer chiuso · turno " + g.round);
  } else {
    g.open = true;
    g.queue = [];
    g.round++;
    g.roundId = uid();
    g.opened = at;
    g.closed = 0;
    record(g, "Buzzer aperto · turno " + g.round);
  }
}
export function roll(g: Game) {
  if (g.open) return;
  g.mode = faces[random(faces.length)];
  g.rolls++;
  record(g, "Dado " + g.rolls + " · " + g.mode);
}
export function rollQuiz(g: Game) {
  if (g.open) return;
  g.quiz = {
    type: quizTypes[random(quizTypes.length)],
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
    "Turno " +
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
