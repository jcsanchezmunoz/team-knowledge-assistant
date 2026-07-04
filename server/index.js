require("dotenv").config();

const fs = require("fs");
const path = require("path");
const cors = require("cors");
const express = require("express");
const morgan = require("morgan");
const { z } = require("zod");
const prisma = require("./prisma");
const { answerQuestion, draftFromNotes, suggestMetadata } = require("./aiAssistant");

const app = express();
const port = Number(process.env.PORT || 4000);
const clientOrigin = process.env.CLIENT_ORIGIN || "http://127.0.0.1:5173";

const Role = {
  ADMIN: "ADMIN",
  TEAM_LEAD: "TEAM_LEAD",
  CONTRIBUTOR: "CONTRIBUTOR",
  READER: "READER"
};

const Visibility = {
  PRIVATE: "PRIVATE",
  TEAM: "TEAM",
  INTERNAL_PUBLIC: "INTERNAL_PUBLIC"
};

const EntryStatus = {
  DRAFT: "DRAFT",
  IN_REVIEW: "IN_REVIEW",
  VALIDATED: "VALIDATED",
  OBSOLETE: "OBSOLETE"
};

app.use(cors({ origin: clientOrigin, credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));

const listEntryInclude = {
  author: { select: { id: true, name: true, email: true, role: true } },
  validator: { select: { id: true, name: true, email: true, role: true } },
  category: true,
  team: true,
  project: true,
  tags: { include: { tag: true } },
  favorites: true,
  _count: { select: { comments: true, suggestions: true, favorites: true } }
};

const detailEntryInclude = {
  ...listEntryInclude,
  comments: {
    include: { author: { select: { id: true, name: true, email: true, role: true } } },
    orderBy: { createdAt: "asc" }
  },
  suggestions: {
    include: { author: { select: { id: true, name: true, email: true, role: true } } },
    orderBy: { createdAt: "desc" }
  },
  changeLogs: {
    include: { actor: { select: { id: true, name: true, email: true, role: true } } },
    orderBy: { createdAt: "desc" }
  },
  attachments: true
};

const entrySchema = z.object({
  title: z.string().trim().min(3, "El título debe tener al menos 3 caracteres."),
  description: z.string().trim().min(5, "La descripción debe tener al menos 5 caracteres."),
  content: z.string().trim().min(10, "El contenido markdown debe tener al menos 10 caracteres."),
  categoryId: z.string().min(1),
  teamId: z.string().nullable().optional(),
  projectId: z.string().nullable().optional(),
  visibility: z.enum(Object.values(Visibility)).default(Visibility.TEAM),
  status: z.enum(Object.values(EntryStatus)).default(EntryStatus.DRAFT),
  tags: z.array(z.string()).default([]),
  relatedLinks: z
    .array(z.object({ label: z.string().trim().min(1), url: z.string().trim().min(1) }))
    .default([]),
  attachments: z
    .array(
      z.object({
        fileName: z.string().trim().min(1),
        url: z.string().trim().min(1),
        mimeType: z.string().optional().nullable(),
        sizeBytes: z.number().int().optional().nullable()
      })
    )
    .default([])
});

function parseJson(value, fallback) {
  try {
    return JSON.parse(value || "");
  } catch {
    return fallback;
  }
}

function serializeEntry(entry, currentUserId) {
  return {
    ...entry,
    tags: (entry.tags || []).map((item) => item.tag.name),
    relatedLinks: parseJson(entry.relatedLinks, []),
    isFavorite: (entry.favorites || []).some((favorite) => favorite.userId === currentUserId),
    favoriteCount: entry._count?.favorites ?? entry.favorites?.length ?? 0,
    commentCount: entry._count?.comments ?? entry.comments?.length ?? 0,
    suggestionCount: entry._count?.suggestions ?? entry.suggestions?.length ?? 0
  };
}

async function resolveCurrentUser(req, res, next) {
  try {
    const requestedUserId = req.header("x-user-id");
    const user = requestedUserId
      ? await prisma.user.findUnique({ where: { id: requestedUserId } })
      : await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });

    if (!user) {
      return res.status(401).json({ error: "No hay usuarios creados. Ejecuta npm run db:seed." });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function accessWhere(user, space = "all") {
  if (space === "personal") {
    return { authorId: user.id, visibility: Visibility.PRIVATE };
  }

  if (space === "team") {
    return { visibility: { in: [Visibility.TEAM, Visibility.INTERNAL_PUBLIC] } };
  }

  return {
    OR: [
      { authorId: user.id },
      { visibility: { in: [Visibility.TEAM, Visibility.INTERNAL_PUBLIC] } }
    ]
  };
}

function canWrite(user) {
  return user.role !== Role.READER;
}

function canEdit(user, entry) {
  return (
    user.role === Role.ADMIN ||
    (user.role === Role.TEAM_LEAD && entry.visibility !== Visibility.PRIVATE) ||
    entry.authorId === user.id
  );
}

function canValidate(user) {
  return user.role === Role.ADMIN || user.role === Role.TEAM_LEAD;
}

async function upsertTags(names) {
  const cleanNames = [...new Set((names || []).map((name) => name.trim()).filter(Boolean))];
  const tags = [];

  for (const name of cleanNames) {
    tags.push(
      await prisma.tag.upsert({
        where: { name },
        update: {},
        create: { name }
      })
    );
  }

  return tags;
}

function buildFilterWhere(query, user) {
  const where = { AND: [accessWhere(user, query.space)] };

  if (query.categoryId) where.AND.push({ categoryId: query.categoryId });
  if (query.authorId) where.AND.push({ authorId: query.authorId });
  if (query.projectId) where.AND.push({ projectId: query.projectId });
  if (query.status) where.AND.push({ status: query.status });
  if (query.visibility) where.AND.push({ visibility: query.visibility });
  if (query.favorite === "true") where.AND.push({ favorites: { some: { userId: user.id } } });
  if (query.tag) {
    where.AND.push({
      tags: {
        some: { tag: { name: { contains: query.tag } } }
      }
    });
  }
  if (query.from) where.AND.push({ createdAt: { gte: new Date(query.from) } });
  if (query.to) where.AND.push({ createdAt: { lte: new Date(query.to) } });

  if (query.q) {
    where.AND.push({
      OR: [
        { title: { contains: query.q } },
        { description: { contains: query.q } },
        { content: { contains: query.q } },
        { tags: { some: { tag: { name: { contains: query.q } } } } }
      ]
    });
  }

  return where;
}

async function findAccessibleEntry(id, user, include = detailEntryInclude) {
  const query = {
    where: {
      id,
      AND: [accessWhere(user, "all")]
    }
  };

  if (include && Object.keys(include).length > 0) {
    query.include = include;
  }

  const entry = await prisma.knowledgeEntry.findFirst(query);

  return entry;
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "Team Knowledge Assistant" });
});

app.use("/api", resolveCurrentUser);

app.get("/api/bootstrap", async (req, res, next) => {
  try {
    const [users, teams, projects, categories, tags, totalEntries, validatedEntries, draftEntries] =
      await Promise.all([
        prisma.user.findMany({ orderBy: { name: "asc" } }),
        prisma.team.findMany({ orderBy: { name: "asc" } }),
        prisma.project.findMany({ orderBy: { name: "asc" } }),
        prisma.category.findMany({ orderBy: { name: "asc" } }),
        prisma.tag.findMany({ orderBy: { name: "asc" } }),
        prisma.knowledgeEntry.count({ where: accessWhere(req.user, "all") }),
        prisma.knowledgeEntry.count({
          where: { AND: [accessWhere(req.user, "all"), { status: EntryStatus.VALIDATED }] }
        }),
        prisma.knowledgeEntry.count({
          where: { AND: [accessWhere(req.user, "all"), { status: EntryStatus.DRAFT }] }
        })
      ]);

    res.json({
      currentUser: req.user,
      users,
      teams,
      projects,
      categories,
      tags,
      stats: { totalEntries, validatedEntries, draftEntries }
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/entries", async (req, res, next) => {
  try {
    const entries = await prisma.knowledgeEntry.findMany({
      where: buildFilterWhere(req.query, req.user),
      include: listEntryInclude,
      orderBy: { updatedAt: "desc" },
      take: 100
    });

    res.json(entries.map((entry) => serializeEntry(entry, req.user.id)));
  } catch (error) {
    next(error);
  }
});

app.post("/api/entries", async (req, res, next) => {
  try {
    if (!canWrite(req.user)) {
      return res.status(403).json({ error: "El rol lector no puede crear entradas." });
    }

    const parsed = entrySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Datos inválidos.", details: parsed.error.flatten() });
    }

    const data = parsed.data;
    if (data.status === EntryStatus.VALIDATED && !canValidate(req.user)) {
      return res.status(403).json({ error: "Solo administradores o líderes pueden validar entradas." });
    }

    const tags = await upsertTags(data.tags);
    const entry = await prisma.knowledgeEntry.create({
      data: {
        title: data.title,
        description: data.description,
        content: data.content,
        categoryId: data.categoryId,
        teamId: data.visibility === Visibility.PRIVATE ? null : data.teamId,
        projectId: data.projectId,
        visibility: data.visibility,
        status: data.status,
        relatedLinks: JSON.stringify(data.relatedLinks),
        authorId: req.user.id,
        validatedById: data.status === EntryStatus.VALIDATED ? req.user.id : null,
        validatedAt: data.status === EntryStatus.VALIDATED ? new Date() : null,
        tags: { create: tags.map((tag) => ({ tagId: tag.id })) },
        attachments: { create: data.attachments },
        semanticIndex: {
          create: {
            model: "simulated-keyword-index",
            vector: JSON.stringify(tags.map((tag) => tag.name.toLowerCase()))
          }
        },
        changeLogs: {
          create: {
            actorId: req.user.id,
            action: "CREATED",
            field: "entry",
            after: "Entrada creada desde la aplicación"
          }
        }
      },
      include: detailEntryInclude
    });

    res.status(201).json(serializeEntry(entry, req.user.id));
  } catch (error) {
    next(error);
  }
});

app.get("/api/entries/:id", async (req, res, next) => {
  try {
    const entry = await findAccessibleEntry(req.params.id, req.user);
    if (!entry) return res.status(404).json({ error: "Entrada no encontrada." });
    res.json(serializeEntry(entry, req.user.id));
  } catch (error) {
    next(error);
  }
});

app.put("/api/entries/:id", async (req, res, next) => {
  try {
    const existing = await findAccessibleEntry(req.params.id, req.user, { tags: { include: { tag: true } } });
    if (!existing) return res.status(404).json({ error: "Entrada no encontrada." });
    if (!canEdit(req.user, existing)) return res.status(403).json({ error: "No tienes permisos para editar esta entrada." });

    const parsed = entrySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Datos inválidos.", details: parsed.error.flatten() });
    }

    const data = parsed.data;
    if (data.status === EntryStatus.VALIDATED && existing.status !== EntryStatus.VALIDATED && !canValidate(req.user)) {
      return res.status(403).json({ error: "Solo administradores o líderes pueden validar entradas." });
    }

    const tags = await upsertTags(data.tags);
    const updated = await prisma.knowledgeEntry.update({
      where: { id: existing.id },
      data: {
        title: data.title,
        description: data.description,
        content: data.content,
        categoryId: data.categoryId,
        teamId: data.visibility === Visibility.PRIVATE ? null : data.teamId,
        projectId: data.projectId,
        visibility: data.visibility,
        status: data.status,
        relatedLinks: JSON.stringify(data.relatedLinks),
        validatedById: data.status === EntryStatus.VALIDATED ? req.user.id : null,
        validatedAt: data.status === EntryStatus.VALIDATED ? new Date() : null,
        tags: {
          deleteMany: {},
          create: tags.map((tag) => ({ tagId: tag.id }))
        },
        attachments: {
          deleteMany: {},
          create: data.attachments
        },
        semanticIndex: {
          upsert: {
            update: { vector: JSON.stringify(tags.map((tag) => tag.name.toLowerCase())) },
            create: {
              model: "simulated-keyword-index",
              vector: JSON.stringify(tags.map((tag) => tag.name.toLowerCase()))
            }
          }
        },
        changeLogs: {
          create: {
            actorId: req.user.id,
            action: "UPDATED",
            field: "entry",
            before: JSON.stringify({
              title: existing.title,
              status: existing.status,
              tags: existing.tags.map((item) => item.tag.name)
            }),
            after: JSON.stringify({ title: data.title, status: data.status, tags: data.tags })
          }
        }
      },
      include: detailEntryInclude
    });

    res.json(serializeEntry(updated, req.user.id));
  } catch (error) {
    next(error);
  }
});

app.delete("/api/entries/:id", async (req, res, next) => {
  try {
    const entry = await findAccessibleEntry(req.params.id, req.user, {});
    if (!entry) return res.status(404).json({ error: "Entrada no encontrada." });
    if (req.user.role !== Role.ADMIN && entry.authorId !== req.user.id) {
      return res.status(403).json({ error: "Solo el autor o un administrador puede eliminar la entrada." });
    }

    await prisma.knowledgeEntry.delete({ where: { id: entry.id } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

app.post("/api/entries/:id/duplicate", async (req, res, next) => {
  try {
    if (!canWrite(req.user)) {
      return res.status(403).json({ error: "El rol lector no puede duplicar entradas." });
    }

    const source = await findAccessibleEntry(req.params.id, req.user, detailEntryInclude);
    if (!source) return res.status(404).json({ error: "Entrada no encontrada." });

    const tags = await upsertTags(source.tags.map((item) => item.tag.name));
    const duplicated = await prisma.knowledgeEntry.create({
      data: {
        title: `${source.title} (variante)`,
        description: source.description,
        content: source.content,
        categoryId: source.categoryId,
        teamId: source.teamId,
        projectId: source.projectId,
        visibility: source.visibility,
        status: EntryStatus.DRAFT,
        relatedLinks: source.relatedLinks,
        authorId: req.user.id,
        tags: { create: tags.map((tag) => ({ tagId: tag.id })) },
        attachments: {
          create: source.attachments.map((attachment) => ({
            fileName: attachment.fileName,
            url: attachment.url,
            mimeType: attachment.mimeType,
            sizeBytes: attachment.sizeBytes
          }))
        },
        semanticIndex: {
          create: {
            model: "simulated-keyword-index",
            vector: JSON.stringify(tags.map((tag) => tag.name.toLowerCase()))
          }
        },
        changeLogs: {
          create: {
            actorId: req.user.id,
            action: "DUPLICATED",
            field: "sourceEntryId",
            after: source.id
          }
        }
      },
      include: detailEntryInclude
    });

    res.status(201).json(serializeEntry(duplicated, req.user.id));
  } catch (error) {
    next(error);
  }
});

app.post("/api/entries/:id/favorite", async (req, res, next) => {
  try {
    const entry = await findAccessibleEntry(req.params.id, req.user, {});
    if (!entry) return res.status(404).json({ error: "Entrada no encontrada." });

    await prisma.favorite.upsert({
      where: { userId_entryId: { userId: req.user.id, entryId: entry.id } },
      update: {},
      create: { userId: req.user.id, entryId: entry.id }
    });

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

app.delete("/api/entries/:id/favorite", async (req, res, next) => {
  try {
    await prisma.favorite.deleteMany({
      where: { userId: req.user.id, entryId: req.params.id }
    });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

app.post("/api/entries/:id/comments", async (req, res, next) => {
  try {
    if (!canWrite(req.user)) return res.status(403).json({ error: "El rol lector no puede comentar." });
    const entry = await findAccessibleEntry(req.params.id, req.user, {});
    if (!entry) return res.status(404).json({ error: "Entrada no encontrada." });

    const content = String(req.body.content || "").trim();
    if (content.length < 2) return res.status(400).json({ error: "El comentario no puede estar vacío." });

    const comment = await prisma.comment.create({
      data: { entryId: entry.id, authorId: req.user.id, content },
      include: { author: { select: { id: true, name: true, email: true, role: true } } }
    });

    res.status(201).json(comment);
  } catch (error) {
    next(error);
  }
});

app.post("/api/entries/:id/suggestions", async (req, res, next) => {
  try {
    if (!canWrite(req.user)) return res.status(403).json({ error: "El rol lector no puede sugerir mejoras." });
    const entry = await findAccessibleEntry(req.params.id, req.user, {});
    if (!entry) return res.status(404).json({ error: "Entrada no encontrada." });

    const title = String(req.body.title || "").trim();
    const description = String(req.body.description || "").trim();
    if (title.length < 3 || description.length < 5) {
      return res.status(400).json({ error: "La sugerencia requiere título y descripción." });
    }

    const suggestion = await prisma.improvementSuggestion.create({
      data: { entryId: entry.id, authorId: req.user.id, title, description },
      include: { author: { select: { id: true, name: true, email: true, role: true } } }
    });

    res.status(201).json(suggestion);
  } catch (error) {
    next(error);
  }
});

app.post("/api/ai/ask", async (req, res, next) => {
  try {
    const question = String(req.body.question || "").trim();
    if (question.length < 5) return res.status(400).json({ error: "Escribe una pregunta más específica." });

    const entries = await prisma.knowledgeEntry.findMany({
      where: accessWhere(req.user, "all"),
      include: listEntryInclude,
      orderBy: { updatedAt: "desc" },
      take: 200
    });

    res.json(answerQuestion(question, entries));
  } catch (error) {
    next(error);
  }
});

app.post("/api/ai/draft-from-notes", async (req, res, next) => {
  try {
    if (!canWrite(req.user)) return res.status(403).json({ error: "El rol lector no puede generar borradores." });
    res.json(draftFromNotes({ notes: req.body.notes, currentUserName: req.user.name }));
  } catch (error) {
    next(error);
  }
});

app.post("/api/ai/suggest-metadata", async (req, res, next) => {
  try {
    const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });
    res.json(suggestMetadata({ title: req.body.title, notes: req.body.content, categories }));
  } catch (error) {
    next(error);
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Error interno del servidor.", details: err.message });
});

const distPath = path.join(__dirname, "..", "dist");
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

app.listen(port, () => {
  console.log(`Team Knowledge Assistant API escuchando en http://127.0.0.1:${port}`);
});
