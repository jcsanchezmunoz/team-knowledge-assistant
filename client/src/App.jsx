import { Bot, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { api, getActiveUserId, setActiveUserId } from "./api";
import { ConversationalAgent } from "./components/ConversationalAgent";
import { EntryForm } from "./components/EntryForm";
import { EMPTY_ENTRY, ROLE_LABELS } from "./constants";

export default function App() {
  const [referenceData, setReferenceData] = useState({
    users: [],
    teams: [],
    projects: [],
    categories: [],
    tags: [],
    stats: {}
  });
  const [currentUser, setCurrentUser] = useState(null);
  const [editorEntry, setEditorEntry] = useState(null);
  const [error, setError] = useState("");

  async function loadBootstrap() {
    setError("");
    const data = await api.bootstrap();
    if (!getActiveUserId()) setActiveUserId(data.currentUser.id);
    setCurrentUser(data.currentUser);
    setReferenceData({
      users: data.users,
      teams: data.teams,
      projects: data.projects,
      categories: data.categories,
      tags: data.tags,
      stats: data.stats
    });
  }

  useEffect(() => {
    loadBootstrap().catch((err) => setError(err.message));
  }, []);

  async function handleUserChange(userId) {
    setActiveUserId(userId);
    await loadBootstrap();
  }

  async function handleSubmitEntry(payload) {
    const saved = editorEntry?.id ? await api.updateEntry(editorEntry.id, payload) : await api.createEntry(payload);
    setEditorEntry(null);
    await loadBootstrap();
    return saved;
  }

  function baseDraft(overrides = {}) {
    return {
      ...EMPTY_ENTRY,
      categoryId: referenceData.categories[0]?.id || "",
      teamId: referenceData.teams[0]?.id || "",
      projectId: referenceData.projects[0]?.id || "",
      visibility: "TEAM",
      status: "DRAFT",
      ...overrides
    };
  }

  function openDraftFromAnswer({ question, answer }) {
    setEditorEntry(
      baseDraft({
        title: `Respuesta IA - ${question.slice(0, 68)}`,
        description: "Borrador creado desde una respuesta del asistente conversacional.",
        content: [
          "## Contexto",
          `Pregunta original: ${question}`,
          "",
          "## Respuesta sugerida",
          answer.answer,
          "",
          "## Fuentes relacionadas",
          ...(answer.sources || []).map((source) => `- ${source.title}`),
          "",
          "## Pendientes",
          "- Validar la respuesta con evidencia operativa.",
          "- Completar procedimiento y referencias si aplica."
        ].join("\n"),
        tags: ["IA", "Borrador"]
      })
    );
  }

  function openDraftFromEntry(entry) {
    const tags = Array.isArray(entry.tags)
      ? entry.tags.map((tag) => (typeof tag === "string" ? tag : tag?.name)).filter(Boolean)
      : [];

    setEditorEntry(
      baseDraft({
        title: `${entry.title || "Nueva entrada"} (borrador)`,
        description: entry.description || entry.excerpt || "Borrador creado desde un resultado relacionado.",
        content: entry.content || `## Contexto\n${entry.excerpt || ""}\n\n## Procedimiento\n1. `,
        categoryId: entry.categoryId || entry.category?.id || referenceData.categories[0]?.id || "",
        teamId: entry.teamId || entry.team?.id || referenceData.teams[0]?.id || "",
        projectId: entry.projectId || entry.project?.id || referenceData.projects[0]?.id || "",
        visibility: "PRIVATE",
        status: "DRAFT",
        tags,
        relatedLinks: Array.isArray(entry.relatedLinks) ? entry.relatedLinks : [],
        attachments: Array.isArray(entry.attachments) ? entry.attachments : []
      })
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-block">
          <Bot size={22} />
          <div>
            <h1>Team Knowledge Assistant</h1>
            <p>Agente conversacional de conocimiento</p>
          </div>
        </div>
        <div className="topbar-controls">
          <label className="user-select">
            <span>Usuario</span>
            <select value={currentUser?.id || ""} onChange={(event) => handleUserChange(event.target.value)}>
              {referenceData.users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} · {ROLE_LABELS[user.role]}
                </option>
              ))}
            </select>
          </label>
          <button className="primary-button" onClick={() => setEditorEntry(EMPTY_ENTRY)}>
            <Plus size={16} />
            Nueva entrada
          </button>
        </div>
      </header>

      {error ? <div className="global-error">{error}</div> : null}

      <ConversationalAgent
        onCreateDraftFromAnswer={openDraftFromAnswer}
        onCreateDraftFromEntry={openDraftFromEntry}
      />

      {editorEntry ? (
        <EntryForm
          entry={editorEntry}
          referenceData={referenceData}
          onCancel={() => setEditorEntry(null)}
          onSubmit={handleSubmitEntry}
        />
      ) : null}
    </div>
  );
}
