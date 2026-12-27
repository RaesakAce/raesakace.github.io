import { useEffect, useState } from "react";
import {
  ArrowRight,
  FlaskConical,
  Mic,
  RotateCcw,
  NotebookPen,
} from "lucide-react";
import { Buzzer } from "./art";
import { create, type Session } from "../game";
import { activate, enabled, forget, readLink } from "../network/relay";
import { saved } from "../session/storage";
import { Logo } from "./Logo";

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
export function Home({ start }: { start: (s: Session) => void }) {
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
        <a className="editor-link" href="#editor">
          <NotebookPen size={19} /> Editor domande
        </a>
        {activating && <p role="status">Attivazione in corso…</p>}
        {active && !activating && (
          <small role="status">
            Relay abilitato su questo dispositivo
            <button
              className="plain"
              onClick={() => {
                if (
                  confirm(
                    "Rimuovere live’accesso al relay? Per riattivarlo servirà il link o il QR privato.",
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
