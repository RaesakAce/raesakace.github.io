import type { Review } from "../data/review";
import { useState } from "react";
import { Download } from "lucide-react";
import { planExport, makeZip, download } from "../data/export";
import type { Project } from "../data/project";
import { Modal } from "../widgets";

type Props = { project: Project; report: Review; close: () => void };
export function ExportPanel({
  project,
  report,
  close,
  edit,
  balance,
}: Props & { edit: (id: string) => void; balance: () => void }) {
  const [busy, setBusy] = useState(false);
  const [warning, warn] = useState("");
  const { valid, photos, errors, duplicates, matrix } = report;
  const { size, error } = planExport(project.title, report);
  const empty = matrix.flat().filter((n) => !n).length;
  async function save() {
    setBusy(true);
    warn("");
    try {
      const blob = await makeZip(project.title, report);
      download(project.title, blob);
      close();
    } catch (e) {
      warn((e as Error).message || "Esportazione non riuscita.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Esporta ZIP" close={close} locked={busy}>
      <div className="pack-report">
        <h3>{project.title || "Senza titolo"}</h3>
        {valid.length} di {project.rows.length} domande pronte · {photos.size}{" "}
        immagini
        <div>
          Dimensione stimata ·{" "}
          {size < 1024 ** 2
            ? Math.ceil(size / 1024) + " KiB"
            : (size / 1024 ** 2).toFixed(1) + " MiB"}
        </div>
      </div>
      {errors.size > 0 && (
        <>
          <strong>Bozze escluse ({errors.size})</strong>
          <p className="note">
            Restano nell’editor. Selezionale per completarle.
          </p>
          <div className="ed-issues">
            {project.rows.map(
              (d, i) =>
                errors.has(d.id) && (
                  <button key={d.id} disabled={busy} onClick={() => edit(d.id)}>
                    #{i + 1} · {errors.get(d.id)}
                  </button>
                ),
            )}
          </div>
        </>
      )}
      {duplicates.length > 0 && (
        <details>
          <summary>Possibili doppioni ({duplicates.length})</summary>
          <div className="ed-issues">
            {duplicates.map((v) => (
              <p key={v}>{v}</p>
            ))}
          </div>
        </details>
      )}
      {empty > 0 && (
        <button className="plain" disabled={busy} onClick={balance}>
          {empty} combinazioni vuote · Vedi matrice
        </button>
      )}
      {(error || warning) && (
        <p className="alert" role="alert">
          {error || warning}
        </p>
      )}
      <button className="btn mint" disabled={!!error || busy} onClick={save}>
        <Download />
        {busy
          ? "Creazione ZIP…"
          : errors.size
            ? "Esporta solo le pronte (" + valid.length + ")"
            : "Scarica ZIP"}
      </button>
    </Modal>
  );
}
