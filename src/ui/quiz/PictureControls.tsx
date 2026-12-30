import { LaunchButton } from "../round/Launch";
import { useState } from "react";
import { Crop, Eye, Send } from "lucide-react";
import type { Live } from "../../session/live";
import { CropEditor, Preview } from "./Crop";

export function PictureControls({ live, file }: { live: Live; file: Blob }) {
  const [edit, setEdit] = useState(false);
  const director = live.director,
    active = director.active!,
    frame = active.prepared;
  const visible =
    director.visible?.kind === "image" ? director.visible : undefined;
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
          disabled={director.disabled}
          onClick={() => setEdit(true)}
        >
          <Crop /> Modifica ritaglio
        </button>
      )}
      {edit && active.crop && (
        <CropEditor
          file={file}
          initial={active.crop}
          save={(crop) => director.setCrop(crop)}
          close={() => setEdit(false)}
        />
      )}
      {visible && (
        <p className="on-air">
          {director.revealed && visible.phase === "full"
            ? "Immagine intera mostrata"
            : visible.phase === "crop"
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
        <>
          <button
            className="btn mint"
            disabled={director.disabled}
            onClick={() => {
              if (
                !waiting.length ||
                confirm(
                  "Alcuni telefoni sono ancora in attesa. Mostrare adesso?",
                )
              )
                director.showImage();
            }}
          >
            <Eye /> {waiting.length ? "Mostra comunque" : "Mostra a tutti"}
          </button>
          {!director.revealed && <LaunchButton live={live} />}
        </>
      ) : (
        visible?.phase !== "full" && (
          <>
            <button
              className="btn yellow"
              disabled={director.disabled}
              onClick={() => void director.preload(hint ? "crop" : "full")}
            >
              <Send />
              {director.busy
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
