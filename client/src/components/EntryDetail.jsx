import {
  Copy,
  Edit3,
  ExternalLink,
  History,
  MessageSquarePlus,
  Paperclip,
  Star,
  Trash2
} from "lucide-react";
import { useState } from "react";
import { formatDate, ROLE_LABELS, STATUS_LABELS, VISIBILITY_LABELS } from "../constants";
import { MarkdownPreview } from "./MarkdownPreview";

function canEdit(currentUser, entry) {
  if (!currentUser || !entry) return false;
  return (
    currentUser.role === "ADMIN" ||
    (currentUser.role === "TEAM_LEAD" && entry.visibility !== "PRIVATE") ||
    entry.authorId === currentUser.id
  );
}

function canDelete(currentUser, entry) {
  return currentUser?.role === "ADMIN" || entry?.authorId === currentUser?.id;
}

export function EntryDetail({
  entry,
  currentUser,
  onEdit,
  onDelete,
  onDuplicate,
  onFavorite,
  onAddComment,
  onAddSuggestion
}) {
  const [comment, setComment] = useState("");
  const [suggestionTitle, setSuggestionTitle] = useState("");
  const [suggestionDescription, setSuggestionDescription] = useState("");
  const [error, setError] = useState("");

  if (!entry) {
    return (
      <section className="detail-panel empty-detail">
        <h2>Selecciona una entrada</h2>
        <p>El detalle mostrará contenido markdown, metadatos, comentarios, sugerencias e historial.</p>
      </section>
    );
  }

  async function submitComment(event) {
    event.preventDefault();
    setError("");
    try {
      await onAddComment(entry.id, comment);
      setComment("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitSuggestion(event) {
    event.preventDefault();
    setError("");
    try {
      await onAddSuggestion(entry.id, {
        title: suggestionTitle,
        description: suggestionDescription
      });
      setSuggestionTitle("");
      setSuggestionDescription("");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="detail-panel">
      <div className="detail-header">
        <div>
          <p className="eyebrow">{entry.category?.name}</p>
          <h2>{entry.title}</h2>
          <p>{entry.description}</p>
        </div>
        <div className="detail-actions">
          <button className="icon-button" onClick={() => onFavorite(entry)} title="Favorito">
            <Star size={18} fill={entry.isFavorite ? "currentColor" : "none"} />
          </button>
          <button className="icon-button" onClick={() => onDuplicate(entry)} title="Duplicar">
            <Copy size={18} />
          </button>
          {canEdit(currentUser, entry) ? (
            <button className="icon-button" onClick={() => onEdit(entry)} title="Editar">
              <Edit3 size={18} />
            </button>
          ) : null}
          {canDelete(currentUser, entry) ? (
            <button className="icon-button danger" onClick={() => onDelete(entry)} title="Eliminar">
              <Trash2 size={18} />
            </button>
          ) : null}
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      <div className="detail-meta-grid">
        <span className={`status-pill ${entry.status.toLowerCase()}`}>{STATUS_LABELS[entry.status]}</span>
        <span>{VISIBILITY_LABELS[entry.visibility]}</span>
        <span>{entry.author?.name}</span>
        <span>{ROLE_LABELS[entry.author?.role]}</span>
        <span>Creado: {formatDate(entry.createdAt)}</span>
        <span>Actualizado: {formatDate(entry.updatedAt)}</span>
        {entry.validator ? <span>Validado por: {entry.validator.name}</span> : null}
        {entry.project ? <span>Proyecto: {entry.project.name}</span> : null}
      </div>

      <div className="tag-strip large">
        {entry.tags.map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
      </div>

      <MarkdownPreview content={entry.content} />

      {entry.relatedLinks?.length ? (
        <section className="detail-section">
          <h3>Referencias</h3>
          <div className="link-list">
            {entry.relatedLinks.map((link) => (
              <a key={`${link.label}-${link.url}`} href={link.url} target="_blank" rel="noreferrer">
                <ExternalLink size={15} />
                {link.label}
              </a>
            ))}
          </div>
        </section>
      ) : null}

      {entry.attachments?.length ? (
        <section className="detail-section">
          <h3>Adjuntos</h3>
          <div className="link-list">
            {entry.attachments.map((attachment) => (
              <a key={attachment.id || attachment.url} href={attachment.url} target="_blank" rel="noreferrer">
                <Paperclip size={15} />
                {attachment.fileName}
              </a>
            ))}
          </div>
        </section>
      ) : null}

      <section className="detail-section">
        <h3>Comentarios</h3>
        <div className="comment-list">
          {(entry.comments || []).map((item) => (
            <article key={item.id}>
              <strong>{item.author?.name}</strong>
              <small>{formatDate(item.createdAt)}</small>
              <p>{item.content}</p>
            </article>
          ))}
          {!entry.comments?.length ? <p className="muted">Sin comentarios.</p> : null}
        </div>
        {currentUser?.role !== "READER" ? (
          <form className="inline-form" onSubmit={submitComment}>
            <input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Nuevo comentario" />
            <button className="secondary-button" type="submit">
              <MessageSquarePlus size={16} />
              Comentar
            </button>
          </form>
        ) : null}
      </section>

      <section className="detail-section">
        <h3>Sugerencias</h3>
        <div className="suggestion-list">
          {(entry.suggestions || []).map((item) => (
            <article key={item.id}>
              <div>
                <strong>{item.title}</strong>
                <span>{item.status}</span>
              </div>
              <p>{item.description}</p>
              <small>
                {item.author?.name} · {formatDate(item.createdAt)}
              </small>
            </article>
          ))}
          {!entry.suggestions?.length ? <p className="muted">Sin sugerencias abiertas.</p> : null}
        </div>
        {currentUser?.role !== "READER" ? (
          <form className="suggestion-form" onSubmit={submitSuggestion}>
            <input
              value={suggestionTitle}
              onChange={(event) => setSuggestionTitle(event.target.value)}
              placeholder="Título de sugerencia"
            />
            <textarea
              rows={2}
              value={suggestionDescription}
              onChange={(event) => setSuggestionDescription(event.target.value)}
              placeholder="Descripción"
            />
            <button className="secondary-button" type="submit">
              Guardar sugerencia
            </button>
          </form>
        ) : null}
      </section>

      <section className="detail-section">
        <h3>
          <History size={16} />
          Historial
        </h3>
        <div className="history-list">
          {(entry.changeLogs || []).map((item) => (
            <article key={item.id}>
              <strong>{item.action}</strong>
              <span>{item.actor?.name}</span>
              <small>{formatDate(item.createdAt)}</small>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}
