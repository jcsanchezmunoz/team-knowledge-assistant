import { useEffect, useMemo, useState } from "react";
import { Save, Sparkles, X } from "lucide-react";
import { api } from "../api";
import { EMPTY_ENTRY, STATUS_LABELS, VISIBILITY_LABELS } from "../constants";
import { MarkdownPreview } from "./MarkdownPreview";

function toDraft(entry) {
  return {
    ...EMPTY_ENTRY,
    ...(entry || {}),
    categoryId: entry?.categoryId || entry?.category?.id || "",
    teamId: entry?.teamId || entry?.team?.id || "",
    projectId: entry?.projectId || entry?.project?.id || "",
    tags: Array.isArray(entry?.tags) ? entry.tags : [],
    relatedLinks: Array.isArray(entry?.relatedLinks) ? entry.relatedLinks : [],
    attachments: Array.isArray(entry?.attachments) ? entry.attachments : []
  };
}

function linksToText(links) {
  return (links || []).map((link) => `${link.label || ""}|${link.url || ""}`).join("\n");
}

function textToLinks(value) {
  return String(value || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, ...urlParts] = line.split("|");
      return { label: label.trim(), url: urlParts.join("|").trim() };
    })
    .filter((link) => link.label && link.url);
}

function attachmentsToText(attachments) {
  return (attachments || []).map((item) => `${item.fileName || ""}|${item.url || ""}`).join("\n");
}

function textToAttachments(value) {
  return String(value || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [fileName, ...urlParts] = line.split("|");
      return { fileName: fileName.trim(), url: urlParts.join("|").trim(), mimeType: null, sizeBytes: null };
    })
    .filter((item) => item.fileName && item.url);
}

export function EntryForm({ entry, referenceData, onCancel, onSubmit }) {
  const [form, setForm] = useState(toDraft(entry));
  const [tagText, setTagText] = useState((entry?.tags || EMPTY_ENTRY.tags).join(", "));
  const [linkText, setLinkText] = useState(linksToText(entry?.relatedLinks || EMPTY_ENTRY.relatedLinks));
  const [attachmentText, setAttachmentText] = useState(attachmentsToText(entry?.attachments || []));
  const [error, setError] = useState("");
  const [metadataLoading, setMetadataLoading] = useState(false);

  useEffect(() => {
    const next = toDraft(entry);
    setForm(next);
    setTagText((next.tags || []).join(", "));
    setLinkText(linksToText(next.relatedLinks));
    setAttachmentText(attachmentsToText(next.attachments));
    setError("");
  }, [entry]);

  const projects = useMemo(() => referenceData.projects || [], [referenceData.projects]);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSuggestMetadata() {
    setMetadataLoading(true);
    setError("");
    try {
      const metadata = await api.suggestMetadata({ title: form.title, content: form.content });
      if (metadata.categoryId && !form.categoryId) updateField("categoryId", metadata.categoryId);
      if (metadata.tags?.length) setTagText(metadata.tags.join(", "));
    } catch (err) {
      setError(err.message);
    } finally {
      setMetadataLoading(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      content: form.content.trim(),
      categoryId: form.categoryId,
      teamId: form.teamId || null,
      projectId: form.projectId || null,
      visibility: form.visibility,
      status: form.status,
      tags: tagText
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      relatedLinks: textToLinks(linkText),
      attachments: textToAttachments(attachmentText)
    };

    if (!payload.title || !payload.description || !payload.content || !payload.categoryId) {
      setError("Completa título, descripción, categoría y contenido.");
      return;
    }

    try {
      await onSubmit(payload);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <form className="entry-form" onSubmit={handleSubmit}>
        <div className="form-header">
          <div>
            <p className="eyebrow">{entry?.id ? "Editar entrada" : "Nueva entrada"}</p>
            <h2>{form.title || "Entrada de conocimiento"}</h2>
          </div>
          <button type="button" className="icon-button" onClick={onCancel} title="Cerrar">
            <X size={18} />
          </button>
        </div>

        {error ? <div className="error-banner">{error}</div> : null}

        <div className="form-grid">
          <label>
            <span>Título</span>
            <input value={form.title} onChange={(event) => updateField("title", event.target.value)} />
          </label>
          <label>
            <span>Categoría</span>
            <select value={form.categoryId} onChange={(event) => updateField("categoryId", event.target.value)}>
              <option value="">Seleccionar</option>
              {(referenceData.categories || []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="span-2">
            <span>Descripción</span>
            <input value={form.description} onChange={(event) => updateField("description", event.target.value)} />
          </label>
          <label>
            <span>Visibilidad</span>
            <select value={form.visibility} onChange={(event) => updateField("visibility", event.target.value)}>
              {Object.entries(VISIBILITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Estado</span>
            <select value={form.status} onChange={(event) => updateField("status", event.target.value)}>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Equipo</span>
            <select value={form.teamId || ""} onChange={(event) => updateField("teamId", event.target.value)}>
              <option value="">Sin equipo</option>
              {(referenceData.teams || []).map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Proyecto</span>
            <select value={form.projectId || ""} onChange={(event) => updateField("projectId", event.target.value)}>
              <option value="">Sin proyecto</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
          <label className="span-2">
            <span>Etiquetas</span>
            <input value={tagText} onChange={(event) => setTagText(event.target.value)} />
          </label>
          <label className="span-2">
            <span>Enlaces relacionados</span>
            <textarea
              rows={2}
              value={linkText}
              onChange={(event) => setLinkText(event.target.value)}
              placeholder="Etiqueta|https://..."
            />
          </label>
          <label className="span-2">
            <span>Adjuntos externos</span>
            <textarea
              rows={2}
              value={attachmentText}
              onChange={(event) => setAttachmentText(event.target.value)}
              placeholder="Nombre de archivo|https://..."
            />
          </label>
        </div>

        <div className="editor-grid">
          <label>
            <span>Markdown</span>
            <textarea value={form.content} onChange={(event) => updateField("content", event.target.value)} />
          </label>
          <section className="preview-pane" aria-label="Vista previa markdown">
            <MarkdownPreview content={form.content} />
          </section>
        </div>

        <div className="form-actions">
          <button type="button" className="secondary-button" onClick={handleSuggestMetadata} disabled={metadataLoading}>
            <Sparkles size={16} />
            {metadataLoading ? "Sugiriendo" : "Sugerir metadatos"}
          </button>
          <div className="action-spacer" />
          <button type="button" className="secondary-button" onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" className="primary-button">
            <Save size={16} />
            Guardar
          </button>
        </div>
      </form>
    </div>
  );
}
