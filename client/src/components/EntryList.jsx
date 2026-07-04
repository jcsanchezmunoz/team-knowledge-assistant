import { AlertTriangle, CheckCircle2, Copy, FileText, Star, Trash2 } from "lucide-react";
import { formatDate, STATUS_LABELS, VISIBILITY_LABELS } from "../constants";

function statusIcon(status) {
  if (status === "VALIDATED") return <CheckCircle2 size={14} />;
  if (status === "OBSOLETE") return <AlertTriangle size={14} />;
  return <FileText size={14} />;
}

export function EntryList({ entries, selectedId, loading, onSelect, onFavorite, onDuplicate, onDelete }) {
  if (loading) {
    return <div className="empty-state">Cargando entradas...</div>;
  }

  if (!entries.length) {
    return <div className="empty-state">No hay entradas con los filtros actuales.</div>;
  }

  return (
    <div className="entry-list">
      {entries.map((entry) => (
        <article
          key={entry.id}
          className={`entry-row ${selectedId === entry.id ? "selected" : ""}`}
          onClick={() => onSelect(entry.id)}
        >
          <div className="entry-row-main">
            <div className="entry-row-title">
              <span className={`status-pill ${entry.status.toLowerCase()}`}>
                {statusIcon(entry.status)}
                {STATUS_LABELS[entry.status]}
              </span>
              <h3>{entry.title}</h3>
            </div>
            <p>{entry.description}</p>
            <div className="tag-strip">
              {entry.tags.slice(0, 5).map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            <div className="entry-meta-line">
              <span>{entry.category?.name}</span>
              <span>{entry.author?.name}</span>
              <span>{VISIBILITY_LABELS[entry.visibility]}</span>
              <span>{formatDate(entry.updatedAt)}</span>
            </div>
          </div>
          <div className="row-actions" onClick={(event) => event.stopPropagation()}>
            <button className="icon-button" onClick={() => onFavorite(entry)} title="Favorito">
              <Star size={17} fill={entry.isFavorite ? "currentColor" : "none"} />
            </button>
            <button className="icon-button" onClick={() => onDuplicate(entry)} title="Duplicar">
              <Copy size={17} />
            </button>
            <button className="icon-button danger" onClick={() => onDelete(entry)} title="Eliminar">
              <Trash2 size={17} />
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
