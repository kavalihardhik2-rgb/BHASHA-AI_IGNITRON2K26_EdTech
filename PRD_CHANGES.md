# What changed for the PRD, and why

This file maps each part of docs/PRD.md to what was built, what was tested, and what is still open. Nothing is marked done because its screen exists; "tested" below means an automated test or browser check ran and passed in the build workspace. No test in this list used a live AI model: the workspace could not reach the AI providers. AI replies in tests come from a test double or a local stub that marks its text [STUB].

## Two independent backends

Before: one FastAPI app on port 8000 did everything.

Now:
- `backend/phase1_translation` (port 8001) does translation only. It has its own requirements, `.env`, tests and live evaluation tool. A test starts it in a separate process with the education libraries blocked, to prove it does not depend on them.
- `backend/phase2_education` (port 8002) does lessons, worksheets, quizzes, flashcards, the assistant, the summariser, STEM Lab, village science, 3D Explore and accounts. It never translates by itself: when it needs a second language it calls Phase 1 over HTTP through `app/services/translation_client.py`. If Phase 1 is down, those calls return a clear "translation unavailable" error (503) and everything else keeps working.
- `backend/shared` holds code both use (settings, AI provider adapters, error types, language registry, app factory). It is a library, not a third service.
- Accounts and classes belong to Phase 2 only.

Tested: Phase 1, 35 tests; Phase 2, 300+ tests. In the browser, with Phase 1 stopped, Phase 2 health reports translation as not reachable and the 3D, STEM and lesson pages still load. With Phase 2 stopped, Phase 1 still translates and detects language.

## Frontend with two API clients

- `src/services/translationApi.js` talks to Phase 1, `src/services/api.js` to Phase 2, both through `httpClient.js` (request IDs, timeouts, error messages that name which service failed).
- Addresses come from `VITE_TRANSLATION_API_BASE_URL` and `VITE_EDUCATION_API_BASE_URL`. No key ever reaches the browser.
- Each service's health is checked on its own every 60 seconds. A banner names the service that is down and only its buttons are disabled.
- New `/status` page: both services, their AI provider and model, usage counts, and a "Test AI now" button that sends one tiny real request (a key being present is not treated as proof that it works).

## Translation features (Phase 1)

- Context: subject, class, topic, and a mode (literal, simple, classroom, advanced).
- Meaning Lock glossary: reviewed subject terms (for example "cell" in biology versus physics) are passed to the model; ambiguous terms are only locked when a subject is given.
- Accuracy Guardian: after each translation the server checks numbers, units, formulas, paragraph count, script and glossary terms, and shows a warning list. It does not claim the meaning is right.
- Language detection: by script first, then the AI only for scripts shared by several languages (Devanagari, for example).
- "Flag as inaccurate" is stored on the server (JSON lines, no personal data) with a summary endpoint.
- Structured translation for lessons, worksheets and 3D labels, with a check that the translated JSON has the same shape.
- Per-language status is honest: English, Hindi, Kannada and Telugu are "experimental"; the ten other target languages in the PRD are listed with a target release and are "untested" until someone checks them.

## 3D with Three.js

- New `ThreeViewer.jsx` (Three.js 0.183, loaded only on model pages): rotate, zoom, pan, keyboard, numbered hotspots that follow the model, reset view, reduced motion, capped pixel ratio for low-end phones, full clean-up on leaving.
- The older model-viewer stays as "Classic viewer with AR" for "View in your room".
- The library now shows icons instead of eight live 3D previews, so nothing heavy downloads until a model is opened.
- Every model has provenance (how it was made, sources for its proportions, licence, what is not to scale).
- The existing eight models and six maths solids were kept, not replaced.

Tested: 17 browser checks, including drag-to-rotate, keyboard, reset, the classic fallback and all three challenge modes.

## Gamification engine

One engine works for every model from its own data: Discover (tap the part named), Match (label to description) and Challenge (quick questions). The server makes each round, signs it, and checks the answers, so answers are never in the page. A logged-in student's result is recorded once per round, and parts they got wrong appear in the teacher's "needs help" list.

## Class code security

Teachers can replace a class code ("New code") so a leaked code stops working. Joining is rate limited and locked for 15 minutes after 10 wrong codes.

## Not built yet

These PRD items are not in this version, and the app does not pretend they are:
- live multilingual classroom over WebSocket;
- server-side speech-to-text and text-to-speech (the browser's speech is still used);
- verified quality for the ten extra languages;
- React Three Fiber and professionally modelled (Blender) assets;
- an admin role, and PostgreSQL instead of SQLite.

## Before the demo

1. Run `scripts/setup_keys.ps1` (or `.sh`) with your key.
2. Start both backends and the frontend, open `/status`, press "Test AI now" on both.
3. Run `python tools/live_eval.py --limit 5` in each backend and look at the output.
4. Rotate any key that has been pasted into a chat or document.
