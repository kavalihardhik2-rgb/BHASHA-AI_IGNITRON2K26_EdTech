# BHASHA AI

**Bridging Languages. Empowering Learning.** A multilingual, AI-powered learning platform for Indian classrooms. Teachers create bilingual lessons, worksheets, quizzes and flashcards, run classes and see their students' progress. Students ask questions, summarise textbook chapters, explore science through topics, simulations, 3D models and their own village, and revise in the language they understand best.

This version merges the team's STEMVERSE-NOVEXA project into BHASHA AI as one app: its science content, simulations, question bank, chemistry and formula tools and "Science in my village" module now run inside BHASHA AI's FastAPI backend and React frontend, together with real teacher and student accounts.

> **Status:** working prototype. Every module is connected end to end and covered by automated tests, but the AI output has **not yet been checked with a live model or reviewed by fluent speakers**. See [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md).

## Features

| Module | What it does |
|---|---|
| Translator | Text translation with auto-detect, editable output, “flag as inaccurate”, pronunciation guide, listen, save |
| Voice translation | Speak → editable transcript → translation → spoken output (Chrome/Edge Web Speech API) |
| Lesson generator | Any subject (presets or custom), Classes 1–12, difficulty, length; bilingual side-by-side view; edit; “ask the AI to change it”; .docx export; print |
| Worksheet generator | MCQ, fill in the blanks, true/false, short and long answer; answer key on a separate tab; bilingual copy; .docx |
| Quizzes | One question at a time with instant feedback; scores kept on the device; difficulty suggestion based on the last score |
| Flashcards | From a topic or pasted notes; flip; mark known/still learning |
| Learning assistant | Chat matched to class, subject and language; quick follow-ups; voice input |
| Summariser | Paste text or upload PDF/DOCX/TXT; short, detailed, key points, definitions, exam revision notes; any output language; level-adapted; shows the original alongside; extraction report; OCR for scanned PDFs if Tesseract is installed |
| 3D Explore | 8 interactive 3D models (carbon atom, water, methane, DNA, animal cell, plant cell, layers of the Earth, solar system): rotate, zoom, tap numbered parts for one-line insights, guided tour, "Tell me more", listen, 3 quick questions, AR on supported phones; insights in the student's language (AI-translated, labelled); a maths **Shapes lab** with exact volume and surface area for solids built to the student's own measurements; a "See it in 3D" link on lessons that match a model |
| STEM Lab: science topics | 39 Physics, Chemistry, Biology and Maths topics (Classes 6 to 12), each at three levels (Explorer, Discoverer, Innovator) with formulas, an everyday example, an indicative NCERT chapter link, read-aloud, AI translation into Hindi, Kannada or Telugu, and practice questions from a built-in bank of 83 questions plus generated numeric ones (graded by the server, no AI) |
| STEM Lab: simulations | 19 simulations (projectile, free fall, friction, pendulum, waves, refraction with a ray diagram, circuits, magnets, gas laws, photoelectric effect, reaction rate, pH, photosynthesis, predator and prey, bacteria, natural selection, oxygen in water, dice, sampling). Sliders, a live graph, key values and stated assumptions. Calculated from equations, labelled as simulated |
| Science in my village | 8 rural topics (irrigation, solar, rainwater harvesting, biogas, pumps, weather, farming technology, household electricity) at three levels with a village example, an activity, read-aloud and translation; 5 calculators with fixed formulas (labelled as learning estimates); a check question per topic |
| Chemistry and formulas | Equation balancer (linear algebra), periodic table of all 118 elements with configurations, uses and facts, and a step-by-step formula solver for a fixed library of physics, chemistry and maths formulas |
| Teacher and student accounts | Optional. Sign up as a teacher or student (hashed passwords, httpOnly session cookie, CSRF header, lock-out after 10 failed logins). Teachers create classes with a 6-character code and see each student's activities, score and topics they find hard. Students join with the code; STEM practice, village checks and quiz scores are recorded for their teacher. Change password, delete account. Every learning tool still works without logging in |
| Saved materials | Stored on the device (IndexedDB) and openable offline |
| Language settings | Capability matrix for 24 languages × 7 capabilities, per-device voice check, untested-language opt-in |

## Run it

Requirements: Python 3.10+, Node 18+, and an API key for **one** AI provider.

```bash
# 1. Backend
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                     # then add ONE key (see below)
uvicorn app.main:app --reload --port 8000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                                              # open http://localhost:5173
```

**Single-server mode (for the demo):** run `npm run build` in `frontend/`, then start only the backend and open http://localhost:8000. The backend serves the built app; offline support (service worker) is active only in this mode.

### Teacher and student accounts

Accounts are stored in `backend/data/bhasha.db` (created automatically, excluded from git). For a demo, set
`SEED_DEMO_ACCOUNTS=1` in `backend/.env`: the server then prints a demo teacher and a demo student with random
passwords in its console. Keep it `0` for real use.

### Configure an AI provider

Edit `backend/.env` and set one of:

| Provider | Settings |
|---|---|
| Anthropic Claude | `ANTHROPIC_API_KEY=...` (model: `ANTHROPIC_MODEL`) |
| Google Gemini (has a free tier) | `GEMINI_API_KEY=...` (model: `GEMINI_MODEL`) |
| OpenAI / Groq / OpenRouter | `OPENAI_API_KEY=...`, `OPENAI_BASE_URL=...`, `OPENAI_MODEL=...` |
| Local Ollama | `LLM_PROVIDER=openai_compatible`, `OPENAI_BASE_URL=http://localhost:11434/v1`, `OPENAI_MODEL=<model>` |

Check that the default model names in `.env.example` are still current for your provider. Keys stay on the server and are never sent to the browser. Without a key, the app still runs, shows a banner, and disables AI buttons. Saved materials and settings still work.

### Optional: OCR for scanned PDFs

Install [Tesseract](https://tesseract-ocr.github.io/tessdoc/Installation.html) with the `eng`, `hin`, `kan` and `tel` language packs. The backend detects it automatically (`/api/health` shows which languages are available). Without it, scanned pages are reported as unreadable and are never “summarised”.

## 3D Explore: editing or adding models

The models, hotspot positions, insights and questions all live in `backend/tools/build_models.py`. After editing it, run:

```bash
cd backend
python tools/build_models.py      # rewrites frontend/public/models/*.glb and app/models3d/catalogue.json
```

To use a professionally made model instead, put the `.glb` file in `frontend/public/models/`, add an entry with hotspots to the script, and check its licence allows reuse.

## Tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest                                   # 287 backend tests (no API key needed)

# End-to-end UI walkthrough (needs Chrome + `pip install playwright`)
python tests/e2e/stub_llm_server.py &    # TEST-ONLY stub, replies are marked [STUB]
RATE_LIMIT_PER_MINUTE=1000 LLM_PROVIDER=openai_compatible OPENAI_BASE_URL=http://127.0.0.1:9100/v1 \
  OPENAI_MODEL=stub uvicorn app.main:app --port 8000 &
python -I tests/e2e/ui_check.py          # 21 checks; set CHROME=/path/to/chrome if needed
python -I tests/e2e/ui_check_3d.py       # 14 checks for 3D Explore
ACCOUNTS_DB=/tmp/e2e.db                   # (start the server with a fresh accounts file for the next one)
python -I tests/e2e/ui_check_merged.py   # 11 checks: accounts, classes, STEM Lab, simulations, village, chemistry
```

## Live AI evaluation (needs a real key)

```bash
cd backend
python tools/live_eval.py --limit 5      # quick try; drop --limit for the full set
```

Results go to `docs/live_eval_runs/`.

Quick check of the STEM Lab translations (36 calls, a few minutes):

```bash
python tools/live_check_stem.py
```

It checks that every Hindi, Kannada and Telugu translation is in the right script and keeps every number and formula, and writes `docs/live_eval_runs/<date>_stem_check.md` for a fluent speaker to rate. Have a fluent speaker fill the rating columns, then update `docs/LIVE_AI_VALIDATION_REPORT.md`.

## Project layout

```
backend/app/
  main.py                 FastAPI app, error handling, rate limit, serves frontend/dist
  routes/api.py           HTTP endpoints (thin)
  language_registry/      languages.json + capability gate
  catalogue/              subject presets + academic levels
  services/llm/           provider adapters + validated JSON generation
  services/translation/   translation service
  services/learning/      prompts, lessons, worksheets, quizzes, flashcards, assistant
  services/documents/     PDF/DOCX/TXT extraction, OCR, chunking, .docx export
  services/summarizer/    map-reduce summariser
  models3d/               3D Explore catalogue (generated) and the shapes lab
  routes/models3d.py      3D Explore endpoints
  stem/                   STEM Lab content and engines from STEMVERSE-NOVEXA (topics, question bank, simulations,
                          formula solver, equation balancer, elements, village topics and calculators)
  routes/stem.py          STEM Lab endpoints (no AI)
  accounts/store.py       SQLite accounts, sessions, classes, progress (file: backend/data/bhasha.db)
  routes/accounts.py      login, sign-up, classes, progress
backend/tools/build_models.py   builds the 3D models (.glb) and their hotspots, insights and questions
frontend/public/models/ the generated 3D model files
frontend/src/
  pages/                  one file per screen
  components/             shared UI, language selector, viewers/editors
  services/               api client, IndexedDB store, speech
docs/                     PRD, architecture, rules, design system, tasks, memory, test report
```

## Honest limitations

- Translation and content generation quality depend on the configured model and have not been measured yet.
- Only English, Hindi, Kannada and Telugu are enabled by default, and all are marked **Experimental** until reviewed. Other languages are “Not tested” and must be enabled explicitly.
- Speech recognition needs Chrome or Edge, and audio is processed by the browser vendor's speech service. Spoken output needs a voice installed on the device.
- Offline mode covers **saved materials only**. Translation and generation need a connection.
- Saved materials live in one browser. Accounts store only classes and scores on the server; lessons and notes are not synced between devices.
- Generated content is not curriculum-approved. Teachers should review it before use.
- Accounts are real but simple: SQLite on one server, no email verification or password reset by email, no parental-consent flow. India's DPDP Rules require verifiable parental consent for children's data, so real use with students should go through a school. Use HTTPS and set `COOKIE_SECURE=1` before putting it on a network.
- Teachers can't yet assign specific lessons or set quizzes for a class; the class view shows practice activity only.
- STEM topic text, village topics and the question bank are in English; other languages come from AI translation on request. The question bank and STEM text come from the STEMVERSE-NOVEXA project. They were checked in December 2026 (answers, 8,100 generated questions recomputed independently, text read for errors) and the textbook links now follow the 2026-27 NCERT books; see docs/TEST_REPORT.md. A teacher should still review content before class, and state boards may use different books.
- Not carried over from STEMVERSE-NOVEXA: games, guided virtual labs with PDF reports, the EVA assistant (BHASHA AI's learning assistant covers this), the admin dashboard, XP and badges, and its Plotly 3D organ models.
- Nothing has been tested with a live AI model yet (docs/LIVE_AI_VALIDATION_REPORT.md).
- **3D models are simplified** and built in code. Proportions are sensible (bond angles, Earth's layer depths, 10 base pairs per DNA turn), and each model says where it is not to scale (atom nucleus, Earth's crust, the solar system). They are not medical- or research-grade.
- 3D Explore covers 8 topics plus 6 maths solids. A topic without a model is reported as "no 3D model yet"; nothing is generated on the fly.
- The English insights are hand-written; translations are made by the AI provider, cached on the device, and marked as not yet reviewed.
- AR ("View in your room") appears only on supported phones (mostly Android Chrome with ARCore, or iPhone Safari) and needs HTTPS when the app is hosted.

## Demo script (about 5 minutes)

1. **Home → Language settings:** show the capability matrix and explain what “Experimental” means.
2. **Lesson generator:** Mathematics → Fractions, Class 5, English + Kannada. Generate, view side by side, edit a line, click “Make it simpler”, then save.
3. **Create worksheet from this →** toggle between the student sheet and the answer key, then download the .docx.
4. **Summariser:** upload a textbook PDF chapter, choose Key points, Hindi, Class 6. Show the extraction report and the original side by side.
5. **Student → Quiz:** answer 5 questions and show the feedback and the next-difficulty suggestion.
6. **Translator → Voice:** speak a sentence in Hindi and play the English audio.
6b. **3D Explore → Animal cell:** start the guided tour, switch the language to Kannada, tap "Listen", answer one quick question.
7. **Turn off Wi-Fi → Saved materials:** open the saved lesson offline.
