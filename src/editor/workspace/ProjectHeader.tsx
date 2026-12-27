import { ArrowLeft, Check, ChartNoAxesColumn, Download } from "lucide-react";
import { Logo } from "../../ui/Logo";

type Props = {
  title: string;
  rename: (title: string) => void;
  saving: boolean;
  error: string;
  retry: () => void;
  leave: () => void;
  balance: () => void;
  exportZip: () => void;
};
export function ProjectHeader({
  title,
  rename,
  saving,
  error,
  retry,
  leave,
  balance,
  exportZip,
}: Props) {
  return (
    <>
      <div className="ed-brand between">
        <Logo />
        <button className="ed-link" onClick={leave} disabled={saving}>
          <ArrowLeft size={18} /> I miei pacchetti
        </button>
      </div>
      <div className="ed-toolbar">
        <div className="grow">
          <input
            aria-label="Nome del pacchetto"
            placeholder="Nome del pacchetto"
            value={title}
            onChange={(e) => rename(e.target.value)}
            maxLength={2000}
          />
          <small role="status">
            {error ? (
              "Salvataggio non riuscito"
            ) : saving ? (
              "Salvataggio…"
            ) : (
              <>
                <Check size={15} /> Salvato in questo browser
              </>
            )}
          </small>
        </div>
        <div className="ed-actions">
          <button className="btn white" onClick={balance}>
            <ChartNoAxesColumn />
            Bilanciamento
          </button>
          <button className="btn ink" onClick={exportZip}>
            <Download />
            Esporta ZIP
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="alert">
          {error} <button onClick={retry}>Riprova</button>
        </p>
      )}
    </>
  );
}
