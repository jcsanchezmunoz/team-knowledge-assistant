import { Bot, FilePlus2, Search } from "lucide-react";
import { useState } from "react";
import { api } from "../api";
import { formatDate } from "../constants";

export function AssistantPanel({ onCreateDraft }) {
  const [question, setQuestion] = useState("¿Cómo obtengo la última fila usada de un Excel en SAP BPA?");
  const [answer, setAnswer] = useState(null);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [draftLoading, setDraftLoading] = useState(false);
  const [error, setError] = useState("");

  async function ask() {
    setLoading(true);
    setError("");
    try {
      setAnswer(await api.askAi(question));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function createDraft() {
    setDraftLoading(true);
    setError("");
    try {
      const draft = await api.draftFromNotes(notes);
      onCreateDraft(draft);
      setNotes("");
    } catch (err) {
      setError(err.message);
    } finally {
      setDraftLoading(false);
    }
  }

  return (
    <aside className="assistant-panel">
      <div className="panel-heading">
        <Bot size={20} />
        <div>
          <p className="eyebrow">IA asistente</p>
          <h2>Consulta del repositorio</h2>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      <label>
        <span>Pregunta</span>
        <textarea value={question} onChange={(event) => setQuestion(event.target.value)} rows={4} />
      </label>
      <button className="primary-button full-width" onClick={ask} disabled={loading}>
        <Search size={16} />
        {loading ? "Buscando" : "Responder con fuentes"}
      </button>

      {answer ? (
        <section className="answer-box">
          <div className="confidence-line">
            <span>{answer.confidenceLabel}</span>
            <strong>{Math.round(answer.confidence * 100)}%</strong>
          </div>
          <p>{answer.answer}</p>
          <div className="source-list">
            {answer.sources.map((source) => (
              <article key={source.entryId}>
                <strong>{source.title}</strong>
                <small>
                  {source.author} · {formatDate(source.updatedAt)}
                </small>
                <p>{source.excerpt}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <div className="assistant-divider" />

      <label>
        <span>Notas para estructurar</span>
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={5} />
      </label>
      <button className="secondary-button full-width" onClick={createDraft} disabled={draftLoading || !notes.trim()}>
        <FilePlus2 size={16} />
        {draftLoading ? "Generando" : "Crear borrador"}
      </button>
    </aside>
  );
}
