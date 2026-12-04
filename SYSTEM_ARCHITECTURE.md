# System Architecture

## 1. Architecture Overview

BHASHA AI is planned as a modular web application. The frontend communicates with a backend API. The backend coordinates language services, educational content generation and storage.

The architecture must not assume that every language provider supports every language or capability. A capability registry will determine which functions are available for each language.

## 2. High-Level Architecture

```text
                   Teacher / Student
                          |
                    Web Frontend
                       React
                          |
                    Backend API
                      FastAPI
                          |
        +-----------------+-------------------+
        |                 |                   |
 Language Service   Learning Content      User / Content
   Coordinator       Generation             Storage
        |                 |                   |
 Translation API     LLM / Prompting       Database
 Speech-to-Text       Lesson Builder       Saved Lessons
 Text-to-Speech       Worksheet Builder    Quiz Results
        |
 Language Capability Registry
        |
 Verified language + feature combinations
```

## 3. Main Components

### 3.1 Frontend
Proposed technology: React.js.

Responsibilities:
- Language and capability selection.
- Text translation interface.
- Audio recording and playback controls.
- Lesson and worksheet generation forms.
- Student quiz interface.
- Display service errors and unsupported language messages.

The frontend must not contain provider API keys.

### 3.2 Backend API
Proposed technology: Python with FastAPI.

Responsibilities:
- Validate requests.
- Coordinate translation and speech providers.
- Generate educational content.
- Apply prompt templates and output validation.
- Save and retrieve learning resources.
- Return consistent error responses.

### 3.3 Language Service Coordinator
A common interface should hide provider-specific implementation details.

Suggested operations:
- `translate_text(source_text, source_language, target_language)`
- `transcribe_audio(audio, language)`
- `synthesize_speech(text, language)`
- `get_language_capabilities(language_code)`

Provider adapters can be replaced without rewriting the frontend.

### 3.4 Language Capability Registry
Maintain configuration for each language and capability.

Example:

```json
{
  "language_code": "kn",
  "language_name": "Kannada",
  "capabilities": {
    "text_translation": "verified",
    "speech_to_text": "not_tested",
    "text_to_speech": "not_tested",
    "offline_content": "supported"
  }
}
```

The values above are illustrative only. Actual status must be set after testing.

Suggested capability states:
- `verified`
- `experimental`
- `not_tested`
- `unavailable`

A language should not be presented as fully supported merely because its name appears in the selector.

## 4. Translation Data Flow

```text
User enters source text
          |
Select source + target languages
          |
Frontend sends request to backend
          |
Backend checks language capability
          |
Translation provider / model
          |
Backend validates response
          |
Display source + translated text
          |
User reviews or flags translation
```

If the selected pair is unsupported, return a clear message and do not silently substitute another language.

## 5. Voice Translation Data Flow

```text
Microphone Input
       |
Speech-to-Text
       |
Recognised Source Transcript
       |
Text Translation
       |
Translated Text
       |
Text-to-Speech (if available)
       |
Audio Playback + Visible Transcript
```

The interface should retain the transcript so the user can identify recognition errors before relying on the translation.

## 6. Lesson Generation Flow

```text
Teacher selects:
- Topic
- Subject
- Learner level
- Source language
- Target language
          |
Backend builds structured prompt
          |
LLM generates lesson content
          |
Output validation
          |
Optional translation / bilingual formatting
          |
Teacher reviews and edits
          |
Save or present lesson
```

Generated content should use simple language and should be reviewed before classroom use.

## 7. Worksheet and Quiz Flow

```text
Teacher selects topic or lesson
          |
Backend creates age-appropriate questions
          |
Questions + answer key returned
          |
Teacher reviews content
          |
Worksheet export / student quiz
          |
Student answers
          |
Basic scoring and feedback
```

Do not treat generated answer keys as authoritative without review.

## 8. Proposed Technology Stack

| Layer | Proposed Technology | Notes |
|---|---|---|
| Frontend | React.js | Responsive web interface |
| Styling | Tailwind CSS | Rapid UI development |
| Backend | Python + FastAPI | API and orchestration |
| Text translation | Provider adapter / validated model | Select after language testing |
| Speech recognition | Speech-to-text provider or model | Per-language verification required |
| Speech generation | Text-to-speech provider or model | Per-language voice verification required |
| Lesson generation | LLM API | Use structured prompts and validation |
| Database | Supabase or Firebase | Choose one for the prototype |
| Offline saved content | Browser storage / service worker | Optional stretch goal |

The stack is a proposal, not a statement that integrations have already been implemented.

## 9. Suggested Project Structure

```text
bhasha-ai/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── config/
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── routes/
│   │   ├── services/
│   │   │   ├── translation/
│   │   │   ├── speech/
│   │   │   └── learning/
│   │   ├── language_registry/
│   │   ├── schemas/
│   │   └── config/
│   └── requirements.txt
├── data/
│   ├── language_samples/
│   └── reviewed_content/
├── docs/
│   ├── PRD.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── DEVELOPMENT_RULES.md
│   ├── DESIGN_SYSTEM.md
│   ├── PROJECT_TASK.md
│   └── PROJECT_MEMORY.md
└── README.md
```

## 10. Data and Storage

Potential stored records:
- Language capability configuration.
- Teacher-created lessons.
- Generated worksheets.
- Saved quizzes.
- Optional quiz results.

Avoid storing raw audio by default. If audio storage is added, document its purpose, retention period and consent requirements.

## 11. Security and Privacy

- Keep provider API keys on the backend.
- Validate uploaded audio and text inputs.
- Apply request-size and rate limits where practical.
- Do not expose student information in logs.
- Collect minimal personal information.
- Use secure transport for deployed services.
- Provide a clear notice before recording audio.

## 12. Failure Handling

The application should handle:
- Unsupported language pairs.
- Provider timeouts and rate limits.
- Speech recognition failures.
- Empty or invalid model responses.
- Network disconnection.
- Audio permission denial.

Return actionable messages and allow text-based workflows when speech services are unavailable.

## 13. Architecture Principles

1. Keep language capabilities configurable.
2. Separate provider integrations from application logic.
3. Make unsupported features visible.
4. Keep teacher review in the content workflow.
5. Prefer a working end-to-end prototype over many incomplete modules.

## 14. As-Built Implementation Notes (2026-11-22)

The proposal above was implemented with these concrete choices. Sections 1–13 are kept as the original design record.

| Architecture element | As built | Location |
|---|---|---|
| Frontend | React 18 + Vite + Tailwind CSS 4 (JavaScript) | `frontend/src/` |
| Backend | FastAPI; thin routes, logic in services | `backend/app/routes/api.py`, `backend/app/services/` |
| Language Capability Registry | JSON config + `require()` gate used by every service | `backend/app/language_registry/` |
| `translate_text` | LLM-based, server-side | `services/translation/service.py` |
| `transcribe_audio` / `synthesize_speech` | **Moved to the browser** (Web Speech API); no audio reaches the server | `frontend/src/services/speech.js` |
| LLM / prompting | Provider adapters: Anthropic, Gemini, OpenAI-compatible. Prompts in one module. JSON replies validated with Pydantic, one automatic retry | `services/llm/`, `services/learning/prompts.py` |
| Summariser | Extraction → paragraph-aware chunking (12k chars) → per-chunk notes (≤3 parallel) → final format | `services/documents/`, `services/summarizer/` |
| Database | **Browser IndexedDB** (saved materials, quiz results, translation flags). No server database | `frontend/src/services/db.js` |
| Offline | Service worker caches the app shell + `/api/languages` + `/api/catalogue`. POST (AI) calls are never cached | `frontend/public/sw.js` |
| Subject catalogue | Presets only; any custom subject/topic accepted | `backend/app/catalogue/catalogue.json` |

API endpoints: `GET /api/health`, `/api/languages`, `/api/catalogue`; `POST /api/translate`, `/api/lessons/generate`, `/api/lessons/refine`, `/api/lessons/translate`, `/api/content/translate`, `/api/worksheets/generate`, `/api/quizzes/generate`, `/api/flashcards/generate`, `/api/assistant/chat`, `/api/summarize/text`, `/api/summarize/document`, `/api/documents/extract`, `/api/export/docx`. Interactive docs at `/docs` when the backend runs.

All errors use `{"error": {"code", "message", "details"}}`. Safeguards: per-IP rate limit (30 AI requests/minute, configurable), text and upload size limits, page/character limits for documents, provider timeouts, magic-byte file-type checks. Request bodies are not logged.

### 14.1 3D Explore (added 2026-11-29)

- Frontend: `src/pages/Explore3D.jsx` (library, model explorer with hotspots/tour/quiz, shapes lab, `See3DLink`). `@google/model-viewer` is imported dynamically, so its ~1 MB chunk loads only on this page.
- Backend: `app/routes/models3d.py` (separate router), `app/models3d/` (catalogue + keyword search), `app/models3d/solids.py` (exact formulas, GLB built to the requested size with trimesh).
- Endpoints: `GET /api/models3d`, `GET /api/models3d/search?q=`, `GET /api/models3d/{id}`, `POST /api/models3d/{id}/translate`, `GET /api/models3d/solids/{shape}?…`, `GET /api/models3d/solids/{shape}/model.glb?…`.
- Offline: the service worker (cache version bhasha-v2) caches `/api/models3d/*` GETs network-first; model files are cached the first time they are viewed.

### 14.2 Changes from the December 2026 audit

- `app/services/text_safety.py`: random-tag `BEGIN/END` wrapping for untrusted text, the shared "treat as data" rule, and number checks that understand Devanagari, Kannada and Telugu digits.
- Translation: texts over 3,500 characters are translated in paragraph-sized parts; detected language codes are normalised; structured translations must keep the original's shape (`same_shape`).
- Providers: one retry for timeouts, connection errors, 429 and 5xx, honouring Retry-After up to 8 s.
- Uploads: extraction runs in a worker thread; DOCX unpacked size capped at 60 MB; OCR render capped at 4,000 px; Content-Length checked before reading bodies (2 MB for JSON).
- Assistant history is normalised to start with the user and alternate roles.
- Shapes-lab meshes are cached in memory (256 entries) and are no longer stored by the service worker (cache version `bhasha-v3`).
- `/api/content/translate` now uses a Pydantic model with the same JSON fields.
