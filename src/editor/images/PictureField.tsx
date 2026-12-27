import { useState } from "react";
import { Crop, Trash2 } from "lucide-react";
import { defaultCrop } from "../../quiz/model";
import { CropEditor, Preview } from "../../ui/quiz/Crop";
import type { Draft } from "../data/project";
import { Modal } from "../widgets";
import { convertPhoto, ImageDrop } from "./ImageDrop";

export function PictureField({
  draft,
  patch,
}: {
  draft: Draft;
  patch: (p: Partial<Draft>) => void;
}) {
  const [editing, edit] = useState(false);
  const [error, warn] = useState("");
  const [loading, load] = useState(false);
  const hint = draft.tipo === "personaggio";
  async function select(file: File) {
    load(true);
    warn("");
    try {
      patch({ photo: await convertPhoto(file), crop: defaultCrop });
    } catch (e) {
      warn((e as Error).message);
    } finally {
      load(false);
    }
  }
  return (
    <div>
      <ImageDrop accept={(files) => void select(files[0])}>
        {draft.photo && (
          <Preview
            file={draft.photo.blob}
            crop={hint ? draft.crop : undefined}
          />
        )}
      </ImageDrop>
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
      {draft.photo && (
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
      {editing && draft.photo && (
        <CropEditor
          file={draft.photo.blob}
          initial={draft.crop}
          save={(crop) => patch({ crop })}
          close={() => edit(false)}
        />
      )}
    </div>
  );
}
