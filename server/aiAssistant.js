const STOPWORDS = new Set([
  "a",
  "al",
  "como",
  "con",
  "cual",
  "cuando",
  "de",
  "del",
  "el",
  "en",
  "es",
  "la",
  "las",
  "lo",
  "los",
  "para",
  "por",
  "que",
  "se",
  "si",
  "un",
  "una",
  "y"
]);

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function tokenize(value) {
  return normalizeText(value)
    .split(/[^a-z0-9]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));
}

function entrySearchText(entry) {
  const tags = (entry.tags || []).map((item) => item.tag?.name || item).join(" ");
  return [
    entry.title,
    entry.description,
    entry.content,
    entry.category?.name,
    entry.project?.name,
    tags
  ].join(" ");
}

function scoreEntry(entry, terms) {
  const title = normalizeText(entry.title);
  const description = normalizeText(entry.description);
  const content = normalizeText(entry.content);
  const tags = normalizeText((entry.tags || []).map((item) => item.tag?.name || item).join(" "));
  let score = 0;

  for (const term of terms) {
    if (title.includes(term)) score += 5;
    if (description.includes(term)) score += 3;
    if (tags.includes(term)) score += 4;
    if (content.includes(term)) score += 1;
  }

  return score;
}

function bestExcerpt(entry, terms) {
  const sentences = String(entry.content || "")
    .replace(/\r/g, "")
    .split(/[\n.!?]+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  const scored = sentences.map((sentence) => {
    const normalized = normalizeText(sentence);
    const hits = terms.filter((term) => normalized.includes(term)).length;
    return { sentence, hits };
  });

  scored.sort((a, b) => b.hits - a.hits);
  const excerpt = scored[0]?.sentence || entry.description || entry.title;
  return excerpt.length > 260 ? `${excerpt.slice(0, 257)}...` : excerpt;
}

function compactSummary(entry) {
  const firstParagraph = String(entry.content || "")
    .split(/\n\s*\n/)
    .map((part) => part.replace(/^#+\s*/, "").trim())
    .find((part) => part.length > 40);

  return firstParagraph || entry.description;
}

function answerQuestion(question, entries) {
  const terms = tokenize(question);
  const scored = entries
    .map((entry) => ({ entry, score: scoreEntry(entry, terms) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  if (scored.length === 0) {
    return {
      answer:
        "No encontré información suficiente en el repositorio para responder con confianza. Conviene crear o validar una entrada relacionada antes de usar esta respuesta operativamente.",
      confidence: 0.18,
      confidenceLabel: "Baja",
      sources: [],
      mode: "simulated-rag"
    };
  }

  const top = scored[0];
  const sources = scored.map(({ entry, score }) => ({
    entryId: entry.id,
    title: entry.title,
    author: entry.author?.name,
    updatedAt: entry.updatedAt,
    status: entry.status,
    category: entry.category?.name,
    confidenceScore: score,
    excerpt: bestExcerpt(entry, terms)
  }));

  const confidence = Math.min(0.94, 0.42 + top.score / 35 + scored.length * 0.04);
  const answer = [
    `Con base en el conocimiento almacenado, la mejor referencia es "${top.entry.title}".`,
    compactSummary(top.entry),
    scored.length > 1
      ? `También encontré ${scored.length - 1} entrada(s) relacionada(s) para contrastar el contexto.`
      : "No encontré otras entradas con coincidencia fuerte para contrastar."
  ].join(" ");

  return {
    answer,
    confidence: Number(confidence.toFixed(2)),
    confidenceLabel: confidence > 0.72 ? "Alta" : confidence > 0.45 ? "Media" : "Baja",
    sources,
    mode: "simulated-rag"
  };
}

function suggestMetadata({ title = "", notes = "", categories = [] }) {
  const text = normalizeText(`${title} ${notes}`);
  const category = categories.find((item) => text.includes(normalizeText(item.name))) || categories[0];
  const tags = tokenize(`${title} ${notes}`)
    .slice(0, 8)
    .map((token) => token.replace(/^\w/, (letter) => letter.toUpperCase()));

  return {
    categoryId: category?.id,
    categoryName: category?.name,
    tags: [...new Set(tags)]
  };
}

function draftFromNotes({ notes = "", currentUserName = "Usuario" }) {
  const firstLine = notes.split(/\n/).map((line) => line.trim()).find(Boolean);
  return {
    title: firstLine ? firstLine.slice(0, 90) : "Nueva entrada desde notas",
    description: "Entrada generada como borrador a partir de notas desordenadas.",
    content: `## Contexto\n${notes.trim() || "Describe aquí el contexto."}\n\n## Procedimiento\n1. Revisar las notas originales.\n2. Ordenar los pasos confirmados.\n3. Validar la solución con el equipo.\n\n## Pendientes\n- Completar evidencia y referencias.\n- Solicitar revisión técnica.\n\n_Generado como borrador por ${currentUserName}._`
  };
}

module.exports = {
  answerQuestion,
  draftFromNotes,
  entrySearchText,
  suggestMetadata,
  tokenize
};
