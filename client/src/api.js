const API_BASE = "/api";
const USER_KEY = "team-knowledge-assistant:user-id";

let activeUserId = localStorage.getItem(USER_KEY) || "";

export function setActiveUserId(userId) {
  activeUserId = userId || "";
  if (activeUserId) {
    localStorage.setItem(USER_KEY, activeUserId);
  } else {
    localStorage.removeItem(USER_KEY);
  }
}

export function getActiveUserId() {
  return activeUserId;
}

function queryString(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, value);
    }
  });
  const result = search.toString();
  return result ? `?${result}` : "";
}

async function request(path, options = {}) {
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(activeUserId ? { "x-user-id": activeUserId } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  if (response.status === 204) return null;

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.error || "La solicitud no pudo completarse.";
    const error = new Error(message);
    error.details = payload.details;
    throw error;
  }

  return payload;
}

export const api = {
  bootstrap: () => request("/bootstrap"),
  listEntries: (params) => request(`/entries${queryString(params)}`),
  getEntry: (id) => request(`/entries/${id}`),
  createEntry: (payload) => request("/entries", { method: "POST", body: payload }),
  updateEntry: (id, payload) => request(`/entries/${id}`, { method: "PUT", body: payload }),
  deleteEntry: (id) => request(`/entries/${id}`, { method: "DELETE" }),
  duplicateEntry: (id) => request(`/entries/${id}/duplicate`, { method: "POST", body: {} }),
  setFavorite: (id, value) =>
    request(`/entries/${id}/favorite`, { method: value ? "POST" : "DELETE", body: value ? {} : undefined }),
  addComment: (id, content) => request(`/entries/${id}/comments`, { method: "POST", body: { content } }),
  addSuggestion: (id, payload) => request(`/entries/${id}/suggestions`, { method: "POST", body: payload }),
  askAi: (question) => request("/ai/ask", { method: "POST", body: { question } }),
  draftFromNotes: (notes) => request("/ai/draft-from-notes", { method: "POST", body: { notes } }),
  suggestMetadata: (payload) => request("/ai/suggest-metadata", { method: "POST", body: payload })
};
