import type { Crop } from "./model";

export async function decode(blob: Blob) {
  const img = new Image();
  const url = URL.createObjectURL(blob);
  try {
    img.src = url;
    await img.decode();
    if (
      !img.naturalWidth ||
      !img.naturalHeight ||
      img.naturalWidth * img.naturalHeight > 40_000_000
    )
      throw Error();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Normalize both dropped files and ZIP entries before they enter the library.
// The prefix check filters unsupported files. The browser decoder verifies the image.
export async function prepareOriginal(blob: Blob) {
  if (blob.size > 16 * 1024 ** 2) throw Error("Supera 16 MiB");
  const [prefix] = new Uint8Array(await blob.slice(0, 1).arrayBuffer());
  const supported = [0xff, 0x89, 0x52]; // JPEG, PNG, RIFF (WebP)
  if (!supported.includes(prefix)) throw Error("Usa JPEG, PNG o WebP");
  try {
    return await renderImage(blob, undefined, true);
  } catch {
    throw Error("Immagine illeggibile o superiore a 40 megapixel");
  }
}

// Re-encode just the selected pixels. EXIF, filenames and pixels outside
// the rectangle must never be embedded in the hint sent to a phone.
export async function renderImage(blob: Blob, crop?: Crop, original = false) {
  const img = await decode(blob);
  const w = img.naturalWidth,
    h = img.naturalHeight;
  const sx = Math.floor(w * (crop?.x ?? 0)),
    sy = Math.floor(h * (crop?.y ?? 0));
  const sw = Math.max(1, Math.floor(w * (crop?.larghezza ?? 1))),
    sh = Math.max(1, Math.floor(h * (crop?.altezza ?? 1)));
  const canvas = document.createElement("canvas");
  let scale = Math.min(1, (original ? 1800 : 1100) / Math.max(sw, sh));
  try {
    for (let n = 0; n < 6; n++) {
      canvas.width = Math.max(1, Math.round(sw * scale));
      canvas.height = Math.max(1, Math.round(sh * scale));
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      const file = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(Error())),
          "image/jpeg",
          original ? 0.93 : 0.82,
        ),
      );
      if (original || file.size <= 240 * 1024) return file;
      scale *= 0.76;
    }
    throw Error("Immagine troppo grande");
  } finally {
    canvas.width = canvas.height = 0;
  }
}
