import { BookOpen, Check, ExternalLink, Eye } from "lucide-react";
import { LaunchButton } from "../round/Launch";
import { QuickDraw } from "./QuickDraw";
import { FlagQuestion } from "./Flags";
import type { Live } from "../../session/live";
import { typeName } from "../../quiz/kinds";
import { PictureControls } from "./PictureControls";
import { Options } from "./Slide";

export function QuestionCard({ live, menu }: { live: Live; menu: () => void }) {
  const director = live.director,
    q = director.current;
  if (!q)
    return (
      <>
        {director.error && (
          <p className="alert">
            {director.error}{" "}
            <button
              disabled={director.disabled}
              onClick={() => void director.install()}
            >
              Rimuovi pacchetto
            </button>
          </p>
        )}
        <button
          className="btn white"
          onClick={menu}
          disabled={director.disabled}
        >
          <BookOpen />{" "}
          {director.busy
            ? "Caricamento…"
            : director.pack
              ? "Domande · " + director.remaining.length + " rimaste"
              : "Domande"}
        </button>
        {director.pack && <QuickDraw live={live} />}
      </>
    );
  const active = director.active!;
  const song = q.tipo === "canzone";
  return (
    <section className="card question">
      <div className="dice-label">
        {typeName(q.tipo)}
        {live.game.mode && " · " + live.game.mode}
      </div>
      {q.tipo === "multipla" && (
        <>
          <h3>{q.domanda}</h3>
          <Options
            values={active.options!}
            correct={active.options!.indexOf(q.corretta)}
          />
        </>
      )}
      {song && q.titolo && <h3>{q.titolo}</h3>}
      {q.tipo !== "multipla" && (
        <div className="solution">
          <small>
            {director.revealed ? "Risposta" : "Risposta · solo per te"}
          </small>
          <strong>{q.risposta}</strong>
        </div>
      )}
      {q.opera && (
        <p className="note">
          <b>Opera</b> · {q.opera}
        </p>
      )}
      {q.note && (
        <p className="note">
          <b>Nota privata</b> · {q.note}
        </p>
      )}
      {song && q.url && (
        <a
          href={q.url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn yellow"
        >
          <ExternalLink /> Apri canzone
        </a>
      )}
      {q.tipo === "multipla" && !director.visible && (
        <>
          <button
            className="btn yellow"
            disabled={director.disabled}
            onClick={() => director.showText()}
          >
            <Eye /> Mostra ai giocatori
          </button>
          <LaunchButton live={live} />
        </>
      )}
      {"immagine" in q && (
        <PictureControls
          live={live}
          file={director.pack!.images.get(q.immagine)!}
        />
      )}
      {director.revealed ? (
        <p className="on-air" role="status">
          Risposta rivelata
        </p>
      ) : (
        (song || director.visible) && (
          <>
            <button
              className="btn white"
              disabled={director.disabled}
              onClick={() => director.reveal()}
            >
              <Eye /> Rivela risposta
            </button>
            {(q.opera || (song && q.titolo)) && (
              <p className="note">
                I giocatori vedranno anche{" "}
                {[
                  song && q.titolo && "il titolo del brano",
                  q.opera && "l’opera",
                ]
                  .filter(Boolean)
                  .join(" e ")}
                .
              </p>
            )}
          </>
        )
      )}
      {director.error && <p className="alert">{director.error}</p>}
      <FlagQuestion director={director} key={q.id} />
      <div className="finish">
        <button
          disabled={director.disabled}
          onClick={() => director.finish(true)}
        >
          Rimetti nel mazzo
        </button>
        <button
          disabled={director.disabled}
          onClick={() => {
            const skip = !director.visible && !song;
            director.finish();
            if (skip) menu();
          }}
        >
          <Check size={17} />
          {director.visible
            ? "Termina domanda"
            : song
              ? "Segna usata"
              : "Salta"}
        </button>
      </div>
    </section>
  );
}
