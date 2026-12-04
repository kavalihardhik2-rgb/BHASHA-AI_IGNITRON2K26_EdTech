# BHASHA AI — Implementation Audit

**Audit Date:** December 2026 (unified-server smoke test updated December 3)  
**Scope:** Complete repository inspection (`backend/phase1_translation`, `backend/phase2_education`, `backend/shared`, `frontend`, `docs`, `team`).

> **Important Note on AI Verification:** All existing automated tests (`phase1_translation/tests`, `phase2_education/tests`, and `tests/e2e/`) run against `FakeProvider` or `tests/e2e/stub_llm_server.py`. Zero live AI runs are recorded in `docs/LIVE_AI_VALIDATION_REPORT.md`. Mocked tests verify structure, validation, and error handling—they are **not** proof of live AI output quality.

The unified entry point was smoke-tested with FastAPI `TestClient`: translation namespaces, education/STEM routes, and an in-process translation service call are available. No live provider request was made because the only key shared in chat must be rotated before use.
The remaining feature notes below include findings from the repository's existing audit and were not all independently reverified in this migration pass.

---

## 1. Feature Classification Matrix

| Area / Feature | Classification | Current State & Evidence |
|---|---|---|
| **Single Unified Backend Server** | **Working (Smoke-Tested)** | `backend/phase2_education/app/unified_main.py` registers existing translation and education routers in one process. Education-to-translation calls dispatch in-process; legacy standalone entry points remain available. |
| **Translation (Text & Context-Aware)** | **Partially working** | Core route (`POST /translate`) and `service.py` exist, but have script-check mismatches (`as`, `ur`, `ks`, `mni`, `ja`, `zh`), Accuracy Guardian false positives (`"A"` as Amperes, acronyms as formulas), missing language-code normalisation, `not_tested` / `unavailable` gaps, and long-paragraph chunk break bugs. |
| **Structured Translation (Lessons/Worksheets/3D)** | **Partially working** | `translate_structured()` preserves JSON shape via `same_shape()`, but fails with `422` when translating worksheets generated with `include_answer_key=False` (MCQ/True-False), discards `meta` warnings in Lesson/Worksheet UI, and risks `TypeError` in `Explore3D.jsx` on fast model switches. |
| **Language Detection & Validation** | **Partially working** | `detect_language` works for major Indic scripts + ASCII Latin, but misses Meitei Mayek, Kana/Han, and accented Latin letters. `/translate/validate` short-circuits `registry.require(...)`. |
| **Voice Translation (Browser STT/TTS)** | **Partially working** | Uses browser Web Speech API (`frontend/src/services/speech.js`). `VoiceTranslator` lacks `Guardian`, feedback flagging, save button, `canUse` target guard, `srcLang` null check, and `speech_to_text` swap guard. |
| **LLM Provider Layer (`bhasha_shared/llm`)** | **Partially working; not live-verified** | Supports `anthropic`, `gemini`, `openai_compatible`. Provider/model credentials and model availability have not been tested with a live provider. Other identified gaps include OpenAI-compatible JSON mode, JSON extraction edge cases, and probe-cache keying. |
| **Lesson Generator** | **Working (Unverified Live)** | End-to-end wired with bilingual side-by-side view, refine, clean markdown, `.docx` export. Secondary translation buttons lack service/AI readiness guards; `.docx` export uses uncleaned raw markdown. |
| **Worksheet Generator** | **Partially working** | Generates MCQ, fill, true/false, short/long answer + `.docx`. Translating a worksheet without an answer key breaks on MCQ/True-False validation. |
| **Quizzes & Flashcards** | **Partially working** | Interactive quiz player and flipcards work locally. `FlashcardDeck` overflows/clips long text (`inset-0` absolute faces). Saved quizzes opened from `SavedItem` do not record scores (`onFinish` omitted). |
| **Learning Assistant** | **Working (Unverified Live)** | Context-aware chat with quick follow-ups; `Assistant.jsx:60` accesses `lang.bcp47` without null guard. |
| **Textbook / PDF Summariser** | **Working (Unverified Live)** | Supports PDF (`pypdfium2` + optional Tesseract OCR), DOCX (zip-bomb guard), TXT, map-reduce chunking, and number check. |
| **Ask About This Chapter (`POST /api/chapter/ask`)** | **Not implemented** | Specified in `team/API_CONTRACT_ask_chapter.md`, deferred from current codebase. |
| **STEM Lab (Topics, Questions, NCERT Links)** | **Partially working** | 39 topics, 83 static + 27 procedural question generators, 2026–27 NCERT links work. STEM and Village learning text now follows the shared language selector and English is selectable; non-English translation requires a configured provider and has not been live-verified. Dead broken helpers `curriculum_map()` / `chapter_for()` exist in `stem/content.py`; `match`/`diagram` question types in `BANK` are unreachable via routes; `"Math"` and missing `See3DLink` remain. |
| **STEM Simulations (19 sims)** | **Partially working** | 18/19 run cleanly; `sims.magnet()` imports `matplotlib` which is missing from `requirements.txt`, and `routes/stem.py` ignores `mpl`/`bars` output. Local sim/formula/chem routes are mistakenly rate-limited (30/min). |
| **Chemistry Lab & Formula Solver** | **Partially working** | Equation balancer, 118-element periodic table, and SymPy formula solver work. `chem.py` defines `MOLECULES` (14), `builder_check()`, `bond_character()`, `molar_mass()`, and `KNOWN` without HTTP routes or UI. `ChemLab.jsx` `Solver` turns blank inputs into `0`. |
| **Science in My Village** | **Working (English); translation unverified live** | 8 rural topics, 3 levels, 5 calculators, check questions. The shared selector now translates visible topic text and question choices when an AI provider is configured; calculator keys and answer indexes remain source data. Empty-catalogue handling remains to verify. |
| **3D Explore & Shapes Lab** | **Partially working** | 8 GLB models + 6 `trimesh` solids + `discover`/`match`/`quiz` challenges are present and API-tested. Server-checked challenge scores are persisted once per round for logged-in students. Viewer lifecycle, reset, challenge re-tap, and ephemeral-secret issues remain unverified/unfixed. |
| **Additional 3D Models & Challenge Modes** | **Not implemented** | `build` and `master` challenge modes, and additional models referenced in STEM `viz` tags (heart, skeleton, brain, lungs, digestive, plant) are not yet built. |
| **Teacher & Student Accounts** | **Working** | PBKDF2-SHA256 auth, SHA-256 session cookies, CSRF header, lockout, password change, account deletion work. Registration restricts language choices to 4 hardcoded codes and does not sync user grade/language into frontend `AppContext`. |
| **Classroom Management** | **Partially working** | Teachers can create/delete classes and rotate 6-char codes; students can join/leave **one** class (`PRIMARY KEY (student_id)` overwrites prior class). Missing: multi-class enrollment, assignments/content sharing, student detail view, remove-student action, live WebSocket classroom. |
| **Gamification** | **Partially working** | `GET /api/gamification/profile` derives XP, levels, badges, and unlockable characters from server-verified 3D challenge results; the student dashboard displays them. Streaks and rewards for STEM, Village, inline 3D quizzes, and app quizzes are not implemented. |
| **Progress Tracking** | **Partially working** | `results` table records scores and teacher summary. Missing: server-side verification for non-3D quizzes/checks, offline queue retry in `AuthContext`, unified progress view on `StudentDashboard.jsx`. |
| **AI Provider Management** | **Partially working** | Env-based provider selection (`anthropic`, `gemini`, `openai_compatible`), `/health?probe=true`, usage stats, and a unified status/probe UI. Missing: runtime provider management endpoints and automatic fallback. |
| **Offline PWA (`sw.js`)** | **Partially working** | Cached assets load offline, but `networkFirst` returns `undefined` on uncached offline requests, causing a `TypeError` in `respondWith`. |
| **Live AI Output Quality** | **Not verified with a live AI provider** | `docs/LIVE_AI_VALIDATION_REPORT.md` confirms zero live-model runs have been evaluated by fluent speakers. |

---

## 2. Key Architectural & Security Findings

1. **Legacy split-server mode remains available:** use `app.unified_main:app` on port `8000` for the unified workflow. The older phase-specific entry points remain for compatibility; do not start them in the normal unified workflow.
2. **Rate limiter & body-size middleware flaws (`bhasha_shared/http_app.py`):** Counts 422/503 errors against the 30/min rate limit, throttles non-AI STEM endpoints, and relies only on `Content-Length`.
3. **Ephemeral `CHALLENGE_SECRET`:** Invalidates in-flight 3D challenges on server restart unless configured via environment variable.
4. **Client-trusted `POST /api/progress`:** Accepts arbitrary scores from authenticated clients for `quiz`, `stem_practice`, `village_check`, and `explore3d_quiz`.
5. **Unified deployment:** `backend/phase2_education/app/unified_main.py` serves translation and education in one process, uses in-process translation calls, and reads provider configuration from `backend/.env`.
