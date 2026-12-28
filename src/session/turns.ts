import { random, record, type Game, type Session, type Player } from "../game";

// Keep the host's rotation independent of score sorting and the buzzer queue.
// Old rooms and late arrivals use admission order until moved by the host.
export function rotation(session: Session) {
  const byId = new Map(session.game.players.map((p) => [p.id, p]));
  const players: Player[] = [];
  for (const id of session.turnOrder ?? []) {
    const p = byId.get(id);
    if (p) {
      players.push(p);
      byId.delete(id);
    }
  }
  return [...players, ...byId.values()];
}
export function adjacent(
  players: Player[],
  current: string | undefined,
  direction: 1 | -1,
) {
  const index = players.findIndex((p) => p.id === current);
  if (index < 0)
    return direction === 1 ? players[0] : players[players.length - 1];
  return players[(index + direction + players.length) % players.length];
}
export function assignTurn(game: Game, id?: string) {
  if (id === game.turn) return;
  const player = game.players.find((p) => p.id === id);
  if (id !== undefined && !player) return;
  if (player) game.turn = player.id;
  else delete game.turn;
  record(game, player ? "Turno di " + player.name : "Turno disattivato");
}
export function movePlayer(players: Player[], from: number, to: number) {
  const order = players.map((p) => p.id);
  if (!players[from] || !players[to]) return order;
  order.splice(to, 0, order.splice(from, 1)[0]);
  return order;
}
export function shuffleOrder(players: Player[]) {
  const order = players.map((p) => p.id);
  for (let i = order.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
