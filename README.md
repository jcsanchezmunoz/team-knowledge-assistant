# Team Knowledge Assistant

Aplicación web full-stack para guardar, organizar, buscar y reutilizar conocimiento técnico personal y de equipo. El MVP está orientado a entornos de consultoría tecnológica con automatizaciones, SAP Build Process Automation, Excel, troubleshooting, integraciones y documentación interna.

## Arquitectura

- **Frontend:** React 18 + Vite, con una interfaz tipo dashboard operativa.
- **Backend:** Node.js + Express, exponiendo API REST bajo `/api`.
- **Persistencia:** SQLite local mediante Prisma ORM.
- **Autenticación MVP:** selector de usuario simulado; el frontend envía `x-user-id`.
- **IA MVP:** módulo RAG simulado que responde solo con entradas guardadas y devuelve fuentes, autor, fecha y confianza.
- **Evolución prevista:** cambiar SQLite por PostgreSQL, añadir autenticación corporativa, embeddings reales y almacenamiento de adjuntos.

## MVP incluido

- Login simulado por usuario.
- Espacio personal, equipo y vista total.
- CRUD de entradas de conocimiento.
- Categorías iniciales y etiquetas.
- Búsqueda por texto en título, descripción, contenido y etiquetas.
- Filtros por categoría, etiqueta, autor, proyecto, estado y favoritos.
- Página/panel de detalle con markdown, metadatos, enlaces, adjuntos externos, comentarios, sugerencias e historial.
- Favoritos por usuario.
- Duplicado de entradas para crear variantes.
- Flujo de estado: borrador, en revisión, validado y obsoleto.
- Roles básicos: administrador, líder, colaborador y lector.
- Dato seed: "Obtener la última fila usada en Excel con SAP BPA".
- Estructura `SemanticIndex` preparada para embeddings.

## Entidades principales

- `User`
- `Team`
- `TeamMembership`
- `Project`
- `Category`
- `Tag`
- `KnowledgeEntry`
- `KnowledgeTag`
- `Comment`
- `ImprovementSuggestion`
- `ChangeLog`
- `Favorite`
- `Attachment`
- `SemanticIndex`

## Requisitos

- Node.js 16.x o superior.
- npm 8.x o superior.

## Instalación y ejecución

```bash
npm install
copy .env.example .env
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

En Windows PowerShell también puedes copiar el `.env` con:

```powershell
Copy-Item .env.example .env
```

> Nota para carpetas sincronizadas con OneDrive: SQLite puede dejar archivos journal bloqueados en rutas sincronizadas. Si ocurre un error `disk I/O error`, usa una ruta local fuera de OneDrive en `.env`, por ejemplo:
>
> ```env
> DATABASE_URL="file:C:/Users/TU_USUARIO/AppData/Local/Temp/team-knowledge-assistant/dev.db"
> ```
>
> La `.env` local de este proyecto ya quedó configurada con esa estrategia.

La aplicación queda disponible en:

- Frontend en desarrollo: <http://127.0.0.1:5173>
- Frontend compilado con `npm run start`: <http://127.0.0.1:4000>
- API: <http://127.0.0.1:4000/api/health>

## Scripts útiles

```bash
npm run dev          # API y frontend en modo desarrollo
npm run build        # compila el frontend
npm run start        # sirve API y frontend compilado si existe dist/
npm run db:migrate   # crea/aplica migración local SQL versionada
npm run db:migrate:prisma # migración Prisma estándar para entornos donde funcione el engine
npm run db:seed      # carga datos iniciales
npm run db:studio    # abre Prisma Studio
```

## Decisiones de diseño

- Se eligió un monolito full-stack simple para reducir fricción local y facilitar evolución.
- Prisma mantiene el modelo relacional claro y portable a PostgreSQL.
- El selector de usuario permite probar permisos sin integrar todavía SSO/OAuth.
- La IA está simulada con scoring por palabras clave para evitar respuestas inventadas; si no hay fuentes, lo indica explícitamente.
- Los adjuntos se modelan como metadatos externos en el MVP. La subida real queda lista para integrarse con almacenamiento de objetos.

## Segunda fase sugerida

- Autenticación corporativa real y autorización por equipo/proyecto.
- PostgreSQL con full-text search e índices trigram.
- Embeddings reales por entrada y búsqueda semántica vectorial.
- Integración con API de IA para resumen, clasificación, deduplicación y detección de obsolescencia.
- Carga real de archivos adjuntos y extracción de texto.
- Workflow de revisión con notificaciones y aprobaciones.
- Auditoría avanzada, soft delete y versionado de contenido markdown.
