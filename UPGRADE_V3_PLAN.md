# BHASHA AI 3.0 – Stage 0 inspection and implementation plan

Written 4 December 2026, before any 3.0 code changes. This plan follows PRD 3.0 Stage 0 ("do not modify the project
yet"). Every change below adds to the app. Existing routes, request and response formats, data and screens stay as
they are.

## 1. What exists today

| Area | Where | What it already does | Gap against PRD 3.0 |
|---|---|---|---|
| Accounts and roles | `backend/phase2_education/app/accounts/store.py`, `app/routes/accounts.py` | SQLite (`data/bhasha.db`), roles `teacher` / `student` (database CHECK constraint), PBKDF2 passwords, hashed session cookies, lock-out, classes with join codes, `require_teacher` / `require_student` checks on the server | No review permissions yet. The sidebar shows Teach and Learn pages to everyone. No per-class ownership check for content, because content does not exist yet. |
| Dashboards | `frontend/src/pages/TeacherDashboard.jsx`, `StudentDashboard.jsx`, `MyClasses.jsx` | Separate pages, with role shown in the header | Pages are not filtered by role. No review queue. No "assign to class". |
| Translation | `backend/phase1_translation/app/` (`service.py`, `glossary.py`, `feedback.py`, `validation.py`) | Context-aware AI translation, explanation modes, glossary hints ("Meaning Lock", only *reviewed* entries are enforced), Accuracy Guardian checks, "flag as inaccurate" feedback (JSONL, anonymous) | Glossary is a read-only JSON file, with no teacher editing. Feedback is collected but no reviewer acts on it. No language-pair test set for the PRD's terms. |
| AI content | `app/routes/api.py` + `services/learning/` | Lessons, worksheets, quizzes, flashcards, assistant, summaries, DOCX export | Nothing is stored on the server. Content has no status and no teacher approval. |
| Saved materials | `frontend/src/services/db.js` (IndexedDB) | Saved on the student's own device only | Not shared, so a teacher cannot review or assign it. |
| 3D | `app/models3d/` (`catalogue.json`, `solids.py`, `challenges.py`), `app/routes/models3d.py`, `frontend/public/models/*.glb` (8 models), `components/ThreeViewer.jsx`, `pages/Explore3D.jsx` | Catalogue with hotspots, keyword search ("never invents a model"), procedural solids as GLB, label translation endpoint (geometry is already language-independent), challenges | No generation page. No text or PDF → concept → model pipeline. No AI text-to-3D provider. No GLB validator. No user model library. |
| Village | `app/stem/village.py`, `pages/Village.jsx` | 8 topics (irrigation, solar, rainwater, biogas, water pumps, weather, farming tech, home electricity), 3 explanation levels, fixed-formula calculators, check questions | No bicycle or pressure-cooker topic. Calculators exist, but there are no animated simulations with a formula display. |
| Simulations | `app/stem/sims.py`, `pages/Simulations.jsx` | Physics simulations with charts | Reuse for the village simulations. |
| Server | `app/unified_main.py` | One FastAPI app on port 8000 serving every API | New routers are added here only. |

Database today: tables `users`, `sessions`, `classes`, `memberships`, `results`, `login_failures`, holding 1
teacher and 1 student.

Tests before 3.0: Education 359 passed, 2 already failing (a timing test, and the magnet simulation, which needs
matplotlib). Translation 35 passed. Frontend 12 passed. Build OK.

## 2. File-level plan, in the PRD's stage order

### Stage 1 – Role separation (small; reuses the existing accounts)
- `app/accounts/store.py`: no change to existing tables. New tables are added with `CREATE TABLE IF NOT EXISTS`, so
  existing databases upgrade themselves and no data is touched.
- New `app/permissions.py`: `can_review(user)`, `owns_class(user, class_id)`, `can_view_content(user, item)`. All
  new routes use these checks.
- `frontend/src/App.jsx`: show Teach items only to teachers and hide nothing else. Logged-out visitors still see
  everything they see today. The server enforces access; the hidden menu items are only for tidiness.

### Stage 2 – Content verification (`/api/content-review/*`)
- New `app/review/` (`store.py`, `router.py`, `checks.py`). New tables:
  - `content_items(id, kind, title, language, owner_id, class_id, status, version, body_json, source_text, created, updated)`
  - `content_reviews(id, item_id, version, reviewer_id, status, comment, changes_json, created)`
- Status flow: `AI_GENERATED → AUTOMATED_CHECKS_COMPLETED → PENDING_TEACHER_REVIEW → TEACHER_APPROVED |
  NEEDS_CORRECTION | REJECTED`. Editing an approved item creates a new version and sends it back to review.
- Automated checks reuse the Accuracy Guardian, glossary consistency, structure checks and the 3D validator. They
  are shown as "automated checks", never as approval.
- The existing generate endpoints stay unchanged. A new "Submit for review" button on the Lesson, Worksheet, Quiz
  and Flashcards pages sends the result to `POST /api/content-review/items`.
- New `pages/ReviewQueue.jsx`: preview, source text side by side, edit, approve, reject, request correction,
  comments, history. New `pages/ClassMaterials.jsx` for students: approved items assigned to their class, plus
  drafts labelled "AI-generated, not teacher-approved".

### Stage 3 – Translation accuracy
- Glossary becomes teacher-editable via `/api/content-review/glossary`. Stored in a new `glossary_overrides` table;
  the existing `glossary.json` stays as the base. New entries start "unreviewed".
- Translation-error reports from teachers go to the review queue (kind `translation`).
- New `evaluation/` test set: the PRD's 9 terms × the project languages, checked automatically for term use.
  Fluent speakers still have to judge quality; this is not claimed as verified.

### Stage 4 – Hybrid 3D generation (`/api/model-generation/*`)
- New `app/modelgen/`:
  - `concepts.py` (LLM, reusing the existing provider wrapper): text or PDF → structured spec
    `{object, parts[], relationships, labels}`;
  - `reuse.py` (method A, existing `models3d.search`);
  - `procedural.py` (method B: molecules, cells, solar system, layers, circuits, simple mechanisms, built with the
    same GLB writer as `solids.py`);
  - `providers.py` (method C adapter; see the open decision below);
  - `validate.py` (GLB structure, materials, textures, size, triangle count, labels);
  - `jobs.py` (job states exactly as the PRD lists them, polled by the page);
  - `router.py`.
- PDFs go through the existing `services/documents/extract.py`, which already has size and page limits.
- Generated files go in `data/generated_models/`, served only through an authorised route. Each job becomes a
  content item for review (stage 2).
- New `pages/ModelGenerator.jsx`. It opens results in the existing `ThreeViewer`, and `Explore3D.jsx` learns to
  load a saved model id.
- Failure falls back to an existing model or a clearly labelled 2D diagram. It never shows a fake model.

### Stage 5 – Village simulations (`/api/simulations/*`)
- New `app/simulations/village_sims.py`: bicycle (forces, friction μ by surface, slope, braking distance
  v²/(2μg), kinetic energy), water pump (pressure ρgh, work, power), solar panel (P = G·A·η·cos θ·(1−shade)),
  pressure cooker (boiling point vs pressure, Clausius–Clapeyron, simplified), irrigation (Torricelli
  v = √(2gh), flow Q = A·v). Each has its formulas, its assumptions and a knowledge check, with unit tests that
  check the formulas against hand-worked values.
- New `pages/VillageSims.jsx`, linked from the existing Village page. The existing calculators stay.

### Stage 6 – Multilingual 3D
- Reuses the existing `POST /api/models3d/{id}/translate` (geometry untouched). Adds the same for generated models,
  with translations cached per language. Narration uses browser speech when that voice is installed and falls back
  to text.

### Stage 7 – Regression
- Run all existing suites and the build. Add new tests per module: role tests check direct API calls as a student,
  as a teacher of another class, and logged out.

## 3. Decisions needed before building

1. **AI text-to-3D provider (stage 4, method C).** Gemini cannot produce 3D models. A real text-to-3D service such
   as Meshy, Tripo3D or Stability Stable Fast 3D needs its own account and API key. Without one, method C is
   switched off and reported as "not configured". Methods A and B still work.
2. **Scope for the hackathon timeline.** The whole PRD is several weeks of work. The order above delivers working,
   tested features stage by stage.

## 4. Known risks
- Only the person running the app can judge translation quality as a fluent speaker; automated checks can't.
- AI-generated 3D quality varies, so every generated model needs teacher review before students see it as approved.
- SQLite is fine for one school server. More users would need PostgreSQL, which is already noted in `store.py`.
