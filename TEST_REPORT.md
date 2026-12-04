# Test Report

**Date:** 2026-11-22 · **Environment:** Linux, Python 3.13, Node 22, Chrome 153 (headless), Tesseract 5 (eng + hin packs)

## What was tested, and how

No live AI API key was available while building. So:

- **Backend automated tests** (`backend/tests/`, 43 tests, all passing) use a *test double* provider for AI replies. They check request validation, language-registry gating, JSON validation and retry, error handling, prompt contents (class level, language, custom subject), map-reduce chunking, and **real** PDF/DOCX/TXT/OCR extraction on generated files.
- **End-to-end UI walkthrough** (`backend/tests/e2e/ui_check.py`, 19 checks, all passing) runs the real backend and the built frontend in headless Chrome. The backend talks over HTTP to `stub_llm_server.py`, a test-only OpenAI-compatible stub whose replies are marked `[STUB]`. This exercises the real provider adapter and every screen, but **it says nothing about the quality of real AI output.**

## Automated results

| Area | Result |
|---|---|
| Health, languages (24 × 7 capabilities), catalogue (7 groups, Classes 1–12) | Pass |
| Translation: success, untested language blocked then allowed with warning, same-language, empty, too long, unknown code, auto-detected untested source rejected | Pass |
| Invalid AI JSON retried once; twice-invalid gives a clear error | Pass |
| Bilingual lesson; custom subject (“Indian Classical Music”); second-language failure returns partial result with a warning; refine | Pass |
| Worksheet: MCQ answer must match an option (bad reply retried); answer key can be omitted | Pass |
| Quiz with focus concepts; flashcards from pasted notes; content translation | Pass |
| Assistant: class/subject/language in prompt; last message must be the user's | Pass |
| Summariser: all 5 formats; too-short input rejected; ~80k-character text split into chunks (one call per chunk + one final call) | Pass |
| PDF text extraction (page-by-page, page markers) | Pass |
| DOCX extraction keeps headings, list items, tables | Pass |
| Scanned PDF without OCR: page reported as unreadable, **AI not called** | Pass |
| Scanned PDF with OCR (Tesseract): text recovered, OCR warning shown | Pass |
| Fake PDF, .exe, legacy .doc rejected (415); upload size limit (413); page-limit truncation reported | Pass |
| .docx export of Markdown | Pass |
| Provider adapters: Anthropic request shape; HTTP 429 becomes a friendly rate-limit error | Pass |
| UI: translate/edit/flag/save; Tamil disabled by default; voice tab with typed transcript + measured time; lesson (preset subject, Class 5, bilingual, edit, stale-translation notice, save); custom-subject lesson; worksheet (key hidden on student sheet); quiz (feedback, 2/3 score, adaptive suggestion with missed concepts); flashcards; assistant follow-up; summariser (paste, key points, change format, save, PDF in Hindi, DOCX, scanned PDF with OCR, .doc rejected); saved lesson reopened **with the network off**; AI buttons disabled offline; settings untested toggle; 390 px mobile with no horizontal overflow; no console errors | Pass (19/19) |

Observed during testing: running the E2E suite twice within a minute triggered the backend's 30-requests-per-minute limit (HTTP 429), which the UI reported as an error. This is the rate limiter working as designed; the E2E run uses `RATE_LIMIT_PER_MINUTE=1000`.

## After the December 2026 audit

| Suite | Result |
|---|---|
| Backend (`pytest -q`) | 105 passed (66 original + 29 audit regressions + 6 mesh-vs-formula checks + 4 evaluation-tool checks) |
| Frontend production build (`npm run build`) | Passed |
| Browser walkthrough (`tests/e2e/ui_check.py`) | 21/21 passed (adds: translator keeps the output's language; no speech recognition still allows typed translation) |
| 3D browser checks (`tests/e2e/ui_check_3d.py`) | 14/14 passed (adds: Shapes-lab files not cached offline; late language reply ignored) |
| Accessibility (axe-core, WCAG 2 A/AA, 14 routes; audit tool, not shipped) | 0 violations |
| Shapes lab, independent check | Volume and surface area measured on the generated meshes match the formulas within 1% for all 6 solids |

All AI replies in these suites come from a test double or a local stub. See LIVE_AI_VALIDATION_REPORT.md for live-model status (none yet).

## 3D Explore (added 2026-11-29)

| Area | Result |
|---|---|
| Catalogue integrity: every model file exists and is valid GLB; hotspot ids unique; insights ≤ 22 words; every question's answer and hotspot valid | Pass |
| Topic search: 7 curriculum phrases map to the right model; an unrelated topic returns "no 3D model yet" | Pass |
| Shapes lab: volume / surface area / slant height for cube, cuboid, cylinder, cone, sphere, hemisphere match hand calculation; out-of-range sizes rejected; GLB served | Pass |
| Translation of insights: structure preserved; a reply with a missing hotspot is rejected; English/untested/unknown handled; no AI → 503 | Pass |
| Browser (12 checks): library, search, guided tour, hotspot tap, tell me more, progress, quiz with "show me", Kannada labels (stub) cached, shapes lab slider, lesson "See it in 3D" link, dashboards, a viewed model reopens **offline**, mobile without overflow, 3D library not loaded on other pages, no console errors | Pass (12/12) |
| Original 43 backend tests and 19 browser checks re-run after adding 3D Explore | Pass (unchanged) |

Not tested: real phones and AR; real (non-stub) translations of the insights; low-end GPUs.

## Not yet tested (to do before the demo)

1. **Live model output** for any language: translation accuracy, lesson quality per class, summary faithfulness.
2. **Fluent-speaker review** of Hindi, Kannada and Telugu output. Until then, these stay `experimental`.
3. **Real microphone** speech recognition and **installed voices** on the demo devices.
4. Tesseract `kan`/`tel` packs (not installed in the test environment, so scanned Kannada/Telugu pages were not OCR-tested).
5. The subject × class matrix in the master prompt §10 (Maths, Science, English, EVS, History, Geography, Economics, CS, Programming, AI/ML, a custom subject × Classes 3, 6, 8, 10, 12).

## Manual live-model checklist

Record provider, model, input, output and reviewer for each row here.

| # | Check | Provider/model | Result | Reviewer |
|---|---|---|---|---|
| 1 | Translate a 3-sentence science paragraph EN→HI, EN→KN, EN→TE and back | | | |
| 2 | Translate text with numbers, units, a formula and a named person | | | |
| 3 | Lesson: Mathematics/Fractions Class 3 vs Class 8 — vocabulary differs appropriately | | | |
| 4 | Lesson: Physics/Electricity Class 10, bilingual EN+KN | | | |
| 5 | Lesson: custom subject, Class 12 | | | |
| 6 | Worksheet with all 5 question types; answer key correct | | | |
| 7 | Summarise a real textbook PDF chapter (Key points, Hindi output, Class 6) and compare with the source | | | |
| 8 | Summarise a DOCX in Telugu, Exam revision notes; check that nothing was invented | | | |
| 9 | Voice: speak Hindi in Chrome, translate to English, play audio | | | |
| 10 | Assistant: follow-up “explain more simply” in Kannada | | | |

## Merge of STEMVERSE-NOVEXA (December 2026)

STEMVERSE-NOVEXA's science content, question bank, simulations, formula solver, equation balancer, elements and
"Science in my village" module were moved into BHASHA AI (`backend/app/stem/`, `routes/stem.py`, four new pages), and
real teacher and student accounts were added (`backend/app/accounts/`, `routes/accounts.py`, two new pages).

| Suite | Result |
|---|---|
| Backend pytest (all, including 33 new STEM tests and 17 new account tests) | 155 passed |
| Frontend production build | passed |
| Browser walkthrough `ui_check.py` | 21/21 |
| 3D Explore `ui_check_3d.py` | 14/14 |
| Merged features `ui_check_merged.py` | 11/11 |

A bug found by the new tests and fixed: a failed login raised its error inside the database transaction, so the
failure count was rolled back and the 10-attempt lock-out never triggered. Failures are now committed before the
error is returned (`test_wrong_password_and_lockout`).

Verified by tests: every simulation runs with its defaults and returns finite, JSON-safe values; the projectile
range matches v²sin2θ/g; village calculators match hand-worked examples (6,000 litres, 9 kWh / ₹54, 39.24 W) and stay
finite at their limits; four equations balance correctly and three bad ones get clear messages; the formula solver
only accepts formulas from its library (no free-text expressions reach SymPy); passwords and session tokens are
stored only as hashes; the cookie is httpOnly and SameSite=Lax; requests without the CSRF header are refused;
students can't create or view classes; a teacher can't delete another teacher's class; deleting an account removes
its progress.

Not tested: the STEM content and question bank against current NCERT books; AI translation of STEM text with a live
model; accounts under real network conditions (HTTPS, several server processes).

## STEM content check (3 December 2026)

What was checked, and how:

- Question bank (83 questions): every answer read and checked by hand for correctness; an automated test confirms every multiple-choice answer is one of at least three distinct options, ids are unique and every question belongs to a real topic. No wrong answers were found. One teaching note: the "lactic acid causes cramps" question follows the NCERT Class 10 wording.
- Numeric question generators (27 types): a new test recomputes the answer of 300 generated questions of every type from the numbers in the question text, independently of the generator code (8,100 questions). All matched. Three generators printed maths badly, now fixed: roots and slopes with negative numbers ("x − -1", "−3 − -3" now read "(x + 1)" and "(−3)"), "10⁻6" now "10⁻⁶", and "12x^1" now "12x". A test now blocks these patterns. Typed answers with a typographic minus (−5) were marked wrong; they are now accepted.
- Topic text (39 topics × 3 levels): read for factual errors. One outdated fact corrected: the small intestine's surface area is about 30 m², not "a tennis court".
- NCERT links: the original links named the old books for Classes 6 to 9 (for example "Force and Pressure", "Friction", "Knowing Our Numbers"), which NCERT has replaced. Every topic now links to chapters in the 2026-27 books: Curiosity and Ganita Prakash (Classes 6 to 8), Exploration and Ganita Manjari Part I (Class 9) and the current rationalised books (Classes 10 to 12), stored in `backend/app/stem/ncert.py`. Tests check that every link points at a real chapter number, that chapter counts match the books, and that no removed chapter (such as Class 10 "Periodic Classification of Elements") is linked. Chapter titles were taken from NCERT-based listings, not the NCERT PDFs themselves, which this workspace cannot download; spot-check a few against ncert.nic.in.

Results after the changes: backend 287 passed (132 new content tests); browser suites 21/21, 14/14 and 11/11.

## Live AI check: not run here

The workspace's network blocks Google's API (`generativelanguage.googleapis.com` is not on its allowlist), so no live call could be made from it. Running it on the team's computer was not possible in this session either. `backend/tools/live_check_stem.py` is ready: with a key in `backend/.env` it translates 12 STEM and village explanations into Hindi, Kannada and Telugu (36 calls), checks script, numbers and formulas automatically, and writes a report with columns for a fluent speaker. Dry-run against the test stub: it ran end to end and correctly flagged all 36 stub outputs as wrong-script.

## Two-service split for the PRD (2026-12-03)

- Phase 1 Translation: 35 passed (pytest), including a separate-process start with the education libraries blocked.
- Phase 2 Education: 303 passed (pytest), with Phase 1 replaced by a test double; a marked test uses the real Phase 1 app.
- Browser checks against both backends and the [STUB] model: ui_check 21/21, ui_check_3d 17/17 (Three.js viewer, classic fallback, Discover, Match and Challenge rounds), ui_check_merged 11/11.
- Phase 1 stopped: Phase 2 health reports translation not reachable; 3D and STEM still served. Phase 2 stopped: Phase 1 still translates and detects language.
- Not run: any live AI call. See LIVE_AI_VALIDATION_REPORT.md.
