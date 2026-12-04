# BHASHA AI 3.0 — Enhanced Learning Platform: upgrade report

This report covers the PRD v3.0 upgrade. The upgrade only adds features. Every existing feature, API contract, account and saved record keeps working, and the existing tests still pass. Stage 0, the inspection and plan, is in [UPGRADE_V3_PLAN.md](UPGRADE_V3_PLAN.md).

**Status, stated honestly.** The test results below were run on 4 December 2026. Some parts are not done or not proven yet:

- **AI text-to-3D (method C) is not configured.** The adapter interface is ready, but no provider is connected.
- **Translation quality has not been judged by fluent speakers.** Glossary terms added in this upgrade are marked *unreviewed*.
- **LiveTalk still needs a real test**: two devices with real microphones.
- **The Gemini key that was pasted in chat must be rotated** before any live testing.

## 1. What changed, module by module

| PRD module | What was built | Main files |
|---|---|---|
| 1. Translation accuracy | <ul><li>Teachers can correct glossary terms per language. A correction is marked reviewed only for that language.</li><li>Reviewed terms go into every translation prompt and into the translation checks.</li><li>Teachers can see the "flag as inaccurate" reports.</li><li>Nine PRD terminology test items were added (39 evaluation items in total).</li><li>`live_eval --only terminology` reports whether reviewed terms were used.</li></ul> | `phase1_translation/app/glossary.py`, `validation.py`, `feedback.py`, `evaluation/translation_eval.json`, `tools/live_eval.py`, `pages/GlossaryReview.jsx` |
| 2. Hybrid 3D generation | <ul><li>Method A reuses an existing model, but only when it is the same object (a sodium atom never reuses the carbon atom).</li><li>Method B builds the model from scientific templates: 8 molecules with real bond lengths and angles, atoms Z = 1–20, a circuit, a bicycle and a neuron.</li><li>Method C is an AI text-to-3D adapter. It reports "not configured".</li><li>Every model goes through GLB validation, label checks, three quality tiers and a guided tour, and is saved to a library.</li><li>A topic the system cannot build (for example the heart) fails honestly, with suggestions and a 2D fallback that is never labelled 3D.</li></ul> | `phase2_education/app/modelgen/*`, `pages/ModelGenerator.jsx`, `pages/Explore3D.jsx` |
| 3. Role dashboards | <ul><li>Uses the existing accounts.</li><li>The navigation changes by role.</li><li>The backend enforces every permission (`app/permissions.py`). A student cannot open teacher pages or teacher APIs, even by calling the API directly.</li></ul> | `app/permissions.py`, `App.jsx` |
| 4. AI content verification | <ul><li>Workflow: AI_GENERATED → AUTOMATED_CHECKS_COMPLETED → PENDING_TEACHER_REVIEW → TEACHER_APPROVED / NEEDS_CORRECTION / REJECTED.</li><li>Automated checks cover structure, the answer key, script/language, reading level, numbers not in the source, glossary terms, translation, 3D assets and simulation set-ups. The "meaning" check is always *not run*: only a teacher can confirm meaning.</li><li>Approval is blocked while any check fails.</li><li>Editing the body creates a new version and sends it back for review.</li><li>History and version compare are kept.</li><li>Only approved items can be assigned to a class, and students see only the approved version.</li></ul> | `app/review/*`, `pages/ReviewQueue.jsx`, `pages/MyMaterials.jsx`, `components/review.jsx` |
| 5. Science Around My Village | <ul><li>Five simulations: bicycle (friction, slope, braking, energy), hand water pump (ρgh, suction limit, pipe friction, work), solar panel (G·A·η·cosθ, shade), pressure cooker (Clausius–Clapeyron boiling point, heating, steam) and irrigation (Torricelli outflow, tank draining, method efficiency).</li><li>Each has controls, an animated scene, live charts, the formulas with the actual numbers substituted, stated assumptions, observations, a knowledge check, narration, and text translation that keeps numbers exact.</li></ul> | `app/simulations/*`, `pages/VillageSims.jsx` |
| 6. Multilingual 3D | <ul><li>Geometry is language-independent.</li><li>Switching language translates only labels, insights, tour and quiz text, cached per model version. The GLB files are never regenerated (a test checks this).</li><li>Narration falls back to text when the device has no voice.</li></ul> | `modelgen/router.py`, `Explore3D.jsx` |
| 7. Security and privacy | See section 7. | |

## 2. New API endpoints

No existing endpoint was changed. All new endpoints return the existing error shape `{"error": {"code", "message"}}`. Requests that change data need the session cookie and the `X-Requested-With: bhasha` header.

**`/api/content-review`** (login required)

| Method and path | Who | Purpose |
|---|---|---|
| GET `/workflow` | anyone | Statuses and allowed actions |
| POST `/items` | logged in | Submit AI content; runs the checks and queues it for review |
| GET `/items?scope=mine\|review\|class&status&kind&q` | logged in | Own items, the teacher's review queue, or material assigned to the student's class |
| GET `/items/{id}` | owner, reviewing teacher, student in an assigned class | Full item; students get the approved version only |
| PUT `/items/{id}` | owner, reviewer | Edit. A body change creates a new version and returns the item to review |
| POST `/items/{id}/review` | reviewing teacher | `approve` / `reject` / `request_correction` / `comment`; reject and correction need a comment |
| GET `/items/{id}/history`, `/items/{id}/versions/{v}` | owner, reviewer | Audit trail and old versions |
| POST `/items/{id}/assignments`, DELETE `/items/{id}/assignments/{class_id}` | teacher who owns the class | Assign approved material |
| DELETE `/items/{id}` | owner | Delete; a 3D model's files are deleted with it |
| GET, PUT `/glossary` | GET: logged in; PUT: teacher | Read and correct science terms |
| GET `/translation-reports` | teacher | "Flag as inaccurate" reports |

**`/api/model-generation`**

| Method and path | Purpose |
|---|---|
| GET `/capabilities` | Which methods are available (method C: "not configured") |
| POST `/jobs` (multipart: topic, text, grade, subject, chapter, file) | Start a job (login required). Limits: 2 running jobs and 30 per hour per user |
| GET `/jobs/{id}` | Progress through the 9 PRD steps, then the result or an honest failure |
| GET `/library?scope&q&subject&chapter` | Models the user may open |
| GET `/models/{id}`, `/models/{id}/model.glb?quality=low\|balanced\|high` | Viewer data and the GLB file |
| POST `/models/{id}/translate` | Text-only translation, cached per model version |
| POST `/models/{id}/challenges`, `/challenges/check` | Discover / match / quiz |

**`/api/simulations`** (no login and no AI key needed; only `/translate` needs the AI service)

| Method and path | Purpose |
|---|---|
| GET `` | List the 5 simulations |
| GET `/{id}` | Controls, text and the initial run. The answer key is not included |
| POST `/{id}/run` `{params}` | Run with validated control values (422 when out of range) |
| POST `/{id}/check` `{answers}` | Grade the knowledge check on the server |
| POST `/{id}/translate` `{language, grade}` | Translate the text. An observation whose number placeholder was lost falls back to English |

New frontend pages:

- `/review` and `/glossary` (teachers)
- `/materials` (logged in)
- `/model-generator` and `/explore3d/generated/:itemId`
- `/village-sims/:simId`, linked from `/village`

## 3. Architecture

```
React (Vite)  ──/api proxy──►  unified FastAPI server (port 8000)
                                ├─ Education app (existing routers unchanged)
                                │   ├─ app/permissions.py         role checks shared by the new modules
                                │   ├─ app/review/                workflow, checks registry, store (SQLite)
                                │   ├─ app/modelgen/              reuse → templates → AI adapter; validate; library
                                │   └─ app/simulations/           fixed-formula village simulations
                                └─ Translation app (Phase 1)      glossary overrides, feedback, structured translation
```

- **Self-contained modules.** Each new module plugs into the existing app with one `include_router` line. Modules extend the checks through `register_check(kind, fn)`: modelgen registers `model3d`, and simulations registers `simulation`.
- **Education still runs without Phase 1.** Phase 1 is imported lazily. When it is missing, the glossary routes return 503 `translation_module_unavailable`.
- **3D generation runs in the background.** Jobs are asyncio tasks, and CPU-heavy geometry runs in a worker thread. Job state is in memory, so a restart forgets running jobs; saved models live in the database and on disk.

## 4. Database migrations and rollback

**Migration.** The migration is additive and runs by itself. On first connection, `app/review/store.py` runs `CREATE TABLE IF NOT EXISTS` for five new tables in the existing accounts database (`data/bhasha.db`):

- `content_items`
- `content_versions`
- `content_reviews`
- `content_assignments`
- `model_translations`

Existing tables are not changed. Foreign keys cascade, so deleting an account deletes its content.

**Rollback.** Stop the server, back up `data/bhasha.db`, then run:

```sql
DROP TABLE IF EXISTS model_translations;
DROP TABLE IF EXISTS content_assignments;
DROP TABLE IF EXISTS content_reviews;
DROP TABLE IF EXISTS content_versions;
DROP TABLE IF EXISTS content_items;
```

Then:

1. Delete `data/generated_models/` and `backend/phase1_translation/data/glossary_overrides.json`.
2. Remove the three `include_router` blocks marked "BHASHA AI 3.0" from `app/main.py`.

The original features keep working without any of these.

## 5. Provider configuration and environment

New entries in `backend/.env.example`. Real values go in `backend/.env`, which git ignores and which this upgrade did not overwrite.

| Variable | Default | Meaning |
|---|---|---|
| `MODELGEN_3D_PROVIDER` | empty | Name of a registered text-to-3D adapter (method C). Empty means "not configured" |
| `MODELGEN_3D_API_KEY` | empty | That provider's key. Server only; never sent to the browser or logged |
| `MODELGEN_DIR` | `phase2_education/data/generated_models` | Where GLB files are stored |
| `GLOSSARY_OVERRIDES_FILE` | `phase1_translation/data/glossary_overrides.json` | Teacher glossary corrections |

**To connect a real text-to-3D service:**

1. Implement the `Text3DProvider` protocol in `app/modelgen/providers.py`: `name` and `async generate(prompt, quality) -> bytes (GLB)`.
2. Add it to `_ADAPTERS`.
3. Set the two variables above.

Its output goes through the same GLB validation, budgets and teacher review as everything else. Invalid output is rejected and never shown as complete (this is tested with a fake adapter).

## 6. Install, run and test

Installation is unchanged; see the README. There are no new Python or npm dependencies.

```bash
cd backend/phase2_education && ../../.venv/Scripts/python -m uvicorn app.unified_main:app --port 8000
cd frontend && npm run dev            # http://127.0.0.1:5173
```

### Actual results (4 December 2026, Windows 11, Python 3.14)

| Suite | Result |
|---|---|
| Education backend, full | **415 passed, 2 failed, 1 skipped**. Both failures existed before this upgrade: `test_b11_extraction_runs_off_the_event_loop` is a timing test that is flaky on this machine, and the `magnet` simulation needs `matplotlib`, which is not installed in this venv. |
| — new: `test_review.py` | 17 passed |
| — new: `test_modelgen.py` | 17 passed (includes deleting a model removing its files) |
| — new: `test_village_sims.py` | 22 passed (formulas checked against hand calculations) |
| — `test_livetalk.py` | 38 passed |
| Phase 1 translation | 37 passed |
| Frontend unit tests (`npm test`) | 12 passed |
| Frontend build (`vite build`) | OK |
| Browser check (Chrome, Playwright, real backend) | <ul><li>All 5 simulations render and respond to controls.</li><li>The knowledge check scores 3/3.</li><li>A teacher generated a CO₂ model, saw it in the review queue, and opened a generated sodium atom in the 3D viewer.</li><li>The glossary and the teacher navigation load.</li><li>0 page errors.</li><li>The throwaway account was deleted afterwards.</li></ul> |

Screenshots are in [screenshots_v3/](screenshots_v3/).

**Not run:** `tools/live_eval.py --only terminology` against a live model. It needs a working, rotated API key.

## 7. Security review

- **Permissions are checked on the server for every new route** (`app/permissions.py`):
  - A teacher can review only their own content or their own students' content.
  - A student sees only approved material assigned to their own class.
  - A student cannot approve anything.
  - Tests call the API directly to prove all of this.
- **Every request that changes data** needs the session cookie and the CSRF header. The new prefixes are rate-limited.
- **Input limits:**
  - item body ≤ 300 KB and source text ≤ 60,000 characters;
  - uploads use the existing size cap and text extraction;
  - simulation values are range-checked and NaN is rejected;
  - at most 2 running 3D jobs and 30 per hour per user.
- **Generated GLB files are parsed and checked** before they are saved: no external URIs, triangle and size budgets per quality, and accessors and buffers within bounds. Files are served only through an access check, never from a public folder.
- **No credentials are stored in code or in the frontend.** The 3D provider key is read only from the environment. Keys and prompts are not logged.
- **Untrusted text is wrapped** before it reaches the AI (`wrap_untrusted`).
- **Honesty rules are enforced in code:**
  - "AI-generated draft: not teacher-approved yet" labels;
  - the `meaning` check is never auto-passed;
  - approval is blocked while checks fail;
  - a failed generation never shows a completed state;
  - the 2D fallback is labelled 2D.
- **Outstanding:** rotate the Gemini key that was exposed in chat before live testing. For a networked deployment, use HTTPS with `COOKIE_SECURE=1`.

## 8. What was preserved

- All earlier routes, request and response shapes, and pages are unchanged.
- The existing tests pass, with the same 2 failures as before the upgrade. No test was removed or weakened.
- Accounts, classes, results and saved materials are untouched. The new tables sit alongside the old ones.
- Students and teachers without an account can use every earlier tool as before.
- The 8 catalogue 3D models and their translations work as before. The viewer was generalised so it can also show generated models.

## 9. Known limitations

- **3D generation:**
  - Without an AI 3D provider, only topics covered by the templates can be generated.
  - The templates are simplified school models, not research-grade.
  - The heart, the eye and other complex organs fail honestly.
- **Village simulations** use stated simplifications, for example rolling friction values, 60% stove efficiency, and a rule of thumb for cooking speed. They are for learning, not engineering. A few labels inside the drawings are English-only. Observations, results and questions are translated.
- **Generation jobs** are held in memory and are lost if the server restarts while running. Saved models are kept.
- **Automated checks cannot judge scientific correctness or meaning.** That is what the teacher review is for.
- **Translations of the new text are AI translations** and are marked unreviewed until a fluent teacher reviews them.
