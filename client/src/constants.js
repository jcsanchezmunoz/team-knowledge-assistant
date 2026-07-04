export const STATUS_LABELS = {
  DRAFT: "Borrador",
  IN_REVIEW: "En revisión",
  VALIDATED: "Validado",
  OBSOLETE: "Obsoleto"
};

export const VISIBILITY_LABELS = {
  PRIVATE: "Privado",
  TEAM: "Equipo",
  INTERNAL_PUBLIC: "Público interno"
};

export const ROLE_LABELS = {
  ADMIN: "Administrador",
  TEAM_LEAD: "Líder",
  CONTRIBUTOR: "Colaborador",
  READER: "Lector"
};

export const EMPTY_ENTRY = {
  title: "",
  description: "",
  categoryId: "",
  tags: [],
  teamId: "",
  projectId: "",
  visibility: "TEAM",
  status: "DRAFT",
  content: "## Contexto\n\n## Solución\n\n## Procedimiento\n1. \n\n## Referencias\n",
  relatedLinks: [],
  attachments: []
};

export function formatDate(value) {
  if (!value) return "Sin fecha";
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}
