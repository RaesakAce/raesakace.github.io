import { useState, useEffect } from "react";
import { Check, ZoomIn, ZoomOut } from "lucide-react";
import { now } from "../../game";
import type { Live } from "../../session/live";
import type { Slide } from "../../quiz/model";

type SolutionProps = { answer?: string; opera?: string; songTitle?: string };

function Solution({ answer, opera, songTitle }: SolutionProps) {
  if (!answer && !opera) return null;
  return (
    <div role="status" className="solution">
      {answer && (
        <>
          <small>Risposta corretta</small>
          <strong>{answer}</strong>
        </>
      )}
      {songTitle && (
        <span>
          <b>Brano</b> · {songTitle}
        </span>
      )}
      {opera && (
        <span>
          <b>Opera</b> · {opera}
        </span>
      )}
    </div>
  );
}

export function Options({
  values,
  correct,
}: {
  values: string[];
  correct?: number;
}) {
  return (
    <div className="choices">
      {values.map((v, i) => (
        <div key={i} className={correct === i ? "right" : ""}>
          <b>{"ABCD"[i]}</b>
          <span>{v}</span>
          {correct === i && <Check size={18} aria-label="Corretta" />}
        </div>
      ))}
    </div>
  );
}

function ImageSlide({
  slide,
  live,
}: {
  slide: Extract<Slide, { kind: "image" }>;
  live: Live;
}) {
  const [shown, setShown] = useState<typeof slide>();

  const offset = live.buzzer.best?.offset ?? 0;
  useEffect(() => {
    if (shown?.key === slide.key) return;
    // A preloaded hint must not switch to the full picture until host time.
    const delay = slide.showAt - now() - offset;
    if (delay <= 0 || (live.game.open && slide.showAt <= live.game.opened)) {
      setShown(slide);
      return;
    }
    const timer = window.setTimeout(
      () => setShown(slide),
      Math.min(2000, delay),
    );
    return () => clearTimeout(timer);
  }, [
    slide.key,
    slide.showAt,
    offset,
    shown?.key,
    live.game.open,
    live.game.opened,
  ]);
  // A combined start is already due. Paint the preloaded clue in the same
  // render as the active pad, including when switching from crop to full.
  const current =
    live.game.open && slide.showAt <= live.game.opened ? slide : shown;
  const src = current && live.images.get(current.key);
  return (
    <PhonePicture
      key={current?.key}
      src={src}
      hint={current?.phase === "crop"}
      waiting={!!current}
      answer={slide.answer}
      opera={slide.opera}
    />
  );
}

export function PhonePicture({
  src,
  hint,
  waiting = true,
  answer,
  opera,
}: SolutionProps & {
  src?: string;
  hint: boolean;
  waiting?: boolean;
}) {
  const [zoom, setZoom] = useState(false);
  return (
    <section className={"card phone-picture" + (zoom ? " enlarged" : "")}>
      <Solution answer={answer} opera={opera} />
      {src ? (
        <>
          <div className="between">
            <b>{hint ? "Dettaglio · 2 pt" : "Immagine"}</b>
            <button onClick={() => setZoom(!zoom)}>
              {zoom ? <ZoomOut /> : <ZoomIn />}
              {zoom ? "Riduci" : "Ingrandisci"}
            </button>
          </div>
          <div className="photo-scroll" key={src}>
            <img src={src} alt="Indizio" onClick={() => setZoom(!zoom)} />
          </div>
        </>
      ) : (
        <p role="status">{waiting ? "Ricezione immagine…" : "Ci siamo…"}</p>
      )}
    </section>
  );
}

export function GuestSlide({ slide, live }: { slide: Slide; live: Live }) {
  if (slide.kind === "image") return <ImageSlide live={live} slide={slide} />;
  return <TextSlide slide={slide} />;
}

export function TextSlide({
  slide,
}: {
  slide: Extract<Slide, { kind: "text" }>;
}) {
  return (
    <section className="card question">
      {slide.options.length ? (
        <>
          <h3>{slide.question}</h3>
          <Options values={slide.options} correct={slide.correct} />
          <Solution opera={slide.opera} />
        </>
      ) : (
        <Solution
          answer={slide.question}
          songTitle={slide.songTitle}
          opera={slide.opera}
        />
      )}
    </section>
  );
}
