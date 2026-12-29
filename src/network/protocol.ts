import type { Buzz, Game, Touch } from "../game";
import type { Link } from "./peer";
import type { Update } from "../session/replica";
import type { Category } from "../quiz/model";
import { wireTheme, wireThemes } from "../quiz/themes";

export type TurnAction =
  | { action: "category"; category: Category }
  | { action: "mode" | "kind" };
export type TurnRequest = { type: "turn"; rev: number } & TurnAction;

// The game is shared. Session keys, pending touches and relay credentials stay
// on the device that owns them. A hello identifies only the joining player.
export type PlayerMessage =
  | TurnRequest
  | { type: "ready"; key: string }
  | { type: "hello"; id: string; token: string; name: string }
  | { type: "sync" }
  | {
      type: "ping";
      seq: number;
      t1: number;
      touch?: Touch;
      rtt?: number;
      error?: number;
    }
  | { type: "buzz"; b: Buzz };

export type Chunk = {
  type: "chunk";
  key: string;
  index: number;
  count: number;
  bytes: ArrayBuffer;
};
export type HostMessage =
  | Chunk
  | { type: "reject"; error: string }
  | { type: "game"; game: Game }
  | Update
  | { type: "resync" }
  | { type: "pong"; seq: number; t2: number; t3: number; rev: number }
  | { type: "ack"; id: string; error: string };

export function send(
  link: Link | undefined,
  message: PlayerMessage | HostMessage,
) {
  if (!link?.open) return;
  try {
    if (message.type === "game") {
      link.send({ ...message, game: wireThemes(message.game) });
    } else if (message.type === "update" && "state" in message) {
      link.send({ ...message, state: wireThemes(message.state) });
    } else if (message.type === "turn" && message.action === "category") {
      link.send({ ...message, category: wireTheme(message.category) });
    } else link.send(message);
  } catch {
    link.close();
  }
}
