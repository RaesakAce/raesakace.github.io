import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EventEmitter } from "node:events";

// A delivery plan returns one delay per copy. [] drops the message.
export const network = { deliver: () => [1] };
export const peers = new Map();
class Channel extends EventEmitter {
  open = true;
  send(data) {
    const copy = structuredClone(data);
    for (const delay of network.deliver(this, copy))
      setTimeout(() => {
        if (this.open) this.other.emit("data", copy);
      }, delay);
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.other.close();
    this.emit("close");
  }
}
class FakePeer extends EventEmitter {
  links = [];
  constructor(id, options) {
    super();
    this.servers = options.config.iceServers;
    this.id = id;
    peers.set(id, this);
    setTimeout(() => this.emit("open", id), 1);
  }
  connect(target) {
    const c = new Channel(),
      d = new Channel();
    c.other = d;
    d.other = c;
    this.links.push(c);
    setTimeout(() => {
      const peer = peers.get(target);
      if (!peer) return;
      peer.links.push(d);
      peer.emit("connection", d);
      c.emit("open");
    }, 1);
    return c;
  }
  reconnect() {
    this.disconnected = false;
    this.emit("open", this.id);
  }
  destroy() {
    peers.delete(this.id);
    this.links.forEach((c) => c.close());
  }
}
const html = readFileSync("martiGiochi.html", "utf8");
assert.match(html, /<title>martiGiochi!<\/title>/);
assert.doesNotMatch(html, /cdn\.jsdelivr\.net\/npm\/peerjs|<script[^>]+src=/i);
assert.match(html, /=== PeerJS ===/);
const script = html.match(/<script type="module">([\s\S]*)<\/script>/)[1];
export const pause = (ms = 25) =>
  new Promise((resolve) => setTimeout(resolve, ms));
export async function waitFor(condition, label) {
  const deadline = Date.now() + 5000;
  while (!condition() && Date.now() < deadline) await pause();
  assert.ok(condition(), label);
}
export function session(app) {
  return JSON.parse(app.win.localStorage.getItem("scatto-quiz-v1-/quiz/last"));
}
const windows = [];
export async function browser(query = "", storage = {}, request) {
  const win = new JSDOM('<div id="root"></div>', {
    runScripts: "outside-only",
    pretendToBeVisual: true,
    url: "https://test.invalid/quiz/" + query,
  }).window;
  windows.push(win);
  for (const [k, v] of Object.entries(storage)) win.localStorage.setItem(k, v);
  win.Peer = FakePeer;
  win.fetch = request;
  win.TextEncoder = TextEncoder;
  win.eval(script);
  const doc = win.document;
  await waitFor(
    () => doc.querySelector(".home"),
    "La schermata iniziale deve essere pronta",
  );
  const app = {
    win,
    doc,
    text: () => doc.body.textContent,
    // Both relay setup and the peer's open event can outlast the first render.
    async createRoom() {
      await app.click("Crea stanza");
      await waitFor(
        () => app.text().includes("Stanza attiva"),
        "Il presentatore deve poter ricevere connessioni prima degli inviti",
      );
      return doc.querySelector(".strip b").textContent;
    },
    click: async (label) => {
      const button = Array.from(doc.querySelectorAll("button"))
        .reverse()
        .find(
          (b) =>
            b.textContent.trim() === label ||
            b.getAttribute("aria-label") === label,
        );
      assert.ok(button && !button.disabled, label + " · " + app.text());
      button.click();
      await pause();
    },
    write: (value) => {
      const input = doc.querySelector('input[maxlength="18"]');
      assert.ok(input, doc.body.innerHTML.slice(-2400));
      Object.getOwnPropertyDescriptor(
        win.HTMLInputElement.prototype,
        "value",
      ).set.call(input, value);
      input.dispatchEvent(new win.Event("input", { bubbles: true }));
    },
  };
  return app;
}

export function closeBrowsers() {
  for (const w of windows) w.close();
  windows.length = 0;
  peers.clear();
  network.deliver = () => [1];
}
