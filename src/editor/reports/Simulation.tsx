import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import { prepare, type Question } from "../../quiz/model";
import { renderImage } from "../../quiz/images";
import { PhonePicture, TextSlide } from "../../ui/quiz/Slide";
import { Modal } from "../widgets";

function Picture({
  file,
  hint,
  crop,
}: {
  file: Blob;
  hint: boolean;
  crop: ReturnType<typeof prepare>["crop"];
}) {
  const [src, set] = useState("");
  const [failed, fail] = useState(false);
  useEffect(() => {
    let url = "",
      closed = false;
    renderImage(file, hint ? crop : undefined)
      .then((blob) => {
        if (!closed) {
          url = URL.createObjectURL(blob);
          set(url);
        }
      })
      .catch(() => {
        if (!closed) fail(true);
      });
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, hint, crop]);
  return failed ? (
    <p role="alert">Impossibile preparare la foto.</p>
  ) : (
    <PhonePicture src={src} hint={hint} />
  );
}
export function Simulation({
  question: q,
  file,
  close,
}: {
  question: Question;
  file?: Blob;
  close: () => void;
}) {
  const [active] = useState(() => prepare(q));
  const [reveal, setReveal] = useState(false);
  const [hit, tap] = useState(false);
  const hint = q.tipo === "personaggio" && !reveal;
  return (
    <Modal title="Anteprima giocatore" close={close}>
      {q.tipo === "canzone" && (
        <p>La canzone resta sul dispositivo del conduttore.</p>
      )}
      <div className="playing ed-phone">
        {q.tipo === "multipla" && (
          <TextSlide
            slide={{
              kind: "text",
              question: q.domanda,
              options: active.options!,
              correct: reveal ? active.options!.indexOf(q.corretta) : undefined,
            }}
          />
        )}
        {file && "immagine" in q && (
          <Picture
            key={String(hint)}
            file={file}
            crop={active.crop}
            hint={hint}
          />
        )}
        <section className="card pad">
          <div className="between">
            <b>Giocatore</b>
            <b className="player-score">0 pt</b>
          </div>
          <button
            className={"bigbuzz" + (hit ? " hit" : "")}
            onClick={() => tap(!hit)}
          >
            <Zap fill="currentColor" />
            {hit ? "Ricevuto" : "BUZZ!"}
          </button>
        </section>
      </div>
      {(q.tipo === "multipla" || q.tipo === "personaggio") && (
        <button
          className="btn yellow"
          onClick={() => {
            setReveal(!reveal);
            tap(false);
          }}
        >
          {q.tipo === "multipla"
            ? reveal
              ? "Nascondi risposta"
              : "Rivela risposta"
            : hint
              ? "Immagine intera · 1 pt"
              : "Dettaglio · 2 pt"}
        </button>
      )}
    </Modal>
  );
}
