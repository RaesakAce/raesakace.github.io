import { useState, useRef, useEffect } from "react";
import { MoveDiagonal2 } from "lucide-react";
import type { Crop } from "../../quiz/model";

const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(v, max));
type Drag = { x: number; y: number; initial: Crop; resize: boolean };
export function Preview({
  file,
  crop,
  change,
}: {
  file: Blob;
  crop?: Crop;
  change?: (crop: Crop) => void;
}) {
  const [url, setUrl] = useState("");
  const drag = useRef<Drag | undefined>(undefined);
  useEffect(() => {
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return (
    <>
      <div
        className={"preview" + (change ? " editing" : "")}
        onPointerDown={(e) => {
          if (!change || !crop || !e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            initial: crop,
            resize: !!(e.target as Element).closest(".resize"),
          };
        }}
        onLostPointerCapture={() => (drag.current = undefined)}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!change || !d || !e.currentTarget.hasPointerCapture(e.pointerId))
            return;
          const { width, height } = e.currentTarget.getBoundingClientRect();
          const dx = (e.clientX - d.x) / width,
            dy = (e.clientY - d.y) / height;
          const c = d.initial;
          change(
            d.resize
              ? {
                  ...c,
                  larghezza: clamp(c.larghezza + dx, 0.02, 1 - c.x),
                  altezza: clamp(c.altezza + dy, 0.02, 1 - c.y),
                }
              : {
                  ...c,
                  x: clamp(c.x + dx, 0, 1 - c.larghezza),
                  y: clamp(c.y + dy, 0, 1 - c.altezza),
                },
          );
        }}
      >
        {url && <img src={url} draggable={false} alt="Anteprima privata" />}
        {crop && (
          <div
            className="cut"
            style={{
              left: crop.x * 100 + "%",
              top: crop.y * 100 + "%",
              width: crop.larghezza * 100 + "%",
              height: crop.altezza * 100 + "%",
            }}
          >
            {change && (
              <span className="resize">
                <MoveDiagonal2 size={18} />
              </span>
            )}
          </div>
        )}
      </div>
      {crop && change && (
        <>
          <p className="note">
            Trascina per spostare il dettaglio. Usa l’angolo per
            ridimensionarlo.
          </p>
          <div className="sliders">
            {(["larghezza", "altezza", "x", "y"] as const).map((field, i) => (
              <label key={field}>
                {["Larghezza", "Altezza", "Orizzontale", "Verticale"][i]}
                <input
                  type="range"
                  min={i < 2 ? 0.02 : 0}
                  max={
                    i < 2 ? 1 : 1 - (i === 2 ? crop.larghezza : crop.altezza)
                  }
                  step={0.005}
                  value={crop[field]}
                  onChange={(e) => {
                    const next = { ...crop, [field]: e.target.valueAsNumber };
                    next.x = Math.min(next.x, 1 - next.larghezza);
                    next.y = Math.min(next.y, 1 - next.altezza);
                    change(next);
                  }}
                />
              </label>
            ))}
          </div>
        </>
      )}
    </>
  );
}

export function CropEditor({
  file,
  initial,
  save,
  close,
}: {
  file: Blob;
  initial: Crop;
  save: (crop: Crop) => void;
  close: () => void;
}) {
  const [crop, setCrop] = useState(initial);
  return (
    <div className="shade">
      <section className="card modal cropper" role="dialog" aria-modal="true">
        <h2>Ritaglia il dettaglio</h2>
        <Preview file={file} crop={crop} change={setCrop} />
        <button
          className="btn mint"
          onClick={() => {
            save(crop);
            close();
          }}
        >
          Conferma ritaglio
        </button>
        <button className="plain" onClick={close}>
          Annulla
        </button>
      </section>
    </div>
  );
}
