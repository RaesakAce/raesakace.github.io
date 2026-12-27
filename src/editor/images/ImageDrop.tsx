import { useState, useEffect, type ReactNode } from "react";
import { ImagePlus } from "lucide-react";
import { uid } from "../../game";
import { prepareOriginal } from "../../quiz/images";
import type { Photo } from "../data/project";

export async function convertPhoto(file: File): Promise<Photo> {
  return { name: file.name, key: uid(), blob: await prepareOriginal(file) };
}

export function ImageDrop({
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
