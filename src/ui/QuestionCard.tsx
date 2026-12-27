import { useState } from "react";
import { BookOpen, Check, Crop, ExternalLink, Eye, Send } from "lucide-react";
import { quizTypes } from "../game";
import type { Live } from "../live";
import { kinds } from "../quiz/model";
import { CropEditor, Preview } from "./Crop";
import { Options } from "./Slide";

function Picture({ live, file }: { live: Live; file: Blob }) {
  const [edit, setEdit] = useState(false);
  const d = live.director,
    active = d.active!,
    frame = active.prepared;
  const visible = d.visible?.kind === "image" ? d.visible : undefined;
  const hint = active.crop && !visible;
  const readyKey = frame?.key ?? visible?.key;
  const players = live.demo ? [] : live.game.players;
  const waiting = players.filter(
    (p) => !readyKey || !live.room.media.ready(readyKey, p.id),
  );
  return (
    <>
      <Preview
        file={file}
        crop={
          visible?.phase === "full" || frame?.phase === "full"
            ? undefined
            : active.crop
        }
      />
      {hint && (
        <button
          className="plain"
          disabled={d.disabled}
          onClick={() => setEdit(true)}
        >
          <Crop /> Modifica ritaglio
        </button>
      )}
      {edit && active.crop && (
        <CropEditor
          file={file}
          initial={active.crop}
          save={(crop) => d.setCrop(crop)}
          close={() => setEdit(false)}
        />
      )}
      {visible && (
        <p className="on-air">
          {visible.phase === "crop"
            ? "Dettaglio in gioco · 2 punti"
            : active.crop
              ? "Immagine intera in gioco · 1 punto"
              : "Immagine in gioco"}
        </p>
      )}
      {readyKey && players.length > 0 && (
        <div className="readiness" role="status">
          <b>
            {frame
              ? frame.phase === "crop"
                ? "Dettaglio pronto"
                : "Immagine pronta"
              : "Immagine ricevuta"}{" "}
            · {players.length - waiting.length}/{players.length}
          </b>
          {waiting.length > 0 && (
            <>
              <div>In attesa di {waiting.map((p) => p.name).join(", ")}</div>
              <button onClick={() => live.room.media.resend(readyKey)}>
                Riprova invio
              </button>
            </>
          )}
        </div>
      )}
      {frame ? (
        <button
          className="btn mint"
          disabled={d.disabled}
          onClick={() => {
            if (
              !waiting.length ||
              confirm("Alcuni telefoni sono ancora in attesa. Mostrare adesso?")
            )
              d.showImage();
          }}
        >
          <Eye /> {waiting.length ? "Mostra comunque" : "Mostra a tutti"}
        </button>
      ) : (
        visible?.phase !== "full" && (
          <>
            <button
              className="btn yellow"
              disabled={d.disabled}
              onClick={() => void d.preload(hint ? "crop" : "full")}
            >
              <Send />
              {d.busy
                ? "Preparazione…"
                : hint
                  ? "Prepara dettaglio · 2 pt"
                  : active.crop
                    ? "Prepara intera · 1 pt"
                    : "Prepara immagine"}
            </button>
            <p className="note">
              Prepara il file sui telefoni, poi decidi quando mostrarlo.
            </p>
          </>
        )
      )}
    </>
  );
}

export function QuestionCard({ live, menu }: { live: Live; menu: () => void }) {
  const d = live.director,
    q = d.current;
  if (!q)
    return (
      <>
        {d.error && (
          <p className="alert">
            {d.error}{" "}
            <button disabled={d.disabled} onClick={() => void d.install()}>
              Rimuovi pacchetto
            </button>
          </p>
        )}
        <button className="btn white" onClick={menu} disabled={d.disabled}>
          <BookOpen />{" "}
          {d.busy
            ? "Caricamento…"
            : d.pack
              ? "Domande · " + d.remaining.length + " rimaste"
              : "Domande"}
        </button>
      </>
    );
  const active = d.active!;
  const text = d.visible?.kind === "text" ? d.visible : undefined;
  const song = q.tipo === "canzone";
  return (
    <section className="card question">
      <div className="dice-label">
        {q.categoria} · {quizTypes[kinds.indexOf(q.tipo)]}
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
          <small>Risposta · solo per te</small>
          <strong>{q.risposta}</strong>
        </div>
      )}
      {(q.opera || q.note) && (
        <p className="note">{[q.opera, q.note].filter(Boolean).join(" · ")}</p>
      )}
      {song && (
        <>
          {q.url && (
            <a
              href={q.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn yellow"
            >
              <ExternalLink /> Apri canzone
            </a>
          )}
          <p className="note">
            Gestisci tu l’ascolto. Sul telefono resta il buzzer.
          </p>
        </>
      )}
      {q.tipo === "multipla" &&
        (typeof text?.correct === "number" ? (
          <p className="on-air">Risposta rivelata</p>
        ) : (
          <button
            className={"btn " + (text ? "white" : "yellow")}
            disabled={d.disabled}
            onClick={() => d.showText(!!text)}
          >
            <Eye />
            {text ? "Rivela risposta" : "Mostra ai giocatori"}
          </button>
        ))}
      {"immagine" in q && (
        <Picture live={live} file={d.pack!.images.get(q.immagine)!} />
      )}
      {d.error && <p className="alert">{d.error}</p>}
      <div className="finish">
        <button disabled={d.disabled} onClick={() => d.finish(true)}>
          Rimetti nel mazzo
        </button>
        <button
          disabled={d.disabled}
          onClick={() => {
            const skip = !d.visible && !song;
            d.finish();
            if (skip) menu();
          }}
        >
          <Check size={17} />
          {song ? "Segna usata" : d.visible ? "Termina domanda" : "Salta"}
        </button>
      </div>
    </section>
  );
}
