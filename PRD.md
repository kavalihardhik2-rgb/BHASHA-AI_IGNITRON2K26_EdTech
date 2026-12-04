# BHASHA AI / NOVEXA — Product Requirements Document (PRD)

**Document status:** Proposed implementation specification  
**Version:** 1.0  
**Prepared:** 3 December 2026  
**Product working name:** BHASHA AI (multilingual intelligence) + NOVEXA (learning experience)  
**Primary product:** BHASHA AI – Multilingual AI Educational Platform  

---

## 1. Executive Summary

BHASHA AI is a multilingual educational platform for Indian classrooms. It combines a dedicated translation experience with educational AI tools, STEM learning content, classroom workflows, 3D exploration, simulations and rural-first learning support.

The platform must be organised into **two independently executable backend phases**:

- **Phase 1 — Translation Module:** translation, language detection, educational terminology/context handling and supported voice translation capabilities.
- **Phase 2 — Educational AI Module:** lesson generation, learning assistant, document summarisation, worksheets, quizzes, flashcards and other educational AI features already present in the repository. The educational backend also owns its learning-content, STEM, 3D catalogue and classroom-facing educational APIs where applicable.

The two phases must not require each other to start. They may share the same frontend, but the frontend must use separately configurable API base URLs and show a clear unavailable state when either service is offline. Shared infrastructure must not turn the two phases back into one backend process.

The product direction also includes a distinctive **Live Multilingual 3D Classroom** experience: a teacher presents in one language, students receive translated captions/audio in their chosen supported language, and the teacher can connect explanations to interactive 3D learning objects and challenges. This is a target capability and must be implemented incrementally; it must not be represented as complete until real end-to-end tests pass.

## 2. Source Project Review and Baseline

This PRD is based on the three supplied archives:

1. `BHASHA-AI-merged-checked.zip`
2. `STEMVERSE (2)(1).zip`
3. `STEMVERSE-NOVEXA-Rural-First-Full-Package(1).zip`

### 2.1 BHASHA AI archive — primary foundation

The BHASHA AI archive contains a React/Vite frontend and a FastAPI backend. Its backend currently has one application entry point (`backend/app/main.py`) which mounts the general API, 3D model routes, STEM routes and account routes into a single FastAPI application. Translation and learning services are already separated internally to some extent, but they are **not yet independently launched backend applications** in the supplied code.

Relevant existing backend areas include:

- `app/services/translation/` — translation service.
- `app/services/llm/` — provider abstractions/integrations.
- `app/services/learning/` — learning generation prompts and generators.
- `app/services/summarizer/` — summarisation service.
- `app/services/documents/` — document extraction, chunking and export.
- `app/language_registry/` — language registry and capability information.
- `app/routes/api.py` — general API routes.
- `app/routes/models3d.py` — 3D model endpoints.
- `app/routes/stem.py` — STEM endpoints.
- `app/routes/accounts.py` and `app/accounts/` — accounts, classes and progress.
- `backend/tools/build_models.py` — existing generated 3D assets and catalogue.
- `frontend/src/services/api.js` — frontend API client.
- `frontend/src/services/speech.js` — browser speech functionality.

The current README describes text translation, voice translation using browser Web Speech APIs, lesson/worksheet/quiz/flashcard generation, learning assistant, summariser, 3D Explore, STEM topics/simulations, rural STEM content and teacher/student accounts.

**Important verified limitation in the archive:** the live AI validation report states that no live-model run had been recorded. Automated tests used test doubles/stubs and do not establish real provider quality. Translation is implemented and stub-tested for English↔Hindi, English↔Kannada and English↔Telugu, but live-model and fluent-speaker validation are not recorded. Browser speech functionality also requires real-device/microphone testing. The language registry lists more capabilities/languages, but the README says only English, Hindi, Kannada and Telugu are enabled by default and experimental. This PRD therefore does not claim that ten languages are already working.

### 2.2 STEMVERSE archive — legacy educational application

The original STEMVERSE archive is a Streamlit application with a single `app.py` entry point and `core/` and `views/` modules. It includes Physics, Chemistry, Biology and Mathematics learning worlds, virtual labs, simulations, games, EVA, teacher/student/admin dashboards, progress and gamification. Its README describes a single Streamlit run command and optional Gemini/OpenAI AI provider configuration. This is a separate legacy application, not a module currently mounted inside the BHASHA FastAPI backend.

### 2.3 STEMVERSE-NOVEXA Rural-First archive — rural learning extension

The Rural-First archive is also a Streamlit application. It adds or documents village-based STEM learning, accessibility preferences, procedural Plotly 3D models, gamification, chemistry, simulations, safety and rural-first deployment guidance. Its review explicitly identifies incomplete capabilities, including full regional-language content, voice input, installable PWA/offline sync, universal 3D chapter linkage and production multi-school deployment. It also states that the current app is a prototype rather than a production-ready school service.

### 2.4 Product consolidation decision

BHASHA AI is the recommended technical foundation because it already has a React/Vite frontend and FastAPI backend, an explicit translation service, learning services, a language registry, model catalogue, accounts and tests. STEMVERSE and the Rural-First archive are source references for educational functionality to preserve, selectively port or integrate. Do not run all three apps as separate production products and do not blindly copy duplicate implementations.

Before porting any legacy feature, map its existing behavior, data model, dependencies and tests. Preserve working functionality and document features intentionally deferred or not migrated.

---

## 3. Product Vision

**Learn in the language you understand. Explore concepts in 3D. Participate in a classroom without language becoming a barrier.**

BHASHA AI/NOVEXA should help teachers create and deliver learning material and help students understand it through their preferred supported language, age-appropriate explanations, interactive visual learning and practice.

### 3.1 Product pillars

1. **Bhasha Intelligence:** reliable, context-aware translation and voice accessibility.
2. **Educational AI:** lessons, summaries, worksheets, quizzes, flashcards and a learning assistant.
3. **3D Discovery:** reusable Three.js-based interactive learning models with educational metadata and challenges.
4. **Live Classroom:** teacher/student class access and multilingual communication, delivered incrementally.
5. **Rural-First Learning:** low-bandwidth design, accessible controls and saved learning content where technically supported.

## 4. Goals

- Run translation and educational AI backends independently.
- Keep one frontend capable of connecting to both backends.
- Verify real API calls and provider configuration rather than treating the presence of an API key as proof of functionality.
- Preserve existing BHASHA AI features and selectively carry forward valuable STEMVERSE/NOVEXA learning features.
- Provide truthful per-language capability status.
- Support teacher/student authentication and class membership without allowing unauthorized class access.
- Make 3D models useful for learning, not merely decorative.
- Build reusable gamification interactions that can be configured for multiple models.
- Provide clear diagnostics, tests and operational instructions.

## 5. Non-Goals

The following are not promised by this PRD as immediately available:

- Perfect or guaranteed translation accuracy.
- All ten target languages being fully supported by every speech/translation provider before verification.
- Fully offline cloud translation, AI generation or live voice translation.
- Medical-grade or engineering-grade 3D models or simulations.
- Real-time audio translation with zero latency.
- A production multi-school deployment before database, security, privacy, monitoring and backup work is complete.
- Rebuilding all existing features from scratch.
- Keeping the old Streamlit applications as co-equal production frontends after consolidation.

## 6. Users and Roles

### 6.1 Student

A student can:
- Sign in and access only classes in which they are enrolled or have been approved to join.
- Select a preferred language from languages/capabilities actually enabled.
- Use available translation and voice features.
- Generate or access learning material permitted by the platform/class.
- Summarise supported textbook documents.
- Use lessons, worksheets, quizzes, flashcards and learning assistant.
- Explore available 3D models and complete learning missions.
- View personal progress, saved material and feedback.

### 6.2 Teacher

A teacher can:
- Sign in through a teacher role.
- Create/manage classes and enrolment codes, subject to permissions.
- View and manage their own class roster.
- Start or manage a class session when live classroom functionality is implemented.
- Select a teaching language and view translation status.
- Create/share lessons, worksheets, quizzes and assignments where supported.
- Launch 3D demonstrations and learning missions.
- View relevant student activity and progress for their own classes only.

### 6.3 Administrator

An administrator can:
- Manage accounts, roles, language capability flags and platform configuration.
- Inspect provider/service health without seeing secret values.
- Review operational logs and usage/error metrics.
- Manage model catalogue metadata and permitted asset sources.
- Configure demo accounts only in development/demo environments.

## 7. Scope and Functional Requirements

## 7A. Phase 1 — Independent Translation Module

### 7A.1 Purpose

Phase 1 is a standalone translation backend. It must start, serve requests, report health and run its tests without importing or starting the Educational AI application. It must not require lesson generation, summarisation, quiz generation, EVA/learning assistant, STEM or 3D modules to be installed or running.

### 7A.2 Core capabilities

- Text translation between enabled source/target languages.
- Automatic source-language detection where supported.
- Manual source and target language selection.
- Editable translation output.
- Original/translated text comparison.
- Educational context mode with subject and grade-level hints.
- Scientific terminology preservation using configurable subject glossaries.
- Optional simplified/classroom/advanced explanation modes, clearly distinguished from literal translation.
- Translation feedback/flagging and quality evaluation records.
- Pronunciation or speech output only where a supported voice is verified.
- Voice input/transcription where supported by the selected provider/browser and device.
- Translation history/save behavior consistent with privacy and account rules.

### 7A.3 Language policy

The ten intended target languages are:

1. English
2. Hindi
3. Kannada
4. Telugu
5. Tamil
6. Malayalam
7. Marathi
8. Bengali
9. Gujarati
10. Punjabi

These are the product's target languages, not a statement that every capability is currently available. Phase 1 must maintain a **capability matrix per language and direction**. At minimum, track:

- Text translation in/out.
- Speech recognition input.
- Text-to-speech output.
- Automatic language detection.
- Educational terminology/glossary coverage.
- Validation state: untested, experimental, verified, disabled.

A language option must not be marked verified solely because a provider advertises the language. It must pass a real request test and applicable human review. Unsupported capabilities must be disabled or labelled accurately.

### 7A.4 Unique translation experience — Bhasha Intelligence

**Context-aware educational translation:** The translation request may include subject, grade/class, topic, source language and target language. The service should preserve meaning, numbers, units, formulas, names, code snippets and paragraph boundaries. Subject-specific terminology should be resolved using glossary context, not by blindly replacing every matching word.

**Meaning Lock / terminology guard:** Maintain curated terminology entries containing the source term, target equivalents, subject, definition, grade suitability and review status. Validate that protected formulas, units and configured terms survive the translation. Do not silently force a glossary term when context is ambiguous.

**Three explanation levels:** Simple, Classroom and Advanced. These are educational rewriting/explanation modes, not literal translation. The UI must label them clearly and preserve the original source text.

**Bhasha Accuracy Guardian:** Run structural checks for missing numbers, units, formulas, protected terms and paragraph structure. Flag uncertain terminology for teacher/human review. Automated checks must not be described as proof of semantic correctness.

**3D label translation:** Phase 1 may expose a reusable translation endpoint for model labels and descriptions, but model rendering and interactive missions belong to Phase 2's 3D/learning experience. The 3D client must consume actual translation responses, not hardcoded labels.

### 7A.5 Voice translation

Implement in stages:

1. Microphone capture and permission/error states.
2. Speech-to-text for verified languages.
3. Editable transcript before translation where appropriate.
4. Translation using Phase 1's text service.
5. Text-to-speech for verified target voices.
6. Audio playback, pause/replay and captions.
7. Streaming/low-latency classroom pipeline only after the request/response pipeline is reliable.

The existing archive uses browser Web Speech APIs for voice features. The implementation must document which work is browser-provided and which is server/provider-backed. Do not describe browser speech as a universal server-side API. Real-time streaming must use a suitable streaming provider and WebSocket/WebRTC only where the selected provider and architecture support it.

### 7A.6 Translation API reliability

- Provider adapters and a single service interface.
- Secrets stored server-side in environment variables/secret manager.
- Request/response schema validation.
- Timeouts, bounded retries and rate-limit handling.
- Provider error normalization.
- Per-provider health checks using a safe test request where possible.
- Latency, error rate and request outcome logging without logging sensitive content unnecessarily.
- Clear distinction between provider configured, provider reachable and translation successfully completed.
- Optional fallback provider only when explicitly configured and compatible; fallback must not silently change language or quality expectations.
- No mock/fake responses in production mode.

### 7A.7 Proposed Phase 1 API surface

Final paths must be reconciled with the existing `app/routes/api.py` contract before implementation. Suggested independent service endpoints:

- `GET /health` — service health and dependency status.
- `GET /capabilities` — enabled languages and per-capability status.
- `POST /translate` — text translation.
- `POST /detect-language` — language detection.
- `POST /translate/validate` — structural/terminology validation.
- `POST /speech/transcribe` — speech-to-text where server-side provider support exists.
- `POST /speech/synthesize` — text-to-speech where provider support exists.
- `WS /speech/stream` — optional streaming route, only after supported implementation.
- `POST /feedback` — translation quality feedback.

The service must publish OpenAPI documentation and a versioned contract for frontend integration.

## 7B. Phase 2 — Independent Educational AI Module

### 7B.1 Purpose

Phase 2 is a standalone educational backend. It must start and provide educational functionality without requiring Phase 1 to be running. Educational features must not make a network call to the Translation backend during startup. If a feature offers translated output, it must handle translation unavailability gracefully and continue to provide its source-language functionality.

### 7B.2 Existing features to preserve/integrate

From the BHASHA AI archive:
- AI Lesson Generator.
- Worksheet Generator.
- Quiz Generator.
- Flashcard Generator.
- AI Learning Assistant.
- Textbook/PDF/DOCX/TXT summariser.
- Document extraction and optional OCR.
- 3D Explore catalogue and model endpoints.
- STEM topics, question bank, simulations, formula tools and chemistry features.
- Accounts/classes/progress where retained in the shared product architecture.

From STEMVERSE and STEMVERSE-NOVEXA archives, evaluate and selectively port:
- Physics, Chemistry, Biology and Mathematics learning worlds.
- Guided virtual labs and experiment reports.
- EVA capabilities not already covered by BHASHA Learning Assistant.
- Additional games and gamification mechanics.
- Village/rural STEM topics and learning estimates.
- Teacher/admin educational workflows.
- Accessibility preferences and low-bandwidth patterns.

Avoid duplicate implementations. Record each legacy feature as retained, merged, deferred or intentionally excluded in a migration inventory.

### 7B.3 Educational AI feature requirements

**Lesson Generator**
- Inputs: subject, topic, grade/class, difficulty, language, length and learning objectives.
- Output: structured lesson with explanation, examples and learning checks.
- Generated output must be labelled AI-generated and teacher-reviewable.

**Learning Assistant**
- Context-aware chat based on grade, subject and current topic.
- Hint-first teaching behavior where appropriate.
- Age-appropriate answers and safety controls.
- Graceful provider failure; no fabricated answer presented as live AI.

**Textbook/PDF Summariser**
- Accept supported PDF/DOCX/TXT inputs and pasted text.
- Show extraction status and unreadable pages.
- Support summary styles already implemented: short, detailed, key points, definitions and exam revision notes.
- Preserve source references/page information where available.
- OCR is optional and must report missing Tesseract/language packs accurately.

**Worksheet and Quiz Generator**
- Configurable question types and difficulty.
- Answer key separated from student-facing worksheet.
- Validate question count and answer structure.
- Store scores/progress only under appropriate user/class permissions.

**Flashcard Generator**
- Generate from a topic or user-provided notes.
- Support review state such as known/still learning.

**STEM and rural learning**
- Preserve available subject content, simulations and rural-life examples.
- Clearly label simplified calculations and simulated results.
- Provide no-AI learning paths for core educational content.

### 7B.4 Independent failure isolation

- A failed provider call for lesson generation must not disable quizzes or local STEM tools.
- A summariser/OCR failure must not stop the learning assistant or lesson generator.
- An unavailable 3D asset must not prevent the rest of the lesson page from loading.
- Each feature should have its own service-level error handling and health/dependency reporting.
- The educational backend must not import Phase 1 app startup code.
- Where translation is needed, use an optional Phase 1 client adapter configured by URL; if unavailable, show source-language content and a clear translation-unavailable message.

### 7B.5 Proposed Phase 2 API surface

Paths must be reconciled with existing route contracts. Suggested service groups:

- `GET /health`
- `GET /capabilities`
- `POST /lessons/generate`
- `POST /assistant/chat`
- `POST /documents/extract`
- `POST /summarize`
- `POST /worksheets/generate`
- `POST /quizzes/generate`
- `POST /flashcards/generate`
- `GET /stem/...` and relevant existing STEM endpoints
- `GET /models3d/catalogue`
- `GET /models3d/{model_id}`
- Account/class/progress endpoints only if assigned to Phase 2 or exposed through a separately defined identity service. Ownership must be explicit to avoid duplicated account databases.

## 7C. Shared Frontend and Integration Requirements

The existing React/Vite frontend should remain the primary user interface unless repository inspection during implementation proves a specific page cannot be migrated safely.

- Configure separate environment variables, e.g. `VITE_TRANSLATION_API_BASE_URL` and `VITE_EDUCATION_API_BASE_URL`.
- Frontend API clients must be separated by domain (`translationApi`, `educationApi`) or use a common HTTP utility with distinct base URLs.
- Do not hardcode localhost ports in components.
- Health status for each backend must be independent.
- If Phase 1 is down, education features still load; translation controls show unavailable/retry state.
- If Phase 2 is down, translation still works; education screens show unavailable/retry state.
- If both are running, the frontend integrates them without requiring a combined backend.
- Use consistent error shapes and request identifiers where practical.
- Avoid repeated health polling; use sensible intervals and cancellation.
- Keep API keys out of all frontend bundles.

## 8. Live Multilingual 3D Classroom — Product Differentiator

This is a major product direction built on top of the two independent phases. It is not a prerequisite for independently running the two backends.

### 8.1 Classroom flow

1. Teacher signs in and opens a class they own.
2. Teacher starts a lesson/session and selects the spoken language.
3. Student signs in and joins only a class in which they are enrolled or has been approved through a valid class code/invitation.
4. Student selects a supported preferred language.
5. Teacher speech is transcribed and translated through Phase 1.
6. Students receive original/translated captions; translated audio is offered only when TTS is verified.
7. Teacher may launch an educational 3D model from Phase 2.
8. Teacher highlights a model component or starts a guided explanation.
9. Students see the corresponding model state or highlighted component where synchronized presentation is enabled.
10. Students can switch to independent exploration when permitted.
11. Students complete a short challenge or quiz; progress is recorded by Phase 2.

### 8.2 Classroom access rules

- A student can view only their enrolled/approved classes.
- A teacher can manage only classes assigned to that teacher, unless an administrator grants broader permission.
- Class codes must be random, non-guessable, revocable and rate-limited.
- Joining a class must be validated on the backend, not merely hidden in the UI.
- Session tokens and WebSocket connections must verify the user's role and class membership.
- Students must not be able to control the teacher's shared presentation state unless explicitly allowed.

### 8.3 Live synchronization

Use WebSocket or WebRTC only for the requirements they actually solve:
- WebSocket for classroom events, transcript chunks, model state events and presence where appropriate.
- WebRTC for peer/media transport if direct real-time audio/video is required and the architecture/provider supports it.
- Do not stream all student audio to every other student by default.
- Support reconnect, session expiry and clear connection status.
- Distinguish live teacher presentation from asynchronous class resources.

### 8.4 Student experience

- Simple, mobile-first dashboard.
- Clear “My Classes” and current lesson entry points.
- Language preference visible and easy to change.
- Readable captions and optional audio; no autoplay by default.
- Explore, Discover, Build, Match and Challenge modes for eligible 3D models.
- XP, badges or progress rewards tied to demonstrated learning, not idle clicks.
- Personal progress should be emphasized over public ranking, especially for younger students.

## 9. 3D Learning and Gamification Requirements

### 9.1 Technology direction

The requested future 3D stack is **Three.js**, preferably integrated with React through React Three Fiber if compatible with the existing frontend. Blender is used selectively for creating, cleaning, rigging or optimizing assets. Deliver web-ready GLB/GLTF assets.

The current BHASHA archive's model-building utility generates models and a catalogue; the legacy STEMVERSE apps also contain procedural Plotly 3D models. These are not equivalent to a completed Three.js/Blender pipeline. Migration must be incremental and must preserve a working fallback until the new viewer is verified.

### 9.2 Model sources and provenance

Potential asset sources include Sketchfab, BlenderKit, Poly Haven, NASA 3D Resources and NIH 3D, subject to each individual asset's licence and attribution terms. No model may be copied into the project until its source, licence, attribution requirement and modification rights are recorded. Prefer original Blender models or procedural Three.js models where licensing is unclear or custom educational interaction is required.

Each model registry entry should include:
- Stable model ID and title.
- Subject, grade and topic/chapter mapping.
- Asset path and format.
- Source URL/creator.
- Licence and attribution text.
- File size and optimization status.
- Scientific review status and limitations.
- Component/hotspot IDs and coordinates.
- Labels and translations by language/review state.
- Explanation content and learning objectives.
- Supported animation and interaction modes.
- Quiz/challenge configuration.

### 9.3 Reusable 3D interaction framework

Common interactions:
- Rotate, zoom, pan and reset.
- Touch and keyboard accessibility where possible.
- Select component/hotspot.
- Display component name and explanation.
- Show/hide labels.
- Guided tour.
- Animation controls.
- Low-bandwidth or 2D labelled fallback.
- Lazy-load models only when opened.

### 9.4 Generic 3D gamification engine

Build reusable challenge types driven by model metadata rather than custom hardcoded game code for each model:

- Discover: identify parts/hotspots.
- Build: assemble a structure or place components.
- Match: match a part with its name/function.
- Challenge: answer model-linked questions.
- Master: complete a sequence or mission with hints and scoring.

Example model/challenge mappings:
- Heart: identify chambers and blood vessels.
- Cell: identify organelles and their functions.
- Solar system: order planets and explore relative scale with clear caveats.
- DNA: identify base pairs/structure.
- Atom/molecule: assemble or identify constituent parts.
- Human skeleton: identify selected bones.

Gamification rewards must be earned through valid task completion. Store attempts, scores and progress with role/class access controls. Avoid public leaderboards as the default student experience.

## 10. Rural-First and Accessibility Requirements

- Mobile-first responsive design, especially low-cost Android devices.
- Text and essential controls load before decorative media.
- Lazy-load 3D assets and offer quality/low-data options.
- No autoplay audio/video.
- Clear online/offline/connecting indicators.
- Save selected lessons/materials locally where supported.
- Make clear that live AI, cloud translation and voice services require connectivity unless a genuinely offline model is implemented.
- Provide accessible text sizing, contrast and reduced-motion options.
- Provide keyboard and screen-reader-accessible alternatives to 3D interactions.
- Use local-life examples (irrigation, solar energy, rainwater harvesting, pumps, weather, farming technology and household electricity) as educational contexts.
- Never represent educational estimates or simplified simulations as professional engineering/medical advice.

## 11. High-Level Technical Architecture

### 11.1 Target topology

```text
                         React / Vite Frontend
                                  |
                +-----------------+-----------------+
                |                                   |
       Translation API Client              Education API Client
                |                                   |
       PHASE 1 BACKEND                       PHASE 2 BACKEND
       Translation service                   Educational services
       Language registry                     Learning generators
       Translation provider adapters         LLM provider adapters
       Speech services (if configured)       Document extraction/OCR
       Terminology/validation                Summariser
                                             STEM/simulations
                                             3D catalogue/viewer APIs
                                             Educational gamification
                |                                   |
       Translation provider(s)              AI provider(s), local STEM
       STT/TTS provider(s)                   database/storage as required
```

Accounts and classroom membership require a single clearly designated source of truth. The existing BHASHA account store currently lives in the backend. During implementation, decide whether Phase 2 owns identity/classroom endpoints or a small shared identity service is introduced. Do not create two independent user databases that drift. For the first split, it is acceptable for one backend to own accounts/classes and expose authenticated contracts to the other, provided the dependency is runtime-optional for module startup and documented. The exact ownership decision must be made before splitting routes.

### 11.2 Separation rules

- Separate FastAPI app entry points and app factories.
- Separate route registration and service dependency graphs.
- Separate environment/config namespaces.
- Separate startup commands and ports.
- Separate health and capability endpoints.
- Shared code may live in a small common package only if it has no import-time dependency on either app and does not cause one phase to start the other.
- Avoid circular imports and duplicate provider implementations.
- Each phase has its own dependency manifest or a carefully bounded shared dependency set.
- Frontend remains shared and uses two API clients.

### 11.3 Suggested target folder structure

This is a target structure, not a claim that these files already exist. Reuse/move current files carefully and update imports/tests rather than duplicating code.

```text
bhasha-ai/
  backend/
    common/
      config_base.py
      errors.py
      logging.py
      security_contracts.py
    phase1_translation/
      app/
        main.py
        routes/
        services/
          translation/
          language_detection/
          terminology/
          speech_to_text/
          text_to_speech/
          validation/
        providers/
        language_registry/
      requirements.txt
      .env.example
      tests/
      tools/
    phase2_education/
      app/
        main.py
        routes/
        services/
          learning/
          assistant/
          documents/
          summarizer/
          stem/
          models3d/
          gamification/
          classrooms/
        providers/
        accounts/             # only if this phase owns identity
      requirements.txt
      .env.example
      tests/
      tools/
    shared/                    # only genuinely shared, app-independent code
    docs/
  frontend/
    src/
      services/
        httpClient.js
        translationApi.js
        educationApi.js
      ...
    .env.example
  docs/
    PRD.md
    SYSTEM_ARCHITECTURE.md
    API_CONTRACT.md
    MIGRATION_MAP.md
    TEST_PLAN.md
```

### 11.4 Startup commands and ports

Proposed local development commands after implementation:

```bash
# Terminal 1 — Phase 1: Translation
cd backend/phase1_translation
python -m venv .venv
# activate the environment, then:
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001

# Terminal 2 — Phase 2: Educational AI
cd backend/phase2_education
python -m venv .venv
# activate the environment, then:
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8002

# Terminal 3 — Frontend
cd frontend
npm install
npm run dev
```

Frontend configuration example:

```env
VITE_TRANSLATION_API_BASE_URL=http://localhost:8001
VITE_EDUCATION_API_BASE_URL=http://localhost:8002
```

These commands/ports are the target contract. They will become valid only after the codebase is refactored and the separate entry points and manifests are created. Do not document them as currently working before implementation and verification.

## 12. Configuration and Secrets

Use separate `.env.example` files for each phase. Do not commit actual `.env` files or API keys.

### Phase 1 configuration examples

```env
HOST=127.0.0.1
PORT=8001
TRANSLATION_PROVIDER=<configured-provider>
TRANSLATION_API_KEY=<secret>
STT_PROVIDER=<optional-provider>
STT_API_KEY=<secret-if-required>
TTS_PROVIDER=<optional-provider>
TTS_API_KEY=<secret-if-required>
CORS_ORIGINS=http://localhost:5173
RATE_LIMIT_PER_MINUTE=...
```

### Phase 2 configuration examples

```env
HOST=127.0.0.1
PORT=8002
LLM_PROVIDER=<anthropic|gemini|openai_compatible>
ANTHROPIC_API_KEY=<optional-secret>
GEMINI_API_KEY=<optional-secret>
OPENAI_API_KEY=<optional-secret>
OPENAI_BASE_URL=<optional-compatible-endpoint>
OPENAI_MODEL=<configured-model>
TRANSLATION_API_BASE_URL=http://localhost:8001
CORS_ORIGINS=http://localhost:5173
```

Only configure keys for providers actually selected. The existing BHASHA archive supports Anthropic, Gemini, OpenAI-compatible services and local Ollama through its provider settings; confirm the exact variable names against `backend/.env.example` and `app/config/settings.py` during implementation. The example above is illustrative and must be aligned with the code.

### Configuration requirements

- Validate required configuration at service startup and expose missing optional services as disabled capabilities, not fatal errors unless the core service cannot operate.
- Never print secret values.
- Distinguish missing key, invalid key, quota exhausted, provider timeout and unsupported language.
- Add `.env.example` and setup documentation, not real credentials.

## 13. Non-Functional Requirements

### Reliability
- One phase can start, stop, restart and be tested without the other.
- Feature-level errors do not crash the whole educational backend.
- Provider calls have timeouts and bounded retries.
- Health endpoints report degraded dependencies accurately.

### Performance
- Keep normal text translation responsive under typical development/demo loads.
- Measure rather than invent latency targets; establish baseline benchmarks after live provider selection.
- Avoid loading 3D assets on initial page load.
- Stream long document processing progress where feasible.

### Security and privacy
- Server-side secret storage.
- Authentication and role-based authorization for protected operations.
- Validate class membership for all classroom data and live channels.
- Limit upload size and accepted document/audio types.
- Rate-limit expensive AI endpoints.
- Avoid logging full student prompts, documents or raw audio unless explicitly required and consented.
- Use HTTPS in deployed environments.
- Provide data retention/deletion controls and school-facing privacy information before real student rollout.
- Account for the fact that many users are minors; conduct an appropriate privacy/legal review before collecting real student data.

### Maintainability
- Typed request/response schemas.
- Versioned API contracts.
- Automated unit, integration and end-to-end tests.
- Clear ownership of routes/services/data.
- No duplicated translation or LLM provider adapters without a documented reason.

### Accessibility
- Responsive layouts, readable typography, keyboard navigation and screen-reader labels.
- Captions for spoken content.
- User-controlled audio playback.
- 2D/text fallback for 3D content.

## 14. Observability and API Health Dashboard

Provide an administrator/developer diagnostics view that reports separately for Phase 1 and Phase 2:
- Backend reachable/unreachable.
- Service version.
- Provider configured/unconfigured.
- Provider connectivity check result where safe.
- Last successful request timestamp.
- Recent error category and rate.
- Latency measurements.
- Enabled language/capability matrix for Phase 1.
- Enabled educational feature list for Phase 2.

Do not expose API keys, raw student content or sensitive provider response payloads. A key being present is not proof of a successful API call. A green status requires a successful safe health/test operation.

## 15. Testing and Acceptance Criteria

### 15.1 Phase 1 independent tests

- Phase 1 starts with only its own dependencies installed.
- Phase 1 starts when Phase 2 is stopped/uninstalled.
- Translation health and capability endpoints respond.
- Real provider request succeeds with valid configuration.
- Invalid key, timeout, quota error and unsupported language return clear errors.
- Text translation tests cover each enabled language pair.
- Structural checks verify numbers, formulas, units and paragraph boundaries where applicable.
- Human reviewers evaluate educational terminology and naturalness for enabled languages.
- Speech-to-text and text-to-speech are tested on actual supported browsers/devices/providers.
- Voice tests do not pass merely because a microphone button renders.

### 15.2 Phase 2 independent tests

- Phase 2 starts with only its own dependencies installed.
- Phase 2 starts when Phase 1 is stopped/uninstalled.
- Lesson, assistant, summariser, worksheet, quiz and flashcard routes are tested separately.
- STEM/local learning features work without a live translation service.
- Missing AI provider disables only AI-backed features and does not break local STEM tools or app startup.
- OCR absence is reported clearly without falsely summarising unreadable pages.
- A failure in one educational feature does not stop other features.
- 3D catalogue and model loading failures are isolated to the affected model.

### 15.3 Frontend integration tests

- Both API base URLs can be configured independently.
- Phase 1 unavailable / Phase 2 available: education works, translation shows a clear unavailable state.
- Phase 2 unavailable / Phase 1 available: translation works, education shows a clear unavailable state.
- Both available: integrated workflow works.
- No frontend bundle contains provider secrets.

### 15.4 Classroom tests

- Student can join a class through valid enrolment/approval.
- Student cannot access a class they are not enrolled in.
- Teacher cannot manage another teacher's class without authorization.
- Expired/revoked class codes fail.
- Live events verify authenticated membership.
- Different students receive their selected target language only when that language/capability is enabled.

### 15.5 3D and gamification tests

- Model catalogue metadata validates.
- Every asset has provenance/licence information.
- GLB assets load on target desktop and Android devices.
- Rotate/zoom/select/hotspot and fallback controls work.
- Translation of component labels uses Phase 1 API when available and shows original labels when unavailable.
- Generic challenge engine can run at least two different challenge types against multiple models without custom per-model game logic.
- Rewards are recorded only after validated completion.

### 15.6 Release gate

A phase is independently releasable only when its own tests pass. The complete platform is not considered integrated until all three frontend availability scenarios pass and the classroom/3D workflows selected for that release pass end-to-end.

## 16. Implementation Plan / Milestones

### Milestone 0 — Repository audit and migration map
- Confirm the current BHASHA routes, service imports, configuration, dependencies and tests.
- Map every current route to Phase 1 or Phase 2.
- Inventory legacy STEMVERSE/Rural-First functionality as retained, merged, deferred or excluded.
- Decide identity/classroom data ownership.
- Record baseline test results before changing architecture.

### Milestone 1 — Backend separation
- Create independent Phase 1 and Phase 2 app factories/entry points.
- Split route registration and dependency manifests.
- Extract only genuinely shared code into app-independent common modules.
- Add independent health/capability endpoints.
- Add separate startup scripts/commands and ports.
- Verify each backend starts without the other.

### Milestone 2 — Frontend dual API integration
- Create translation and education API clients.
- Configure separate base URLs.
- Implement independent service status and error states.
- Verify each frontend workflow when the other backend is offline.

### Milestone 3 — Translation reliability and quality
- Verify provider configuration and real API calls.
- Establish actual language capability matrix.
- Add educational terminology and structural validation.
- Run live evaluation for enabled language pairs.
- Obtain fluent-speaker/teacher review.
- Improve voice pipeline only for verified language/provider combinations.

### Milestone 4 — Educational feature isolation
- Verify each generator, assistant and summariser route independently.
- Isolate OCR and provider failures.
- Port selected STEMVERSE/Rural-First features without duplication.
- Confirm local STEM tools remain available when AI providers are down.

### Milestone 5 — Classroom and 3D experience
- Complete class enrolment/authorization flow.
- Establish 3D model registry and asset provenance.
- Integrate Three.js/React Three Fiber incrementally and use Blender where useful.
- Implement reusable model interaction and challenge engine.
- Add synchronized teacher presentation after the core classroom workflow is reliable.

### Milestone 6 — Rural-first and release hardening
- Test low-bandwidth/mobile behavior.
- Add saved/offline learning material improvements where feasible.
- Complete security/privacy review, backups, monitoring and deployment configuration.
- Conduct educator and student usability testing before school deployment.

## 17. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Translation quality varies by language/provider | Incorrect learning | Per-language capability matrix, live evaluation and fluent-speaker review |
| Browser speech differs by device/browser | Voice feature inconsistent | Capability detection and device/browser test matrix; provider-backed alternative where needed |
| Splitting routes breaks existing imports | Existing features fail | Baseline tests, incremental extraction, compatibility tests and migration map |
| Duplicate legacy implementations | Maintenance burden | Feature inventory and explicit retain/merge/defer decisions |
| API keys/quota/latency issues | AI feature unavailable | Health diagnostics, timeouts, clear errors, provider adapters and optional fallback |
| Real-time translation latency | Poor classroom experience | Start with chunked captions, measure latency, optimize only after baseline |
| Large 3D assets | Slow rural/mobile experience | GLB optimization, lazy loading, model quality tiers and 2D fallback |
| Asset licensing unclear | Legal/reuse risk | Store source, licence and attribution for each asset; exclude unverified assets |
| Classroom access vulnerabilities | Student privacy breach | Server-side role/class checks, secure session/WebSocket auth and security tests |
| Minors' data handling | Privacy/compliance risk | Minimize data, retention/deletion policy, school review and appropriate consent processes |

## 18. Open Decisions to Resolve During Milestone 0

1. Which backend owns authentication, class membership and progress as the two services separate?
2. Which translation provider(s) will be used for each language capability, based on current pricing, quality and availability?
3. Which speech provider/browser path is selected for each language and device class?
4. Which ten languages are enabled in the first public release versus marked experimental?
5. Which STEMVERSE features should be ported first: virtual labs, EVA additions, games, rural modules or admin features?
6. Whether Three.js/React Three Fiber replaces the current model viewer immediately or through a gradual migration.
7. Which real-time classroom capabilities are required in the first release: live captions only, translated audio, synchronized 3D controls, or all in stages?

## 19. Definition of Done

The work is complete only when:

- Translation and Educational AI run as separate backend processes with separate startup commands.
- Each can start and operate while the other is stopped.
- The frontend can connect to both through independent configuration.
- The frontend degrades gracefully when either backend is unavailable.
- Existing working features are preserved or their migration/deferment is documented.
- Real API calls are verified with real credentials for the selected provider(s); test doubles are clearly restricted to tests.
- Supported languages and speech capabilities are represented honestly and individually verified.
- Educational features are isolated so one feature's failure does not unnecessarily disable the others.
- Teacher/student class authorization is enforced server-side.
- 3D assets have verified provenance and functional interactions.
- Generic 3D gamification works across multiple configured models.
- Automated tests, manual test evidence and setup documentation are delivered.
- No feature is labelled complete solely because its UI exists or a mock response passes.

---

## Appendix A — Existing Code Areas to Inspect During Implementation

### BHASHA AI
- `backend/app/main.py` — current combined FastAPI app and route registration.
- `backend/app/routes/api.py` — current general endpoints; map translation and educational routes individually.
- `backend/app/routes/models3d.py` — current 3D endpoints.
- `backend/app/routes/stem.py` — STEM endpoints.
- `backend/app/routes/accounts.py` — account/class endpoints.
- `backend/app/services/translation/service.py` — current translation service.
- `backend/app/services/llm/` — provider abstractions.
- `backend/app/services/learning/` — educational generation.
- `backend/app/services/summarizer/` and `documents/` — document pipeline.
- `backend/app/language_registry/` — language capability registry.
- `backend/app/config/settings.py` and `backend/.env.example` — configuration.
- `backend/tools/build_models.py` and `backend/app/models3d/` — generated models/catalogue.
- `frontend/src/services/api.js` and `speech.js` — current frontend service integration.
- `docs/LIVE_AI_VALIDATION_REPORT.md`, `docs/TEST_REPORT.md`, `docs/SECURITY_AUDIT_REPORT.md` — current validation and known limitations.

### STEMVERSE / NOVEXA legacy references
- `app.py`, `core/`, `views/`, `tests/smoke_test.py` — original Streamlit application.
- `core/eva.py`, `core/ai.py`, `core/gamify.py`, `core/models3d.py`, `core/sims.py`, `core/db.py` — useful behavior to evaluate for migration.
- `ARCHITECTURE_NEXT_PHASE.md`, `IMPLEMENTATION_ROADMAP.md`, `RURAL_FIRST_IMPLEMENTATION_REVIEW.md`, `QA_RELEASE_CHECKLIST.md` — roadmap and known gaps.

## Appendix B — Product Naming

Until a final branding decision is confirmed, use **BHASHA AI** as the platform/product name and **NOVEXA** as the learning experience/3D STEM universe label where appropriate. Do not silently rename existing code, database tables, deployment resources or user-facing assets during the backend separation task.
