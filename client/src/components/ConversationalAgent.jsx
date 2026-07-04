import {
  Bookmark,
  Bot,
  CalendarClock,
  CheckCircle2,
  Clipboard,
  FilePlus2,
  Info,
  ListChecks,
  Loader2,
  MessageSquareText,
  Search,
  Sparkles,
  Tags,
  XCircle
} from "lucide-react";
import { useState } from "react";
import { api } from "../api";
import { formatDate, ROLE_LABELS, STATUS_LABELS, VISIBILITY_LABELS } from "../constants";
import { MarkdownPreview } from "./MarkdownPreview";

const STARTER_QUESTION = "¿Cómo obtengo la última fila usada de un Excel en SAP BPA?";

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function extractSection(content, names) {
  const lines = String(content || "").replace(/\r/g, "").split("\n");
  const targets = names.map(normalizeText);
  let collecting = false;
  const section = [];

  for (const line of lines) {
    const heading = line.match(/^#{1,4}\s+(.+)$/);
    if (heading) {
      const title = normalizeText(heading[1]);
      if (targets.some((target) => title.includes(target))) {
        collecting = true;
        continue;
      }
      if (collecting) break;
    }

    if (collecting) section.push(line);
  }

  return section.join("\n").trim();
}

function entryTags(entry) {
  return (entry?.tags || []).map((tag) => (typeof tag === "string" ? tag : tag?.name)).filter(Boolean);
}

function buildEntryCopy(entry) {
  return [
    entry.title,
    "",
    entry.description || entry.excerpt,
    "",
    entry.content || "",
    "",
    `Autor: ${entry.author?.name || "Sin autor"}`,
    `Actualizado: ${formatDate(entry.updatedAt)}`,
    `Etiquetas: ${entryTags(entry).join(", ") || "Sin etiquetas"}`
  ].join("\n");
}

function confidenceClass(label) {
  const value = normalizeText(label);
  if (value.includes("alta")) return "high";
  if (value.includes("media")) return "medium";
  return "low";
}

function ResultCard({ entry, source, onUseAsDraft, onSave, onCopy }) {
  const [activeView, setActiveView] = useState("summary");
  const tags = entryTags(entry);
  const procedure = extractSection(entry?.content, ["procedimiento", "pasos", "solucion"]);
  const context = extractSection(entry?.content, ["contexto", "descripcion", "problema"]);

  const views = {
    summary: {
      label: "Detalle",
      icon: Info,
      content: (
        <div className="result-expanded">
          <p>{entry?.description || source.excerpt}</p>
          <MarkdownPreview content={entry?.content || source.excerpt} />
        </div>
      )
    },
    procedure: {
      label: "Procedimiento",
      icon: ListChecks,
      content: <MarkdownPreview content={procedure || entry?.content || source.excerpt} />
    },
    context: {
      label: "Contexto",
      icon: MessageSquareText,
      content: <MarkdownPreview content={context || entry?.description || source.excerpt} />
    },
    tags: {
      label: "Etiquetas",
      icon: Tags,
      content: tags.length ? (
        <div className="tag-strip large">
          {tags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      ) : (
        <p className="muted">Sin etiquetas registradas.</p>
      )
    },
    meta: {
      label: "Autor/fecha",
      icon: CalendarClock,
      content: (
        <div className="result-meta-grid">
          <span>{entry?.author?.name || source.author || "Sin autor"}</span>
          <span>{ROLE_LABELS[entry?.author?.role] || "Rol no definido"}</span>
          <span>{entry?.category?.name || source.category || "Sin categoria"}</span>
          <span>{VISIBILITY_LABELS[entry?.visibility] || "Visibilidad no definida"}</span>
          <span>{STATUS_LABELS[entry?.status || source.status] || entry?.status || source.status}</span>
          <span>Actualizado: {formatDate(entry?.updatedAt || source.updatedAt)}</span>
        </div>
      )
    }
  };

  return (
    <article className="result-card">
      <div className="result-card-main">
        <div>
          <p className="eyebrow">{entry?.category?.name || source.category || "Resultado relacionado"}</p>
          <h3>{entry?.title || source.title}</h3>
        </div>
        <span className={`status-pill ${(entry?.status || source.status || "DRAFT").toLowerCase()}`}>
          {STATUS_LABELS[entry?.status || source.status] || "Referencia"}
        </span>
      </div>

      <p className="result-excerpt">{source.excerpt || entry?.description}</p>

      <div className="result-actions" aria-label="Vistas del resultado">
        {Object.entries(views).map(([key, view]) => {
          const Icon = view.icon;
          return (
            <button
              key={key}
              className={activeView === key ? "secondary-button active" : "secondary-button"}
              type="button"
              onClick={() => setActiveView(key)}
            >
              <Icon size={15} />
              {view.label}
            </button>
          );
        })}
      </div>

      <section className="result-detail-panel">{views[activeView].content}</section>

      <div className="result-command-row">
        <button className="secondary-button" type="button" onClick={() => onUseAsDraft(entry || source)}>
          <FilePlus2 size={15} />
          Usar como borrador
        </button>
        <button className="secondary-button" type="button" onClick={() => onSave(entry || source)}>
          <Bookmark size={15} fill={entry?.isFavorite ? "currentColor" : "none"} />
          {entry?.isFavorite ? "Guardado" : "Guardar"}
        </button>
        <button className="secondary-button" type="button" onClick={() => onCopy(buildEntryCopy(entry || source))}>
          <Clipboard size={15} />
          Copiar
        </button>
      </div>
    </article>
  );
}

export function ConversationalAgent({ onCreateDraftFromAnswer, onCreateDraftFromEntry }) {
  const [question, setQuestion] = useState(STARTER_QUESTION);
  const [submittedQuestion, setSubmittedQuestion] = useState("");
  const [answer, setAnswer] = useState(null);
  const [relatedEntries, setRelatedEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const hasAnswer = Boolean(answer);
  async function ask(event) {
    event.preventDefault();
    const cleanQuestion = question.trim();
    if (!cleanQuestion) return;

    setLoading(true);
    setError("");
    setNotice("");
    setSubmittedQuestion(cleanQuestion);

    try {
      const result = await api.askAi(cleanQuestion);
      setAnswer(result);

      const entries = await Promise.all(
        (result.sources || []).map((source) => api.getEntry(source.entryId).catch(() => null))
      );
      setRelatedEntries(entries.filter(Boolean));
    } catch (err) {
      setError(err.message);
      setAnswer(null);
      setRelatedEntries([]);
    } finally {
      setLoading(false);
    }
  }

  async function copyText(value) {
    setNotice("");
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Contenido copiado.");
    } catch {
      setError("No se pudo copiar el contenido desde el navegador.");
    }
  }

  async function saveEntry(entry) {
    const entryId = entry?.id || entry?.entryId;
    if (!entryId) return;
    setError("");
    try {
      await api.setFavorite(entryId, true);
      setRelatedEntries((current) =>
        current.map((item) => (item.id === entryId ? { ...item, isFavorite: true } : item))
      );
      setNotice("Resultado guardado en favoritos.");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className={hasAnswer ? "agent-workspace has-answer" : "agent-workspace"}>
      <section className="agent-intro">
        <div className="agent-orb" aria-hidden="true">
          <Bot size={34} />
        </div>
        <p className="eyebrow">Agente de conocimiento</p>
        <h2>¿Qué necesitas consultar?</h2>

        <form className="agent-question-form" onSubmit={ask}>
          <label className="agent-question-field">
            <span>Pregunta</span>
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              rows={hasAnswer ? 2 : 3}
              placeholder="Consulta procesos, errores, SAP BPA, Excel o documentación interna"
            />
          </label>
          <button className="primary-button agent-submit" type="submit" disabled={loading || !question.trim()}>
            {loading ? <Loader2 className="spin" size={17} /> : <Search size={17} />}
            {loading ? "Consultando" : "Consultar IA"}
          </button>
        </form>
      </section>

      {error ? (
        <div className="agent-alert error-banner">
          <XCircle size={17} />
          {error}
        </div>
      ) : null}

      {notice ? (
        <div className="agent-alert success-banner">
          <CheckCircle2 size={17} />
          {notice}
        </div>
      ) : null}

      {hasAnswer ? (
        <section className="conversation-panel">
          <article className="message-row user-message">
            <div>
              <span>Tú</span>
              <p>{submittedQuestion}</p>
            </div>
          </article>

          <article className="message-row assistant-message">
            <div className="message-avatar">
              <Bot size={22} />
            </div>
            <div className="assistant-answer">
              <div className="answer-heading">
                <div>
                  <p className="eyebrow">Respuesta del asistente</p>
                  <h3>Respuesta generada</h3>
                </div>
                <span className={`confidence-chip ${confidenceClass(answer.confidenceLabel)}`}>
                  {answer.confidenceLabel} - {Math.round(answer.confidence * 100)}%
                </span>
              </div>
              <p>{answer.answer}</p>
              <div className="answer-command-row">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => onCreateDraftFromAnswer({ question: submittedQuestion, answer })}
                >
                  <FilePlus2 size={15} />
                  Usar como borrador
                </button>
                <button className="secondary-button" type="button" onClick={() => copyText(answer.answer)}>
                  <Clipboard size={15} />
                  Copiar respuesta
                </button>
              </div>
            </div>
          </article>

          <section className="related-section">
            <div className="related-heading">
              <div>
                <p className="eyebrow">Fuentes encontradas</p>
                <h3>Resultados relacionados</h3>
              </div>
              <span>
                <Sparkles size={15} />
                {(answer.sources || []).length} resultado(s)
              </span>
            </div>

            {answer.sources?.length ? (
              <div className="related-grid">
                {answer.sources.map((source) => (
                  <ResultCard
                    key={source.entryId}
                    source={source}
                    entry={relatedEntries.find((entry) => entry.id === source.entryId)}
                    onUseAsDraft={onCreateDraftFromEntry}
                    onSave={saveEntry}
                    onCopy={copyText}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state">
                No hay resultados relacionados. Puedes usar la respuesta como borrador y completarla con evidencia.
              </div>
            )}
          </section>
        </section>
      ) : null}
    </main>
  );
}
