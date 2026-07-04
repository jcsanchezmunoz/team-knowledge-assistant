const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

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

const categories = [
  ["SAP Build Process Automation", "#1f7a6d"],
  ["Excel", "#2f5f98"],
  ["Automatización", "#6b7f2a"],
  ["APIs e integraciones", "#8a5a13"],
  ["Troubleshooting", "#b54708"],
  ["Documentación técnica", "#475467"],
  ["Buenas prácticas", "#28715f"],
  ["Fragmentos de código", "#4f5f95"],
  ["Procesos internos", "#7755a3"],
  ["Lecciones aprendidas", "#94632d"],
  ["Plantillas", "#216e7a"],
  ["Requerimientos funcionales", "#9a3f52"],
  ["Casos de prueba", "#596b2f"]
];

async function reset() {
  await prisma.favorite.deleteMany();
  await prisma.semanticIndex.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.changeLog.deleteMany();
  await prisma.improvementSuggestion.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.knowledgeTag.deleteMany();
  await prisma.knowledgeEntry.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.category.deleteMany();
  await prisma.project.deleteMany();
  await prisma.teamMembership.deleteMany();
  await prisma.team.deleteMany();
  await prisma.user.deleteMany();
}

async function upsertTags(names) {
  const cleanNames = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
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

async function createEntry(data) {
  const tags = await upsertTags(data.tags);
  const entry = await prisma.knowledgeEntry.create({
    data: {
      title: data.title,
      description: data.description,
      content: data.content,
      visibility: data.visibility,
      status: data.status,
      relatedLinks: JSON.stringify(data.relatedLinks || []),
      authorId: data.authorId,
      teamId: data.teamId,
      projectId: data.projectId,
      categoryId: data.categoryId,
      validatedById: data.validatedById,
      validatedAt: data.validatedAt,
      tags: {
        create: tags.map((tag) => ({ tagId: tag.id }))
      },
      semanticIndex: {
        create: {
          model: "simulated-keyword-index",
          vector: JSON.stringify(tags.map((tag) => tag.name.toLowerCase()))
        }
      }
    }
  });

  await prisma.changeLog.create({
    data: {
      entryId: entry.id,
      actorId: data.authorId,
      action: "CREATED",
      field: "entry",
      after: "Entrada creada desde datos seed"
    }
  });

  if (data.validatedById) {
    await prisma.changeLog.create({
      data: {
        entryId: entry.id,
        actorId: data.validatedById,
        action: "VALIDATED",
        field: "status",
        before: EntryStatus.IN_REVIEW,
        after: data.status
      }
    });
  }

  return entry;
}

async function main() {
  await reset();

  const jean = await prisma.user.create({
    data: {
      name: "Jean Carlos Sanchez Muñoz",
      email: "jean.carlos@example.com",
      role: Role.ADMIN
    }
  });
  const maria = await prisma.user.create({
    data: {
      name: "María Torres",
      email: "maria.torres@example.com",
      role: Role.TEAM_LEAD
    }
  });
  const ana = await prisma.user.create({
    data: {
      name: "Ana Ruiz",
      email: "ana.ruiz@example.com",
      role: Role.CONTRIBUTOR
    }
  });
  const lector = await prisma.user.create({
    data: {
      name: "Lector Consultoría",
      email: "lector@example.com",
      role: Role.READER
    }
  });

  const team = await prisma.team.create({
    data: {
      name: "Automation & Process Excellence",
      description: "Repositorio de conocimiento técnico para automatización, Excel, SAP BPA e integraciones."
    }
  });

  for (const membership of [
    { userId: jean.id, teamId: team.id, role: "admin" },
    { userId: maria.id, teamId: team.id, role: "lead" },
    { userId: ana.id, teamId: team.id, role: "contributor" },
    { userId: lector.id, teamId: team.id, role: "reader" }
  ]) {
    await prisma.teamMembership.create({ data: membership });
  }

  const sapProject = await prisma.project.create({
    data: {
      name: "SAP BPA Excel Automation",
      description: "Automatizaciones de archivos Excel y procesos repetitivos con SAP Build Process Automation.",
      teamId: team.id
    }
  });
  const internalProject = await prisma.project.create({
    data: {
      name: "Repositorio técnico interno",
      description: "Buenas prácticas, troubleshooting y documentación reusable para consultoría.",
      teamId: team.id
    }
  });

  const categoryRecords = {};
  for (const [name, color] of categories) {
    categoryRecords[name] = await prisma.category.create({
      data: {
        name,
        color,
        description: `Categoría inicial para ${name}.`
      }
    });
  }

  const sample = await createEntry({
    title: "Obtener la última fila usada en Excel con SAP BPA",
    description:
      "Uso de Get UsedRange Row para detectar dinámicamente la última fila de datos al automatizar archivos Excel.",
    categoryId: categoryRecords["SAP Build Process Automation"].id,
    tags: ["SAP BPA", "Excel", "UsedRange", "última fila", "automatización"],
    content: `## Problema
Cuando una automatización de SAP Build Process Automation procesa archivos Excel, depender de números fijos de fila provoca errores cuando cambia la cantidad de registros.

## Solución
Para obtener siempre la última fila de datos en un Excel al trabajar con SAP Build Process Automation, se debe usar la función **Get UsedRange Row**. Esta función permite identificar el rango usado en la hoja y trabajar dinámicamente con la última fila disponible, evitando depender de números fijos de fila.

## Procedimiento
1. Abre el archivo Excel desde el flujo de automatización.
2. Selecciona la hoja objetivo.
3. Ejecuta la acción **Get UsedRange Row**.
4. Guarda el resultado en una variable, por ejemplo \`lastUsedRow\`.
5. Usa esa variable para iterar, validar o escribir datos sin hardcodear la fila final.

## Nota operativa
Valida que la hoja no tenga formatos residuales muy por debajo de los datos reales, porque Excel puede considerar esas celdas como parte del rango usado.`,
    authorId: jean.id,
    teamId: team.id,
    projectId: sapProject.id,
    visibility: Visibility.TEAM,
    status: EntryStatus.VALIDATED,
    validatedById: maria.id,
    validatedAt: new Date(),
    relatedLinks: [
      {
        label: "SAP Help Portal",
        url: "https://help.sap.com/"
      }
    ]
  });

  const troubleshooting = await createEntry({
    title: "Errores comunes al leer archivos Excel en automatizaciones",
    description:
      "Checklist para diagnosticar fallos de lectura de Excel en procesos automatizados.",
    categoryId: categoryRecords["Troubleshooting"].id,
    tags: ["Excel", "troubleshooting", "automatización", "archivos bloqueados"],
    content: `## Señales frecuentes
- El archivo está abierto por otro usuario o proceso.
- La ruta de red no está disponible.
- La hoja esperada cambió de nombre.
- Hay columnas vacías o encabezados duplicados.
- El rango usado contiene formatos residuales.

## Checklist
1. Confirmar permisos de lectura.
2. Validar que el archivo exista antes de abrirlo.
3. Verificar el nombre de la hoja.
4. Normalizar encabezados antes de mapear columnas.
5. Registrar el número de filas detectadas y la ruta procesada.`,
    authorId: ana.id,
    teamId: team.id,
    projectId: sapProject.id,
    visibility: Visibility.TEAM,
    status: EntryStatus.IN_REVIEW,
    relatedLinks: []
  });

  await createEntry({
    title: "Plantilla de decisión técnica para automatizaciones",
    description:
      "Formato breve para documentar decisiones, alternativas evaluadas y riesgos aceptados.",
    categoryId: categoryRecords["Plantillas"].id,
    tags: ["plantilla", "decisión técnica", "arquitectura", "riesgos"],
    content: `## Contexto
Describe el proceso, equipo afectado y objetivo de la automatización.

## Decisión
Resume la decisión tomada y el alcance.

## Alternativas evaluadas
- Alternativa A.
- Alternativa B.

## Riesgos y mitigaciones
Lista riesgos conocidos, controles y responsables.

## Criterio de revisión
Define cuándo se debe revisar o marcar como obsoleto.`,
    authorId: jean.id,
    teamId: team.id,
    projectId: internalProject.id,
    visibility: Visibility.PRIVATE,
    status: EntryStatus.DRAFT,
    relatedLinks: []
  });

  for (const comment of [
    {
      entryId: sample.id,
      authorId: maria.id,
      content: "Validado para flujos donde el rango real coincide con el rango usado de Excel."
    },
    {
      entryId: troubleshooting.id,
      authorId: jean.id,
      content: "Conviene agregar un ejemplo de log estándar para diagnósticos."
    }
  ]) {
    await prisma.comment.create({ data: comment });
  }

  await prisma.improvementSuggestion.create({
    data: {
      entryId: troubleshooting.id,
      authorId: maria.id,
      title: "Agregar validación de encabezados",
      description:
        "Incluir una sección con reglas para comparar encabezados esperados versus encabezados encontrados."
    }
  });

  await prisma.favorite.create({
    data: {
      entryId: sample.id,
      userId: jean.id
    }
  });

  console.log("Seed completado: usuarios, categorías, proyectos y entradas iniciales creados.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
