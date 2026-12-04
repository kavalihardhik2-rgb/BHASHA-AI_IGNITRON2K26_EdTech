# BHASHA AI — Single Server Migration Plan

## Implemented Status (December 3, 2026)

The initial one-process migration is implemented and smoke-tested. The actual entry point is
`backend/phase2_education/app/unified_main.py` rather than a second copy of the existing services under
`backend/app/`. It reuses the established Education FastAPI app, includes the Translation router under
`/api/translation` and at its legacy paths, and dispatches Education-to-Translation calls directly in-process.
Run `uvicorn app.unified_main:app --reload --port 8000` from `backend/phase2_education`.

The frontend defaults to same-origin URLs; Vite proxies `/api` to port 8000. Provider variables belong in
`backend/.env` (see `backend/.env.example`). Legacy phase-specific entry points remain available for compatibility,
but are not part of the one-server startup.

The original target plan below includes aspirational features that have not been implemented by this wiring change
(for example persistent gamification, assignments, runtime provider switching, and new chemistry modules). See
`IMPLEMENTATION_AUDIT.md` for feature classifications.

## 1. Objective

Run translation, education and shared functionality inside **one FastAPI process** on port `8000` by default, using internal service calls instead of HTTP between modules. The existing phase folders remain as code organization; the unified entry point is in the Education package to avoid duplicating or moving existing modules.

---

## 2. Target Backend Layout

```text
backend/
├── app/
│   ├── main.py                      # Central FastAPI app, lifespan, middleware, static SPA mount
│   ├── core/
│   │   ├── config.py                # Unified Settings + .env loader
│   │   ├── database.py              # Unified SQLite connection, schema & migrations
│   │   ├── security.py              # Password hashing, session cookies, CSRF, lockout, auth deps
│   │   ├── logging.py               # Request logging & error response helpers
│   │   └── exceptions.py            # AppError hierarchy
│   ├── ai/
│   │   ├── provider_manager.py      # Provider selection, JSON extraction, retries, usage stats
│   │   ├── anthropic_provider.py    # Anthropic Messages adapter
│   │   ├── gemini_provider.py       # Google Gemini adapter
│   │   ├── openai_provider.py       # OpenAI-compatible / Ollama / Groq adapter
│   │   └── provider_health.py       # Probe cache (keyed by provider+model) & runtime status
│   ├── shared/
│   │   ├── language_registry.py     # 24-language capability matrix (languages.json)
│   │   ├── text_validation.py       # Prompt-injection fencing, chunking, structural shape checks
│   │   └── common_schemas.py        # Difficulty, LearningContext, AIMeta
│   └── modules/
│       ├── translation/             # Text/structured translation, detection, glossary, guardian, feedback
│       ├── education/               # Shared educational prompts, catalogue, languages, docx export
│       ├── assistant/               # Learning assistant chat
│       ├── summarizer/              # Text & PDF/DOCX/TXT extraction + map-reduce summariser
│       ├── worksheets/              # Worksheet generator
│       ├── quizzes/                 # Quiz generator
│       ├── flashcards/              # Flashcard generator
│       ├── stem/                    # STEM topics, NCERT links, question bank & procedural generators
│       ├── models3d/                # 8 GLB models, 6 trimesh solids, discover/match/quiz challenges
│       ├── chemistry/               # Equation balancer, 118 elements, formula solver, molecule builder
│       ├── simulations/             # 19 deterministic science & maths simulations
│       ├── village/                 # Science in My Village topics, checks & 5 calculators
│       ├── accounts/                # Register, login, sessions, password, delete, progress
│       ├── classroom/               # Multi-class management, join codes, teacher assignments & detail
│       └── gamification/            # XP, levels, streaks, badges, unlockable companions
├── tests/                           # Unified pytest suite
├── tools/                           # build_models.py, live_eval.py, live_check_stem.py
├── data/                            # bhasha.db, feedback.jsonl
├── requirements.txt
├── .env
└── .env.example
```

---

## 3. Route Consolidation & Backward Compatibility

All modules register with `backend/app/main.py` using logical `/api/<module>/*` prefixes while retaining legacy aliases so existing clients and tests continue working seamlessly:

| Module | Primary Unified Routes | Backward-Compatible Aliases |
|---|---|---|
| **System / AI** | `GET /api/health`, `GET /api/capabilities`, `GET /api/ai/status`, `POST /api/ai/probe`, `GET /api/education/catalogue`, `GET /api/education/languages` | `GET /health`, `GET /capabilities`, `GET /api/catalogue`, `GET /api/languages` |
| **Translation** | `POST /api/translation/translate`, `POST /api/translation/structured`, `POST /api/translation/validate`, `POST /api/translation/detect`, `POST /api/translation/feedback`, `GET /api/translation/feedback/summary`, `GET /api/translation/glossary` | `POST /translate`, `POST /translate/structured`, `POST /translate/validate`, `POST /detect-language`, `POST /feedback`, `GET /feedback/summary`, `GET /glossary` |
| **Education / Lessons / Export** | `POST /api/education/lessons/generate`, `POST /api/education/lessons/refine`, `POST /api/education/lessons/translate`, `POST /api/education/content/translate`, `POST /api/education/export/docx` | `POST /api/lessons/generate`, `POST /api/lessons/refine`, `POST /api/lessons/translate`, `POST /api/content/translate`, `POST /api/export/docx` |
| **Worksheets / Quizzes / Flashcards** | `POST /api/worksheets/generate`, `POST /api/quizzes/generate`, `POST /api/flashcards/generate` | *(Same paths)* |
| **Assistant** | `POST /api/assistant/chat` | *(Same path)* |
| **Summarizer** | `POST /api/summarizer/text`, `POST /api/summarizer/document`, `POST /api/summarizer/extract` | `POST /api/summarize/text`, `POST /api/summarize/document`, `POST /api/documents/extract` |
| **STEM Lab** | `GET /api/stem/catalogue`, `GET /api/stem/topics/{topic_id}`, `GET /api/stem/questions`, `POST /api/stem/questions/check` | *(Same paths)* |
| **Simulations** | `GET /api/simulations`, `POST /api/simulations/{sim_id}/run` | `GET /api/stem/sims`, `POST /api/stem/sims/{sim_id}/run` |
| **Chemistry & Formulas** | `POST /api/chemistry/balance`, `GET /api/chemistry/elements`, `GET /api/chemistry/molecules`, `POST /api/chemistry/molecule/check`, `GET /api/chemistry/formulas`, `POST /api/chemistry/formulas/solve` | `POST /api/stem/chem/balance`, `GET /api/stem/elements`, `GET /api/stem/formulas`, `POST /api/stem/formulas/solve` |
| **Village** | `GET /api/village`, `POST /api/village/calculate` | `GET /api/stem/village`, `POST /api/stem/village/calculate` |
| **3D Models** | `GET /api/models3d`, `GET /api/models3d/search`, `GET /api/models3d/solids/{shape}`, `GET /api/models3d/solids/{shape}/model.glb`, `GET /api/models3d/{model_id}`, `POST /api/models3d/{model_id}/translate`, `POST /api/models3d/{model_id}/challenges`, `POST /api/models3d/{model_id}/challenges/check` | *(Same paths)* |
| **Accounts** | `POST /api/accounts/register`, `POST /api/accounts/login`, `POST /api/accounts/logout`, `GET /api/accounts/me`, `POST /api/accounts/password`, `POST /api/accounts/delete`, `GET/POST /api/accounts/progress` | `POST /api/auth/register`, `/login`, `/logout`, `GET /api/auth/me`, `/password`, `/delete`, `GET/POST /api/progress` |
| **Classroom** | `GET/POST /api/classes`, `DELETE /api/classes/{class_id}`, `POST /api/classes/join`, `POST /api/classes/{class_id}/code`, `POST /api/classes/leave`, `GET /api/me/class`, `GET /api/classroom/classes`, `POST /api/classroom/classes/{class_id}/assignments`, `GET /api/classroom/classes/{class_id}/assignments`, `DELETE /api/classroom/classes/{class_id}/students/{student_id}`, `GET /api/classroom/my/assignments` | *(Preserves all `/api/classes/*` and `/api/me/class` endpoints)* |
| **Gamification** | `GET /api/gamification/profile`, `GET /api/gamification/badges`, `POST /api/gamification/event` | *(New)* |

---

## 4. Eliminating Internal HTTP Overhead

- Previously, `backend/phase2_education/app/services/translation_client.py` made async HTTP calls to `http://127.0.0.1:8001/translate` and `/translate/structured`.
- In the unified backend:
  - `modules/education`, `modules/models3d`, and `modules/stem` call `modules.translation.service.translate_text()` and `translate_structured()` directly in-process.
  - No `TRANSLATION_API_BASE_URL` or separate Phase 1 server process is needed.

---

## 5. Frontend Consolidation

- `frontend/vite.config.js` proxies `/api`, `/translate`, `/detect-language`, `/feedback`, `/glossary`, `/health`, and `/capabilities` to `http://127.0.0.1:8000` during `npm run dev`.
- `frontend/src/services/config.js` defaults `API_BASE_URL` to `''` (same-origin, works both behind Vite proxy in dev and when served from `backend/app/main.py` in production on any port).
- `translationApi.js` and `api.js` share the single `httpClient` instance (`apiClient`), eliminating cross-origin cookie issues between `localhost` and `127.0.0.1`.
