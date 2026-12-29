import { Check, Copy, ExternalLink, Eye, Plus, Trash2 } from "lucide-react";
import { validateLink } from "../../quiz/validation";
import type { Draft } from "../data/project";
import { inspect } from "../data/review";
import { PictureField } from "../images/PictureField";
import { KindIcon, Selectors } from "../widgets";

type Props = {
  draft: Draft;
  index: number;
  patch: (p: Partial<Draft>) => void;
  copy: () => void;
  remove: () => void;
  again: () => void;
  preview: () => void;
};
function linkOk(s: string) {
  try {
    validateLink(s);
    return true;
  } catch {
    return false;
  }
}

export function QuestionForm({
  draft,
  index,
  patch,
  copy,
  remove,
  again,
  preview,
}: Props) {
  const { error } = inspect(draft);
  function field(
    key: "titolo" | "url" | "risposta" | "opera",
    name: string,
    placeholder?: string,
  ) {
    return (
      <label>
        {name}
        <input
          maxLength={2000}
          type={key === "url" ? "url" : "text"}
          placeholder={placeholder}
          value={draft[key]}
          onChange={(e) => patch({ [key]: e.target.value })}
        />
      </label>
    );
  }
  return (
    <div className="card ed-form">
      <div className="between">
        <h2>
          <KindIcon kind={draft.tipo} /> Domanda {index + 1}
        </h2>
        <div className="ed-actions">
          <button
            className="square"
            title="Duplica domanda"
            aria-label="Duplica domanda"
            onClick={copy}
          >
            <Copy />
          </button>
          <button
            className="square"
            title="Elimina domanda"
            aria-label="Elimina domanda"
            onClick={remove}
          >
            <Trash2 />
          </button>
        </div>
      </div>
      <Selectors
        category={draft.tema}
        kind={draft.tipo}
        onCategory={(tema) => patch({ tema })}
        onKind={(tipo) => patch({ tipo })}
      />
      {draft.tipo === "multipla" ? (
        <>
          <label>
            Domanda
            <textarea
              maxLength={2000}
              rows={2}
              placeholder="Scrivi la domanda…"
              value={draft.domanda}
              onChange={(e) => patch({ domanda: e.target.value })}
            />
          </label>
          <fieldset className="ed-answers">
            <legend>
              Risposte <span>Seleziona quella corretta</span>
            </legend>
            {draft.options.map((value, i) => (
              <div key={i} className={draft.correct === i ? "correct" : ""}>
                <label title="Contrassegna come corretta">
                  <input
                    type="radio"
                    name="correct"
                    checked={draft.correct === i}
                    aria-label={"Corretta " + "ABCD"[i]}
                    onChange={() => patch({ correct: i })}
                  />
                  {"ABCD"[i]}
                </label>
                <input
                  aria-label={"Risposta " + "ABCD"[i]}
                  maxLength={2000}
                  placeholder={
                    draft.correct === i ? "Risposta corretta" : "Alternativa"
                  }
                  value={value}
                  onChange={(e) =>
                    patch({
                      options: draft.options.map((v, j) =>
                        j === i ? e.target.value : v,
                      ),
                    })
                  }
                />
              </div>
            ))}
          </fieldset>
        </>
      ) : (
        <>
          {draft.tipo === "canzone" ? (
            <>
              {field("titolo", "Titolo della canzone · facoltativo")}
              {field("url", "Link · facoltativo", "https://…")}
              {draft.url.trim() &&
                (linkOk(draft.url.trim()) ? (
                  <a
                    className="ed-link"
                    href={draft.url.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={17} /> Prova link
                  </a>
                ) : (
                  <p className="alert">Inserisci un link HTTPS valido.</p>
                ))}
              <div className="note">
                Il titolo appare con «Rivela risposta». Il link resta privato.
              </div>
            </>
          ) : (
            <PictureField draft={draft} patch={patch} />
          )}
          {field(
            "risposta",
            "Risposta corretta",
            "Visibile con «Rivela risposta»",
          )}
        </>
      )}
      <details className="private-notes">
        <summary>
          Opera e note del conduttore{" "}
          {Boolean(draft.opera || draft.note) && "· compilate"}
        </summary>
        {field("opera", "Opera di riferimento")}
        <p className="note">
          Con «Rivela risposta» mostri ai giocatori anche l’opera.
        </p>
        <label>
          Note private per il conduttore
          <textarea
            maxLength={2000}
            rows={3}
            value={draft.note}
            onChange={(e) => patch({ note: e.target.value })}
          />
        </label>
      </details>
      <div className={"ed-state" + (error ? " draft" : "")} role="status">
        {error ? (
          "Bozza · " + error
        ) : (
          <>
            <Check size={17} /> Pronta per la partita
          </>
        )}
      </div>
      <div className="ed-actions form-actions">
        <button className="btn white" disabled={!!error} onClick={preview}>
          <Eye /> Anteprima giocatore
        </button>
        <button className="btn mint" onClick={again}>
          <Plus /> Salva e crea un’altra
        </button>
      </div>
    </div>
  );
}
