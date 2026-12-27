import type { Live } from "../session/live";
import { useState } from "react";
import { History, LogOut, QrCode, Signal, X } from "lucide-react";
import { clock } from "../game";
import { Queue, Scores } from "./Boards";
import { QuestionMenu } from "./quiz/QuestionMenu";
import { QuestionCard } from "./quiz/QuestionCard";
import { GuestSlide } from "./quiz/Slide";
import { Dice } from "./Dice";
import { HostSwitch, PlayerPad } from "./Controls";
import { Invite } from "./Invite";
import { Logo } from "./Logo";
import { Network, playerStatus } from "./Network";

export function Room({ live, exit }: { live: Live; exit: () => void }) {
  const game = live.game,
    guest = live.guest;
  const [modal, show] = useState<
      "" | "exit" | "history" | "network" | "invite" | "questions"
    >(""),
    [tab, setTab] = useState("queue");
  const waiting = game.players
    .filter((p) => live.session.receipts?.[p.id])
    .map((p) => p.name);
  const offline = guest
    ? []
    : game.players.filter((p) => playerStatus(live, p.id).unstable);
  return (
    <main className="room">
      <header>
        <Logo />
        <div className="tools">
          {!guest && !live.demo && (
            <button
              className="square"
              aria-label="Invita"
              disabled={!live.peer}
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
          disabled={guest || live.demo || !live.peer}
          onClick={() => show("invite")}
        >
          Stanza <b>{game.code}</b>
          {!guest && !live.demo && <QrCode size={18} />}
        </button>
        <span>
          <i className={!live.online ? "bad" : ""} />
          {live.state}
        </span>
      </div>
      {live.storageError && (
        <p className="alert">
          Salvataggio non riuscito. Tieni aperta questa pagina.
        </p>
      )}
      {live.relay.failed && !guest && (
        <p className="alert">
          Relay non disponibile. La stanza usa solo il collegamento diretto.
        </p>
      )}
      {live.warning && <p className="alert">{live.warning}</p>}
      {offline.length > 0 && (
        <p className="alert">
          Connessione da verificare · {offline.map((p) => p.name).join(", ")}
        </p>
      )}
      <div className="dashboard">
        <div
          className={
            "controls" +
            (guest && game.slide
              ? " playing"
              : live.director.current
                ? " presenting"
                : "")
          }
        >
          {guest && game.slide ? (
            <GuestSlide live={live} slide={game.slide} />
          ) : (
            !live.director.current && <Dice live={live} />
          )}
          {guest ? (
            <PlayerPad live={live} />
          ) : (
            <HostSwitch
              live={live}
              waiting={waiting.length > 0}
              onToggle={() => setTab("queue")}
            />
          )}
          {!guest && (
            <QuestionCard live={live} menu={() => show("questions")} />
          )}
          {!guest && !live.demo && game.players.length === 0 && (
            <button
              className="btn white"
              disabled={!live.peer}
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
              Coda ({game.queue.length})
            </button>
            <button
              className={tab === "scores" ? "active" : ""}
              onClick={() => setTab("scores")}
            >
              Punti ({game.players.length})
            </button>
          </nav>
          <div className={tab === "queue" ? "" : "hide"}>
            <Queue game={game} waiting={waiting} />
          </div>
          <div className={tab === "scores" ? "" : "hide"}>
            <Scores live={live} />
          </div>
        </div>
      </div>
      {modal && (
        <div className="shade" onClick={() => show("")}>
          <section
            className={
              "card modal" + (modal === "questions" ? " question-modal" : "")
            }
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
            {modal === "questions" && (
              <QuestionMenu live={live} close={() => show("")} />
            )}
            {modal === "invite" && (
              <Invite code={game.code} invite={live.relay.invite} />
            )}
            {modal === "history" && (
              <>
                <h2>Cronologia</h2>
                {!game.history.length && <p>Nessun evento.</p>}
                {game.history.map((e, i) => (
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
                  {live.demo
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
            {modal === "network" && <Network live={live} />}
          </section>
        </div>
      )}
    </main>
  );
}
