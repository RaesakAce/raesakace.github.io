import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import { prepare, type Question } from "../../quiz/model";
import { renderImage } from "../../quiz/images";
import { revealSlide } from "../../quiz/slides";
import { PhonePicture, TextSlide } from "../../ui/quiz/Slide";
import { Modal } from "../widgets";

function Picture({
  file,
  hint,
  crop,
  answer,
  opera,
}: {
  file: Blob;
  hint: boolean;
  crop: ReturnType<typeof prepare>["crop"];
  answer?: string;
  opera?: string;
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
    <PhonePicture src={src} hint={hint} answer={answer} opera={opera} />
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
  const [detail, setDetail] = useState(q.tipo === "personaggio");
  const hint = detail && !reveal;
  const prompt =
    q.tipo === "multipla"
      ? { kind: "text" as const, question: q.domanda, options: active.options! }
      : undefined;
  const text = reveal ? revealSlide(q, prompt) : prompt;
  return (
    <Modal title="Anteprima giocatore" close={close}>
      {q.tipo === "canzone" && (
        <p>Il conduttore gestisce l’ascolto. Il link resta privato.</p>
      )}
      <div className="playing ed-phone">
        {text?.kind === "text" && <TextSlide slide={text} />}
        {file && "immagine" in q && (
          <Picture
            key={String(hint)}
            file={file}
            crop={active.crop}
            hint={hint}
            answer={reveal ? q.risposta : undefined}
            opera={reveal ? q.opera : undefined}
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
      {q.tipo === "personaggio" && !reveal && (
        <button
          className="btn white"
          onClick={() => {
            setDetail(!detail);
            tap(false);
          }}
        >
          {hint ? "Immagine intera · 1 pt" : "Dettaglio · 2 pt"}
        </button>
      )}
      <button
        className="btn yellow"
        onClick={() => {
          setReveal(!reveal);
          tap(false);
        }}
      >
        {reveal ? "Nascondi risposta" : "Rivela risposta"}
      </button>
    </Modal>
  );
}
