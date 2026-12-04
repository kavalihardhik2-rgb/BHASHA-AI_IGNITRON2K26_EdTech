# BHASHA AI — 3D & STEM Integration Plan

## Status

Existing 3D/STEM catalogues, models, and endpoints are present and covered by mock-backed tests; live AI content
quality is not verified. The Vite `/api` proxy now routes the dev UI to the unified backend, removing the former
split-port API origin. STEM and Village content now follow the selected language when an AI provider is configured;
this is not live-provider-verified. The initial student gamification profile now persists rewards derived from
server-checked 3D challenges. Viewer lifecycle/accessibility, additional 3D assets, chemistry molecule-builder UI,
broader gamification, and classroom assignments remain **partially working or not implemented** as listed below.
This file is a backlog, not evidence that those items have shipped.

## 1. Current Inventory

### 3D Learning (`models3d` & `frontend/src/components/ThreeViewer.jsx`)
- **8 prebuilt `.glb` models** in `frontend/public/models/`: `carbon-atom`, `water-molecule`, `methane`, `dna`, `animal-cell`, `plant-cell`, `earth-layers`, `solar-system`, with hotspot descriptions, "Tell me more" notes, 3 comprehension questions each, and provenance metadata.
- **6 parametric math solids** generated on the fly with `trimesh`: `cube`, `cuboid`, `cylinder`, `cone`, `sphere`, `hemisphere` with exact NCERT volume/surface-area calculations.
- **Interactive challenge modes** (`challenges.py`): HMAC-SHA256 signed stateless rounds for `discover`, `match`, and `quiz`.

### STEM Lab, Chemistry, Simulations & Village (`stem/*`)
- **STEM Topics:** 39 topics across Physics, Chemistry, Biology, Maths (Classes 6–12) in 3 difficulty levels (`Explorer`, `Discoverer`, `Innovator`) with 2026–27 NCERT links.
- **Question Bank:** 83 static questions + 27 procedural generators.
- **Simulations:** 19 deterministic simulations (`sims.py`).
- **Chemistry & Formulas:** SymPy equation balancer, 118-element periodic table, 45 curated formulas (Physics/Chemistry/Maths), plus internal `chem.py` molecule dataset (`MOLECULES`, `builder_check`, `bond_character`, `molar_mass`).
- **Science in My Village:** 8 rural topics × 3 levels, 5 calculators, 8 check questions.
- **Language selection:** STEM explanations, practice questions, and Village topic text can be translated automatically into an available selected language; English remains the source/default language. This requires a configured provider.

---

## 2. Defects to Repair

### 3D Viewer & Explorer (`ThreeViewer.jsx`, `Explore3D.jsx`, `Challenges.jsx`, `models3d`)
1. **Shapes Lab broken in dev (`Explore3D.jsx:487`):** `/api/models3d/solids/{shape}/model.glb?...` resolved against `:5173` instead of the backend. **Fix:** Unified Vite `/api` proxy + resolved API URL helper.
2. **WebGLRenderer thrashing on Shapes Lab slider movement (`ThreeViewer.jsx`):** Re-running the full `WebGLRenderer`/`RoomEnvironment` setup on every `src` query change leaks/flickers contexts. **Fix:** Separate renderer initialization from `GLTFLoader` model-swap effect (reusing the active renderer/scene/camera), plus pass `onLoadState` in `ShapesLab`.
3. **`Reset view` desyncs `selected` state (`ThreeViewer.jsx`, `Explore3D.jsx`):** Calling `reset()` clears camera focus without calling `onSelect(null)`, preventing re-clicking the same hotspot from refocusing. **Fix:** Notify `onSelect(null)` on Reset view and allow re-focusing the active hotspot.
4. **Touch scrolling blocked over canvas (`ThreeViewer.jsx:65,77`):** `OrbitControls` resets `touchAction = 'none'` after line 65 sets `'pan-y'`. **Fix:** Set `renderer.domElement.style.touchAction = 'pan-y'` *after* `new OrbitControls(...)`.
5. **Accessibility (`ThreeViewer.jsx:266`):** Interactive keyboard canvas uses `role="img"`. **Fix:** Use `role="application"` with `aria-roledescription="interactive 3D viewer"`.
6. **Discover challenge re-tap bug (`Challenges.jsx`):** Tapping a hotspot that is already `selected` doesn't fire `useEffect([selected])`. **Fix:** Use a callback or `(selected, selectionTick)` counter on hotspot clicks.
7. **Inline `Explore3D.jsx` Quiz never saves progress:** Wire `onFinish` to `useAuth().record('explore3d_quiz', ...)`.
8. **`ClassicViewer` missing error fallback and Reset view button:** Add explicit error display and reset camera action.
9. **Ephemeral `CHALLENGE_SECRET`:** Derive a stable default secret from server config / persisted key in `data/` when `CHALLENGE_SECRET` env var is unset, so active rounds survive restarts.

### STEM, Chemistry & Simulations (`stem/*`, `StemLab.jsx`, `ChemLab.jsx`, `Simulations.jsx`, `Village.jsx`)
10. **Missing `matplotlib` dependency for `sims.magnet()`:** Remove `matplotlib` dependency from `magnet()` (return structured `scene` / field vector & force data like the other 18 sims, or render cleanly via frontend SVG/chart) and expose `bars` in `run_sim()` for `dice`/`stats`.
11. **Dead broken code (`stem/content.py`):** Remove or fix `curriculum_map()` / `chapter_for()` which import non-existent `app.stem.db`.
12. **Rate limiter on local STEM routes:** Remove `/api/stem/sims`, `/api/stem/formulas`, `/api/stem/chem` from `limited_prefixes` so rapid slider dragging never hits 429.
13. **Unreachable `match` & `diagram` questions (`stem/questions.py` & `routes/stem.py`):** Allow `"match"` / `"diagram"` (or ensure supported types are explicitly selectable and gradable cleanly).
14. **Chemistry Lab hidden capabilities:** Expose `MOLECULES` (14), `builder_check()`, `bond_character()`, and `molar_mass()` via `/api/chemistry/*` endpoints and add an interactive **Molecule Builder & Molar Mass** tab in `ChemLab.jsx`.
15. **UI polish & validation:**
    - Fix `"Math"` -> `"Maths"` in `StemLab.jsx`.
    - Remove dead `band === 'mine'` filter in `StemLab.jsx`.
    - Add `See3DLink` inside `StemLab.jsx` `TopicView` linking matching STEM topics (atoms, molecules, cells, DNA, Earth, solar system) directly to `/explore-3d`.
    - Prevent blank inputs in `ChemLab.jsx` `Solver` from submitting `0`.
    - Guard empty `r.topics` in `Village.jsx`.
    - Show save confirmation and Enter-to-submit in `components/stem.jsx` `Practice`.

---

## 3. Cross-Module Integration & Gamification

### Implemented
- **Verified 3D challenge rewards:** Authenticated challenge results are persisted once after server-side checking. `GET /api/gamification/profile` derives experience, level, earned badges, and character unlocks from those records; the student dashboard displays the profile.
- **STEM/Village language selector:** English and registry-supported languages share the application setting. Content is structured-translated without changing answer indexes, calculator keys, or numeric inputs. Live AI output remains unverified.

### Remaining

- **STEM <-> 3D Cross-Linking:** Map matching STEM topic IDs (`atom`, `bonding`, `cell`, `genetics`, `solar`, `earth`, etc.) to their 3D Explore model IDs so students can jump directly from a STEM topic to its 3D model.
- **Broader Gamification Hook-In:** Extend persistent rewards to:
  - Explore 3D inline quizzes
  - STEM Practice rounds
  - Village Science checks
  - App quizzes
- **Classroom Integration:** Teachers can share/assign lessons, quizzes, or STEM/3D topics to a class, and students see assigned items in their dashboard/classes view alongside progress and earned badges.
