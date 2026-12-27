import { useState, useEffect, type ReactNode } from "react";
import { Crop, ImagePlus, Trash2 } from "lucide-react";
import { uid } from "../game";
import { renderImage } from "../quiz/images";
import { defaultCrop, type Category, type Kind } from "../quiz/model";
import { CropEditor, Preview } from "../ui/Crop";
import { blank, type Draft, type Photo } from "./project";
import { Modal, Selectors } from "./widgets";

async function convert(file: File): Promise<Photo> {
  if (file.size > 16 * 1024 ** 2) throw Error("Supera 16 MiB");
  const bytes = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (![255, 137, 82].includes(bytes[0])) throw Error("Usa JPEG, PNG o WebP");
  try {
    return {
      name: file.name,
      key: uid(),
      blob: await renderImage(file, undefined, true),
    };
  } catch {
    throw Error("Immagine illeggibile o superiore a 40 megapixel");
  }
}

function Drop({
  multiple = false,
  accept,
  children,
}: {
  multiple?: boolean;
  accept: (files: File[]) => void;
  children?: ReactNode;
}) {
  const [over, setOver] = useState(false);
  const [warning, warn] = useState("");
  function receive(files: File[]) {
    if (!files.length) return;
    if (!multiple && files.length > 1) {
      warn(
        "Scegli una sola foto oppure usa Importa immagini per creare più bozze.",
      );
      return;
    }
    warn("");
    accept(files);
  }
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      // The topmost dialog owns pasted images while it is open.
      if (
        !multiple &&
        (document.querySelector("dialog[open],.cropper") ||
          !document.querySelector(".ed-form")?.getClientRects().length)
      )
        return;
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith("image/"),
      );
      if (files.length) {
        e.preventDefault();
        receive(files);
      }
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  });
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        receive(Array.from(e.dataTransfer.files));
      }}
      className={"ed-drop" + (over ? " hover" : "")}
    >
      {children}
      <label className="file-picker">
        <ImagePlus size={20} />
        {multiple
          ? "Scegli immagini"
          : children
            ? "Cambia immagine"
            : "Scegli immagine"}
        <input
          aria-label={multiple ? "Scegli immagini" : "Scegli immagine"}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple={multiple}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            receive(files);
          }}
        />
      </label>
      <small>Trascina o incolla qui · JPG, PNG, WebP</small>
      {warning && <p role="alert">{warning}</p>}
    </div>
  );
}

export function PictureField({
  draft: d,
  patch,
}: {
  draft: Draft;
  patch: (p: Partial<Draft>) => void;
}) {
  const [editing, edit] = useState(false);
  const [error, warn] = useState("");
  const [loading, load] = useState(false);
  const hint = d.tipo === "personaggio";
  async function select(file: File) {
    load(true);
    warn("");
    try {
      patch({ photo: await convert(file), crop: defaultCrop });
    } catch (e) {
      warn((e as Error).message);
    } finally {
      load(false);
    }
  }
  return (
    <div>
      <Drop accept={(files) => void select(files[0])}>
        {d.photo && (
          <Preview file={d.photo.blob} crop={hint ? d.crop : undefined} />
        )}
      </Drop>
      {loading && (
        <Modal locked title="Preparazione immagine" close={() => {}}>
          Ottimizzazione in corso…
        </Modal>
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {d.photo && (
        <div className="ed-actions picture-actions">
          {hint && (
            <button className="btn white" onClick={() => edit(true)}>
              <Crop /> Modifica ritaglio
            </button>
          )}
          <button
            className="square"
            aria-label="Rimuovi immagine"
            onClick={() => patch({ photo: undefined, crop: defaultCrop })}
          >
            <Trash2 />
          </button>
        </div>
      )}
      {hint && (
        <p className="note">
          Il riquadro è l’indizio da 2 punti. L’immagine intera vale 1 punto.
        </p>
      )}
      {editing && d.photo && (
        <CropEditor
          file={d.photo.blob}
          initial={d.crop}
          save={(crop) => patch({ crop })}
          close={() => edit(false)}
        />
      )}
    </div>
  );
}

export function Bulk({
  category,
  kind,
  add,
  close,
}: {
  category: Category;
  kind: Kind;
  add: (rows: Draft[]) => void;
  close: () => void;
}) {
  const [cat, setCat] = useState(category);
  const [type, setType] = useState<Kind>(
    kind === "luogo" ? kind : "personaggio",
  );
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [ready, setReady] = useState<Draft[]>([]);
  async function process() {
    const rows: Draft[] = [],
      errors: string[] = [];
    // Decode one file at a time to keep the tablet's memory bounded.
    for (const [i, file] of files.entries()) {
      setProgress("Immagine " + (i + 1) + " di " + files.length);
      try {
        rows.push({ ...blank(cat, type), photo: await convert(file) });
      } catch (e) {
        errors.push(file.name + " · " + (e as Error).message);
      }
    }
    setProgress("");
    if (!errors.length) {
      add(rows);
      return;
    }
    setIssues(errors);
    setReady(rows);
    setFiles([]);
  }
  return (
    <Modal title="Importa immagini" close={close} locked={!!progress}>
      {progress ? (
        <p role="status">{progress}</p>
      ) : (
        <>
          {issues.length > 0 && (
            <div role="alert" className="ed-issues">
              {issues.map((m, i) => (
                <p key={i}>{m}</p>
              ))}
            </div>
          )}
          {ready.length ? (
            <button className="btn yellow" onClick={() => add(ready)}>
              Usa le {ready.length} immagini valide
            </button>
          ) : (
            <>
              <p>
                Per ogni foto otterrai una bozza da completare con la risposta.
              </p>
              <Selectors
                category={cat}
                kind={type}
                onCategory={setCat}
                onKind={setType}
                pictures
              />
              <Drop
                multiple
                accept={(batch) => {
                  setIssues([]);
                  setFiles([...files, ...batch]);
                }}
              />
              {files.length > 0 && (
                <div className="ed-issues">
                  {files.map((file, i) => (
                    <div className="between" key={i}>
                      <span>{file.name}</span>
                      <button
                        aria-label={"Escludi " + file.name}
                        onClick={() =>
                          setFiles(files.filter((_, j) => i !== j))
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <button
                className="btn yellow"
                disabled={!files.length}
                onClick={() => void process()}
              >
                {files.length
                  ? "Crea bozze (" + files.length + ")"
                  : "Crea bozze"}
              </button>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
