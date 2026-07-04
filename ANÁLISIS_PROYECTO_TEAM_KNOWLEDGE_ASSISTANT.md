# Análisis completo del proyecto Team Knowledge Assistant

---

## 1. Resumen General

**Tipo de aplicación:**  
Gestor de conocimiento colaborativo con asistente conversacional (tipo chatbot/IA).

**Tecnologías:**  
- Frontend: React, CSS, Vite
- Backend: Node.js, Express, Prisma ORM, Zod (validación)
- Base de datos: SQLite (configurable)
- Lógica de IA: Búsqueda avanzada/simulación de RAG simple

**Problema que resuelve:**  
Centraliza mejores prácticas, documentación interna y procedimientos operativos, permitiendo búsquedas y generación de conocimiento vía chat IA.

**Arquitectura:**  
- Frontend SPA React que se comunica solo con el backend vía API REST.
- Backend Express expone endpoints para CRUD, consulta avanzada, módulos tipo IA, opera sobre una base de datos relacional vía ORM.

---

## 2. Estructura del proyecto

| Carpeta/Archivo                  | Función principal                                               | Archivos relacionados                                                      | Importancia |
|-----------------------------------|----------------------------------------------------------------|----------------------------------------------------------------------------|-------------|
| client/index.html                 | HTML base; punto de entrada frontend                            | main.jsx, App.jsx, api.js, styles.css                                      | Alto        |
| client/src/main.jsx               | Monta el React App en "#root"                                   | App.jsx, estilos                                                           | Alto        |
| client/src/App.jsx                | Lógica principal de la SPA React                                | api.js, constants.js, componentes                                          | Alto        |
| client/src/api.js                 | Lógica de comunicación a backend (API REST)                     | App.jsx, componentes, server/index.js                                      | Alto        |
| client/src/constants.js           | Constantes, etiquetas y formateo                                | App.jsx, componentes, api.js                                               | Medio       |
| client/src/components/            | Componentes visuales reutilizables                              | App.jsx, api.js                                                            | Alto        |
| client/src/styles.css             | Estilos globales                                               | index.html, componentes                                                    | Bajo        |
| server/index.js                   | Servidor, API REST y lógica principal backend                   | prisma.js, aiAssistant.js, schema.prisma                                   | Alto        |
| server/aiAssistant.js             | Lógica de IA local/simulada: ranking RAG, sugerencias           | index.js, api.js                                                           | Alto        |
| server/prisma.js                  | Conexion ORM a base de datos                                    | index.js, schema.prisma                                                    | Alto        |
| prisma/schema.prisma              | Modelo de base de datos Prisma                                 | prisma.js, index.js, seed.js, migrations                                   | Alto        |
| prisma/seed.js, migrations/       | Datos/migraciones ejemplo o semillas                            | schema.prisma                                                              | Medio       |
| .env.example                      | Configuración entorno ejemplo                                  | index.js, prisma.js                                                        | Medio       |
| package.json, vite.config.js      | Configuración scripts y build                                  | Todos                                                                      | Alto        |
| README.md, mockups/               | Documentación y mockups UI                                    | Todos                                                                      | Bajo        |

---

## 3. Detalle de componentes principales frontend

- **App.jsx**: Componente raíz, maneja usuario, estados y monta la lógica de todo el flujo principal.
- **api.js**: Define funciones para llamar endpoints del backend para entradas, IA, usuarios, etc.
- **components/AssistantPanel.jsx**: Sidebar para interacción rápida con IA y generación vía notas.
- **components/ConversationalAgent.jsx**: Interfaz tipo chat con IA, permite crear borradores e interactuar con fuentes contextuales.
- **components/EntryForm.jsx**: Formulario para crear/editar entradas con validación y sugerencias de metadatos.
- **components/EntryDetail.jsx**: Vista de detalle: markdown, comentarios, adjuntos, historial y acciones.
- **components/EntryList.jsx**: Listado de entradas con acciones rápidas y filtros.
- **components/MarkdownPreview.jsx**: Renderiza texto markdown como HTML visual.

---

## 4. Detalle backend y modelos

- **server/index.js:** Core backend, define rutas REST API para toda la funcionalidad (CRUD, IA, favoritos, etc). Maneja permisos y lógica de dominio.
- **server/aiAssistant.js:** Motor tipo "RAG" simulado: puntúa entradas relevantes, responde con confianza, extrae contexto y sugiere metadatos/tags.
- **server/prisma.js:** Inicializa PrismaClient como ORM para el resto del backend.
- **prisma/schema.prisma:**  
  - Modelos: User, KnowledgeEntry, Team, Project, Category, Tag, Comment, ImprovementSuggestion, Favorite, Attachment, SemanticIndex, etc.
  - Relacionados entre sí (por ejemplo, KnowledgeEntry tiene autor, equipo, validaciones, comentarios, adjuntos, sugerencias, historial, favoritos, etc).

---

## 5. API y rutas principales
- **Bootstrap/data:** `GET /api/bootstrap`
- **Listado:** `GET /api/entries`
- **Detalle:** `GET /api/entries/:id`
- **Crear/editar/eliminar/duplicar entradas:** `POST / PUT / DELETE /api/entries/…`
- **Favoritos:** `POST/DELETE /api/entries/:id/favorite`
- **Comentarios/sugerencias:** `POST /api/entries/:id/comments` y `POST /api/entries/:id/suggestions`
- **IA:** `POST /api/ai/ask` (responde preguntas tipo chat); `POST /api/ai/draft-from-notes`; `POST /api/ai/suggest-metadata`

---

## 6. Flujo y relaciones

**Frontend** ⟷ **api.js** ⟷ **Express REST API (server/index.js)** ⟷ **Prisma ORM** ⟷ **SQLite**

- Las acciones de usuario en la SPA (crear, editar, preguntar, sugerir) llaman a la API REST.
- El backend valida, consulta o actualiza la base de datos y, cuando aplica, utiliza lógica de IA simple/local para dar respuesta enriquecida.
- Cambios importantes a la lógica de negocio: server/index.js y AI en server/aiAssistant.js.
- Cambios en el modelo de datos: prisma/schema.prisma (cuidado, requiere migraciones).

**Riesgos**:  
Modificar permisos o lógica central en backend puede dejar entradas inaccesibles o inconsistentes. Cambiar modelos requiere revisar queries/relaciones; ¡hacer migración controlada!

---

## 7. Guía práctica de modificación rápida

- **Cambiar una pantalla:** Usa `client/src/components/` y/o `client/src/App.jsx`
- **Cambiar estilos:** Modifica `client/src/styles.css`
- **Editar textos visibles:** Localiza en JSX de los componentes, especialmente App.jsx, Header, etc.
- **Agregar un botón/elemento visual:** Elige el componente principal, agrega JSX y lógica.
- **Cambiar llamada a API:** Edita o agrega funciones en `api.js`. Asegúrate que exista endpoint en backend.
- **Crear endpoint nuevo:** Define ruta en `server/index.js` y función asociada.
- **Modificar reglas de negocio:** Cambia la lógica central en server/index.js o IA en aiAssistant.js.
- **Modificar IA/auto-completado:** Toca server/aiAssistant.js.
- **Cambiar conexión a base de datos:** Actualiza .env / schema.prisma / prisma.js.
- **Agregar campo/modelo nuevo:** Añade en schema.prisma, migra BD, ajusta queries y frontend asociadas.
- **Errores de autenticación:** Revisar middleware de usuario en server/index.js.
- **Errores de conexión:** Revisa url/db config en .env, server/prisma.js.
- **Nueva funcionalidad:** Agrega componente o endpoint y enlaza con api.js y UI respectiva.

---

## 8. Preguntas pendientes (cómo auditar o mejorar)

- Si un archivo está vacío/minificado, debe revisarse manualmente.
- Si dependes de servicios externos, verifica cómo se configuran en .env o configuración.
- El IA es local y simulada: no hay integración con servicios tipo OpenAI por defecto.
- Si quieres migrar a otro tipo de BD, tendrás que recrear schema.prisma y migraciones.

---

**Este análisis puede copiarse, imprimirse o modificarse para documentación técnica, onboarding, o cambios estructurales en el proyecto.**
