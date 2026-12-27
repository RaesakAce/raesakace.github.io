import React, { useEffect, useReducer, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Plus,
  Minus,
  Zap,
  Users,
  Mic,
  History,
  Radio,
  LogOut,
  QrCode,
  Copy,
  Check,
  X,
  RotateCcw,
  Trophy,
  Dices,
  Signal,
  Clock3,
  FlaskConical,
} from "lucide-react";
import QR from "qrcode";
import { Buzzer, Die } from "./art";
import {
  create,
  clock,
  now,
  receive,
  possibleTies,
  graceMs,
  roll,
  score,
  toggle,
  uid,
  type Game,
  type Session,
} from "./game";
import { activate, enabled, forget, readLink } from "./relay";
import { selectedRoute, type Route } from "./route";
import type { Link } from "./peer";
import { Live } from "./live";
import { saved } from "./storage";
import "./style.css";

const codeFromLink = () =>
  new URLSearchParams(location.search)
    .get("stanza")
    ?.toUpperCase()
    .slice(0, 5) || "";
const activation = readLink(codeFromLink());
const activationResult = activation
  ? activate(activation).then(
      (stored) => (stored ? "" : "Accesso attivo solo in questa scheda."),
      () =>
        "Attivazione non riuscita. Riapri il link privato con una connessione attiva.",
    )
  : undefined;
const Logo = () => (
  <div className="logo">
    martiGiochi<span>!</span>
  </div>
);
function Home({ start }: { start: (s: Session) => void }) {
  const [code, setCode] = useState(codeFromLink),
    [name, setName] = useState(""),
    [resume, setResume] = useState<Session>(),
    [warn, setWarn] = useState(""),
    [active, setActive] = useState(enabled),
    [activating, setActivating] = useState(!!activationResult);
  useEffect(() => {
    activationResult?.then((message) => {
      setActive(enabled());
      setActivating(false);
      if (message) setWarn(message);
    });
  }, []);
  useEffect(() => {
    saved(codeFromLink() || undefined)
      .then(setResume)
      .catch(() => setWarn("Salvataggio locale non disponibile."));
  }, []);
  async function join() {
    const previous = await saved(code).catch(() => undefined);
    start(
      previous && previous.name.toLowerCase() === name.trim().toLowerCase()
        ? previous
        : create("guest", code, name.trim()),
    );
  }
  return (
    <main className="home">
      <section className="cover">
        <Buzzer />
        <Logo />
      </section>
      <section className="entry">
        {resume && (
          <button
            className="btn mint resume"
            disabled={activating}
            onClick={() => start(resume)}
          >
            <RotateCcw /> Riprendi {resume.game.code} ·{" "}
            {resume.role === "host" ? "Admin" : resume.name}
          </button>
        )}
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            join();
          }}
        >
          <h1>Entra in partita</h1>
          <label>
            Codice stanza
            <input
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="ABCDE"
              required
              maxLength={5}
              value={code}
              onChange={(e) =>
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
              }
            />
          </label>
          <label>
            Il tuo nome
            <input
              placeholder="Es. Alice"
              maxLength={18}
              required
              autoComplete="nickname"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button
            className="btn yellow"
            disabled={!name.trim() || code.length !== 5}
          >
            Entra <ArrowRight />
          </button>
          <div className="or">oppure</div>
          <button
            type="button"
            className="btn ink"
            disabled={activating}
            onClick={() => start(create("host"))}
          >
            <Mic /> Crea stanza
          </button>
        </form>
        <button className="plain" onClick={() => start(create("demo", "DEMO"))}>
          <FlaskConical /> Prova in solitaria
        </button>
        {activating && <p role="status">Attivazione in corso…</p>}
        {active && !activating && (
          <small role="status">
            Relay abilitato su questo dispositivo
            <button
              className="plain"
              onClick={() => {
                if (
                  confirm(
                    "Rimuovere l’accesso al relay? Per riattivarlo servirà il link o il QR privato.",
                  )
                ) {
                  forget();
                  setActive(false);
                }
              }}
            >
              Rimuovi
            </button>
          </small>
        )}
        {warn && <p>{warn}</p>}
      </section>
    </main>
  );
}
function Queue({ g, waiting }: { g: Game; waiting: string[] }) {
  return (
    <section className="card list">
      <h2>
        <Clock3 /> Prenotazioni <small>{g.queue.length}</small>
      </h2>
      {waiting.length > 0 && (
        <p role="status" className="note">
          Tocchi in sincronizzazione · {waiting.join(", ")}
        </p>
      )}
      {!g.queue.length && !waiting.length && (
        <div className="empty">
          <Radio />
          {g.open
            ? "In attesa del primo tocco…"
            : "Qui vedrai chi si prenota per primo."}
        </div>
      )}
      {g.queue.map((b, i) => {
        const ties = possibleTies(g.queue, i);
        return (
          <div className="row" key={b.id}>
            <span className={"rank " + (!i ? "yellow" : "")}>{i + 1}</span>
            <div className="grow">
              <strong>{g.players.find((p) => p.id === b.player)?.name}</strong>
              <div className="times">
                {clock(b.time)} · ±{b.error} ms
                <br />
                Locale {clock(b.local)}
              </div>
              {!g.open && b.time > g.closed && (
                <small className="tie">
                  Al limite della chiusura · da verificare{" "}
                </small>
              )}
              {ties.length > 0 && (
                <small className="tie">
                  Possibile pari con{" "}
                  {ties
                    .map(
                      (other) =>
                        g.players.find((p) => p.id === other.player)?.name,
                    )
                    .join(", ")}
                </small>
              )}
            </div>
            <b className="gap">
              {i ? "+" + Math.round(b.time - g.queue[0].time) + " ms" : "Primo"}
            </b>
          </div>
        );
      })}
      {!!g.queue.length && (
        <p className="note">
          Orari riferiti al presentatore. La seconda riga mostra il tocco sul
          telefono prima della correzione.
        </p>
      )}
    </section>
  );
}
function ConnectionRoute({ link }: { link?: Link }) {
  const [sample, setSample] = useState<{ link: Link; route: Route }>();
  useEffect(() => {
    if (!link) return;
    let stopped = false,
      timer = 0;
    async function refresh(current: Link) {
      const route = await selectedRoute(current.peerConnection);
      if (stopped) return;
      setSample({ link: current, route });
      timer = window.setTimeout(() => refresh(current), 2000);
    }
    refresh(link);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [link]);
  if (!link?.open) return null;
  const label = sample?.link === link ? sample.route : "Verifica…";
  return (
    <span className="route" data-route={label}>
      {label}
    </span>
  );
}
function status(l: Live, id: string) {
  if (l.demo) return "Simulato";
  const s = l.stats.get(id);
  if (!s) return "Offline";
  if (now() - s.last > 4000) return "Instabile";
  if (s.rtt === undefined) return "Sincronizzo…";
  return Math.round(s.rtt) + " ms";
}
function Scores({ l }: { l: Live }) {
  const g = l.g;
  const players = [...g.players].sort((a, b) => b.score - a.score);
  return (
    <section className="card list">
      <h2>
        <Trophy /> Punteggi <small>{players.length}/12</small>
      </h2>
      {!players.length && (
        <div className="empty">
          <Users />
          Invita i giocatori con il codice stanza.
        </div>
      )}
      {players.map((p) => {
        const net = status(l, p.id);
        return (
          <div className="row" key={p.id}>
            <div className="grow">
              <strong>
                {p.name}
                {p.id === l.s.id ? " (tu)" : ""}
              </strong>
              {!l.guest && (
                <div className="detail">
                  <i
                    className={
                      net === "Offline" || net === "Instabile" ? "bad" : ""
                    }
                  />
                  {net}
                </div>
              )}
            </div>
            {!l.guest && (
              <button
                aria-label={"Togli un punto a " + p.name}
                className="square"
                onClick={() => {
                  score(g, p.id, -1);
                  l.publish();
                }}
              >
                <Minus />
              </button>
            )}
            <b className="points">{p.score}</b>
            {!l.guest && (
              <button
                aria-label={"Aggiungi un punto a " + p.name}
                className="square mint"
                onClick={() => {
                  score(g, p.id, 1);
                  l.publish();
                }}
              >
                <Plus />
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
function Invite({ code, invite }: { code: string; invite?: string }) {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("stanza", code);
  if (invite) url.hash = "invito=" + invite;
  const [qr, setQR] = useState(""),
    [copied, setCopied] = useState(false);
  useEffect(() => {
    QR.toString(url.href, { type: "svg", margin: 4 }).then((svg) =>
      setQR("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)),
    );
  }, [code, invite]);
  return (
    <div className="invite">
      <h2>Invita nella stanza</h2>
      <b>{code}</b>
      {qr && <img src={qr} alt="QR code per entrare nella stanza" />}
      <p>
        {invite
          ? "Usa il QR o il link per connetterti anche da rete mobile."
          : "Inquadra il codice o apri il link"}
      </p>
      <input readOnly value={url.href} onFocus={(e) => e.target.select()} />
      <button
        className="btn yellow"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url.href);
            setCopied(true);
          } catch {
            document.querySelector("input")?.select();
          }
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? "Copiato" : "Copia link"}
      </button>
    </div>
  );
}
function Panel({ l, exit }: { l: Live; exit: () => void }) {
  const g = l.g,
    guest = l.guest;
  const [modal, show] = useState(""),
    [tab, setTab] = useState("queue");
  const mine = g.queue.find((b) => b.player === l.s.id);
  const me = g.players.find((p) => p.id === l.s.id);
  const can = l.canBuzz;
  const touch = l.pending ?? mine;
  const waiting = g.players
    .filter((p) => l.s.receipts?.[p.id])
    .map((p) => p.name);
  const offline =
    !guest &&
    !l.demo &&
    g.players.filter(
      (p) => !l.stats.has(p.id) || now() - l.stats.get(p.id)!.last > 4000,
    );
  const settling = !guest && !g.open && now() < g.closed + graceMs;
  useEffect(() => {
    if (!settling) return;
    const timer = window.setTimeout(
      l.draw,
      Math.ceil(g.closed + graceMs - now()) + 1,
    );
    return () => clearTimeout(timer);
  }, [l, settling, g.closed]);
  function demoTap(id: string) {
    const t = now();
    receive(g, {
      id: uid(),
      round: g.round,
      roundId: g.roundId,
      local: t,
      time: t,
      player: id,
      error: 5,
    });
    l.publish();
  }
  return (
    <main className="room">
      <header>
        <Logo />
        <div className="tools">
          {!guest && !l.demo && (
            <button
              className="square"
              aria-label="Invita"
              disabled={!l.peer}
              onClick={() => show("invite")}
            >
              <QrCode />
            </button>
          )}
          <button
            className="square"
            aria-label="Stato rete"
            onClick={() => show("network")}
          >
            <Signal />
          </button>
          <button
            className="square"
            aria-label="Cronologia"
            onClick={() => show("history")}
          >
            <History />
          </button>
          <button
            className="square"
            aria-label="Esci"
            onClick={() => show("exit")}
          >
            <LogOut />
          </button>
        </div>
      </header>
      <div className="strip">
        <button
          disabled={guest || l.demo || !l.peer}
          onClick={() => show("invite")}
        >
          Stanza <b>{g.code}</b>
          {!guest && !l.demo && <QrCode size={18} />}
        </button>
        <span>
          <i className={!l.online ? "bad" : ""} />
          {l.state}
        </span>
      </div>
      {l.storageError && (
        <p className="alert">
          Salvataggio non riuscito. Tieni aperta questa pagina.
        </p>
      )}
      {l.relay.failed && !guest && (
        <p className="alert">
          Relay non disponibile. La stanza usa solo il collegamento diretto.
        </p>
      )}
      {l.warning && <p className="alert">{l.warning}</p>}
      {offline && offline.length > 0 && (
        <p className="alert">
          Connessione da verificare · {offline.map((p) => p.name).join(", ")}
        </p>
      )}
      <div className="dashboard">
        <div className="controls">
          <div className="card dice yellow">
            <div key={g.rolls} className={g.rolls ? "toss" : ""}>
              <Die />
            </div>
            <div className="grow">
              <label>Modalità {g.rolls ? "· tiro " + g.rolls : ""}</label>
              <h2>{g.mode || "Da estrarre"}</h2>
            </div>
            {!guest && (
              <button
                className="btn ink"
                disabled={g.open}
                onClick={() => {
                  roll(g);
                  l.publish();
                }}
              >
                <Dices />
                Lancia
              </button>
            )}
          </div>
          {guest ? (
            <section className="card pad">
              <div className="between">
                <b className="player-name">{me?.name || l.s.name}</b>
                <b className="player-score">{me?.score ?? 0} pt</b>
              </div>
              <button
                className={"bigbuzz " + (mine ? "hit" : "")}
                aria-label="Prenotati"
                disabled={!can}
                onPointerDown={(e) => {
                  if (e.isPrimary && e.button === 0) l.buzz(e.timeStamp);
                }}
                onClick={(e) => {
                  if (e.detail === 0) l.buzz(e.timeStamp);
                }}
              >
                {mine ? (
                  <Check size={56} />
                ) : (
                  <Zap size={56} fill="currentColor" />
                )}
                {mine
                  ? "Ricevuto"
                  : l.pending
                    ? "Invio…"
                    : can
                      ? "BUZZ!"
                      : "Attendi"}
              </button>
              <p role="status">
                {l.message ||
                  (touch
                    ? "Tocco locale · " + clock(touch.local)
                    : g.open
                      ? "Turno " + g.round + " · Buzzer aperto"
                      : "Il buzzer è chiuso")}
              </p>
            </section>
          ) : (
            <section className="card switch">
              <div className="between">
                <h2>
                  <Radio /> Buzzer
                </h2>
                <b>{g.round ? "Turno " + g.round : "In attesa"}</b>
              </div>
              <button
                className={"btn " + (g.open ? "red" : "mint")}
                disabled={settling || (!l.online && !l.links.size)}
                onClick={() => {
                  toggle(g);
                  setTab("queue");
                  l.publish();
                }}
              >
                {g.open ? <X /> : <Zap fill="currentColor" />}
                {g.open
                  ? "Chiudi buzzer"
                  : settling
                    ? "Attendo gli ultimi tocchi…"
                    : "Apri buzzer"}
              </button>
              <p className="note">
                {g.open
                  ? "Chiudi per fermare le prenotazioni e lanciare il dado."
                  : waiting.length
                    ? "Attendi la sincronizzazione dei tocchi prima di riaprire."
                    : g.round
                      ? "Riaprendo parti con una nuova coda. I punti restano."
                      : "Leggi la domanda e apri quando vuoi dare il via."}
              </p>
              {l.demo && g.open && (
                <div className="demo">
                  <label>Simula un tocco</label>
                  {g.players.map((p) => (
                    <button
                      key={p.id}
                      disabled={g.queue.some((b) => b.player === p.id)}
                      onClick={() => demoTap(p.id)}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
          {!guest && !l.demo && g.players.length === 0 && (
            <button
              className="btn white"
              disabled={!l.peer}
              onClick={() => show("invite")}
            >
              <QrCode />
              Invita giocatori
            </button>
          )}
        </div>
        <div className="boards">
          <nav>
            <button
              className={tab === "queue" ? "active" : ""}
              onClick={() => setTab("queue")}
            >
              Coda ({g.queue.length})
            </button>
            <button
              className={tab === "scores" ? "active" : ""}
              onClick={() => setTab("scores")}
            >
              Punti ({g.players.length})
            </button>
          </nav>
          <div className={tab === "queue" ? "" : "hide"}>
            <Queue g={g} waiting={waiting} />
          </div>
          <div className={tab === "scores" ? "" : "hide"}>
            <Scores l={l} />
          </div>
        </div>
      </div>
      {modal && (
        <div className="shade" onClick={() => show("")}>
          <section
            className="card modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="square close"
              aria-label="Chiudi pannello"
              onClick={() => show("")}
            >
              <X />
            </button>
            {modal === "invite" && (
              <Invite code={g.code} invite={l.relay.invite} />
            )}
            {modal === "history" && (
              <>
                <h2>Cronologia</h2>
                {!g.history.length && <p>Nessun evento.</p>}
                {g.history.map((e, i) => (
                  <div className="event" key={i}>
                    <small>{clock(e.at)}</small>
                    {e.text}
                  </div>
                ))}
              </>
            )}
            {modal === "exit" && (
              <>
                <h2>Esci dalla stanza?</h2>
                <p>
                  {l.demo
                    ? "I dati della prova andranno persi."
                    : guest
                      ? "Puoi rientrare da questo browser."
                      : "La partita si fermerà per tutti. Puoi riprenderla da questo browser."}
                </p>
                <button className="btn red" onClick={exit}>
                  Esci
                </button>
              </>
            )}
            {modal === "network" && (
              <>
                <h2>Connessioni</h2>
                <p>
                  {l.state} · {guest ? "Giocatore" : "Presentatore"}
                </p>
                {!l.demo && (
                  <p className="note">
                    {l.relay.servers.length
                      ? "TURN disponibile su questo dispositivo."
                      : l.relay.failed
                        ? "Relay non disponibile su questo dispositivo."
                        : guest
                          ? "Questo dispositivo può usare il relay del presentatore. Per abilitare TURN anche qui, entra dal QR o dal link della stanza."
                          : "TURN non attivo su questo dispositivo."}
                  </p>
                )}
                {guest && l.online && (
                  <div className="event network-line">
                    <span>Con il presentatore</span>
                    <ConnectionRoute link={l.host} />
                  </div>
                )}
                {guest && l.best && (
                  <p>
                    Ping {Math.round(l.best.rtt)} ms · Correzione{" "}
                    {Math.round(l.best.offset)} ms
                  </p>
                )}
                {!guest &&
                  g.players.map((p) => (
                    <div key={p.id} className="event">
                      <div className="network-line">
                        <span>
                          {p.name} · {status(l, p.id)}
                        </span>
                        <ConnectionRoute link={l.links.get(p.id)} />
                      </div>
                      {l.stats.has(p.id) && (
                        <small>
                          Ultimo segnale{" "}
                          {Math.round((now() - l.stats.get(p.id)!.last) / 1000)}{" "}
                          s fa · incertezza ±{l.stats.get(p.id)?.error ?? "…"}{" "}
                          ms
                        </small>
                      )}
                    </div>
                  ))}
                <p>
                  {l.demo
                    ? "Partita simulata su questo dispositivo."
                    : "Con una connessione diretta i dispositivi comunicano tra loro. Con TURN i dati passano dal relay di Cloudflare."}
                </p>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
function App() {
  const [, draw] = useReducer((x) => x + 1, 0);
  const [live, set] = useState<Live>();
  useEffect(() => {
    if (!live) return;
    let lock: WakeLockSentinel | undefined,
      done = false;
    async function wake() {
      if (document.hidden || !navigator.wakeLock) return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (done) lock.release();
      } catch {}
    }
    live.start();
    draw();
    wake();
    document.addEventListener("visibilitychange", wake);
    return () => {
      done = true;
      live.stop();
      lock?.release();
      document.removeEventListener("visibilitychange", wake);
    };
  }, [live]);
  if (!live)
    return (
      <Home
        start={(s) => {
          history.replaceState(null, "", location.pathname);
          set(new Live(s, draw));
        }}
      />
    );
  return (
    <Panel
      l={live}
      exit={() => {
        if (!live.guest && live.g.open) toggle(live.g);
        if (!live.guest) live.persist(true);
        live.stop();
        set(undefined);
      }}
    />
  );
}
createRoot(document.getElementById("root")!).render(<App />);
