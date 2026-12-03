# Master prompt: BHASHA AI with village STEM, logins, voice, OCR, pictures and 3D

Copy everything below the line into your AI coding assistant (Claude Code, Copilot or similar) at the event, one phase at a time. It describes what to build. It contains no code, so the code is written by the team during the hackathon, as the CodeRush rules require.

Before using it, check with the coordinators that AI coding tools are allowed, and read section 0.

---

## 0. Rules you must follow while building

You are helping Team Vidya Vertex (Hardhik Kavali, Hrishikesh S P, Gooty Vamshi Reddy, B Mohan Krishna) build BHASHA AI during the 24-hour CodeRush hackathon at Ignitron 2K26, GM University, EdTech domain.

- Write new code in this repository only. The folders `reference/bhasha-ai` and `reference/stemverse-novexa` are for reading ideas, not for copying files. Don't paste code from them.
- Work in small steps that each run. After each step, tell me which files changed so the right team member can commit them from their own GitHub account.
- Never put an API key in frontend code, in git, in screenshots or in the README. Keys live only in `backend/.env`, which is in `.gitignore`.
- Never fake AI output in the app. If no provider is configured, show a clear "AI not configured" message. Test doubles belong only in tests.
- Never build fake login. Accounts must use real password hashing, server-side sessions or signed tokens, and role checks on every protected endpoint.
- Never say a feature works unless it has been run. Keep a status table: built / automated test passed / tested with live AI / reviewed by a fluent speaker / not tested.
- Don't weaken validation to make a test pass. Fix the cause.
- Prefer few dependencies. Ask before adding a large one.
- British/Indian spelling in all user-facing English (colour, summarise).

## 1. What BHASHA AI is

A web app that helps Indian school students (Classes 1 to 12, often rural, on shared low-end Android phones with weak internet) learn in their own language, and helps teachers make material in those languages. Tagline: "Bridging Languages. Empowering Learning."

Languages for the prototype: English, Hindi, Kannada, Telugu. Every language and feature has a status in one registry (Verified, Experimental, Not tested, Unavailable). Nothing is called Verified until a fluent speaker has reviewed real output.

Stack: React 18 + Vite + Tailwind CSS on the frontend, FastAPI + Pydantic on the backend, SQLite for accounts and class data (with a note that production needs PostgreSQL), IndexedDB plus a service worker for offline use, model-viewer for 3D (.glb files).

## 2. Accounts: teacher login and student login

Build real authentication with two roles, teacher and student.

- Sign up and log in with username and password. Hash passwords with argon2 or bcrypt (or PBKDF2-SHA256 with at least 600,000 iterations if no new library is allowed). Store a session in an httpOnly, SameSite=Lax cookie. Add a CSRF check for state-changing requests.
- Teachers create a class and get a 6-character class code. Students join a class with the code. A student can belong to one class in the prototype.
- Role checks on the server for every endpoint. A student must never be able to read answer keys or other students' scores.
- Rate-limit login attempts per username and per IP. Lock out for 15 minutes after 10 failures.
- Demo accounts only when `SEED_DEMO_ACCOUNTS=1` in `.env`, off by default, with the passwords printed only in the server console.
- Students under 18: show a short notice at sign-up that the account should be created with a parent's or teacher's permission. In the README, record that India's DPDP Rules need verifiable parental consent for children's data, that this prototype does not yet implement it, and that use through a school is the intended route.
- Settings page: change password, delete my account (which deletes their data), log out.

### Teacher interface

- Dashboard: my classes, class codes, number of students, recent activity.
- Create content: lesson generator (bilingual side by side), worksheet with separate answer key, quiz, flashcards, summary of an uploaded chapter. Everything can be edited before sharing.
- Assign content to a class with a due date. Answer keys are visible only to teachers.
- Class progress: per student, quizzes taken, score, the concepts they missed. No public leaderboard.
- Review queue: AI-generated content and translations flagged by students, with the original and the correction side by side.

### Student interface

- Dashboard: assigned work, continue where I left off, my progress, language switcher always visible.
- Learn: assigned lessons in my language, with Listen and with a bilingual view if the teacher enabled it.
- Practice: quizzes with adaptive difficulty (80% or more moves up a level, 40% or less moves down), flashcards.
- Ask: learning assistant chat, "Ask about this chapter", photo of a page or notes (OCR).
- Explore: 3D models and the village science module.
- Saved: everything saved opens offline.

## 3. Multilingual everything

There are two kinds of text and they must be handled differently.

1. Interface text (buttons, menus, messages, errors): stored in translation files `frontend/src/i18n/{en,hi,kn,te}.json`. No hardcoded English strings in components. Use Noto Sans Devanagari, Noto Sans Kannada and Noto Sans Telugu. Add a check script that lists keys missing from any language file. Interface translations should be written or checked by a team member or friend who speaks the language, not only by AI, and the language registry shows which files have been reviewed.
2. Learning content (lessons, quizzes, summaries, chat, 3D labels): translated by the AI through the backend translation service. Keep numbers, formulas, units, names and paragraph breaks exactly. Compare numbers before and after (including Devanagari, Kannada and Telugu digits) and warn if any go missing. Structured content (quizzes, worksheets) must come back with the same structure or be rejected.

Conversion errors to handle and show plainly in the user's language:
- AI provider not configured, rate-limited, timed out or returned broken JSON (retry once, then a clear message).
- Language not allowed by the registry for that feature.
- Translation dropped numbers or changed the structure.
- Text too long (split into parts automatically; tell the user if still too long).
- No voice installed for that language on this device.
- Speech recognition not supported in this browser.
- Photo unreadable or OCR returned nothing.
- Offline: AI features disabled with a banner; saved content still opens.
- Mixed-script input (for example Kannada typed in Latin letters): detect and suggest the right language.

Every AI result shows which provider and model made it and a "teacher review recommended" note.

## 4. Voice

- Speech to text: browser Web Speech API where supported (Chrome, Edge). Show the words as they are recognised so the student can correct them. If unsupported, say so and offer typing. Never record or store audio.
- Text to speech: backend `POST /api/tts` with `{text, lang}`. Split text at sentence ends (। . ?). Cache audio by a hash of provider, model, voice, language and text, convert to a small format (opus or mp3), serve with long cache headers so the service worker can replay it offline. Provider is set in `.env` (Gemini TTS for the demo; Google Cloud TTS, Sarvam or Azure later). Fallback: browser speechSynthesis with a matching voice; if none, show text only. Never read Kannada with an English voice.
- Pre-generate audio for fixed lesson text and 3D labels so most playback needs no AI call.

## 5. Animation

- Voice: an animated waveform or pulsing ring while listening, and a speaking indicator (animated bars) while audio plays, synced to play/pause.
- Small, purposeful motion only: page transitions, card flip for flashcards, progress fill on quizzes, a gentle celebration when a topic is completed.
- Respect `prefers-reduced-motion` and add a "Reduce motion / save data" switch in settings that also turns off auto-rotating 3D.
- CSS and SVG animation first. No heavy animation library unless the team agrees.

## 6. 3D models

- Keep the existing approach: models built from simple shapes in code (Python trimesh script) and exported as .glb, shown with model-viewer, lazy-loaded only on the 3D pages.
- Each model has numbered hotspots, one short insight per part (translated and readable aloud), "Tell me more" for older classes, a guided tour, three quiz questions and a note saying where it is not to scale.
- Existing topics: carbon atom, water, methane, DNA, animal cell, plant cell, Earth's layers, solar system, plus the Shapes lab (cube, cuboid, cylinder, cone, sphere, hemisphere) with exact formulas.
- New village models: house roof with gutter, first-flush pipe and storage tank; rooftop solar panel with inverter and battery; hand pump (cut-away showing piston and valves); simple house wiring with switch, bulb, fuse and meter.
- Keep each .glb small (under about 500 KB), self-host any Draco or KTX2 decoders for offline use, show a poster image while loading.
- AR "View in your room" on supported phones, marked as not yet tested on real devices.

## 7. Science in my village (idea from STEMVERSE-NOVEXA, rebuilt here)

Four topics done properly rather than eight done thinly: rainwater harvesting, rooftop solar, household electricity, hand pumps and water pressure.

For each topic:
- Explanation at three levels (Classes 3 to 5, 6 to 8, 9 to 12), with an example from village life, in the student's language, with Listen.
- A calculator using fixed formulas, never AI:
  - Rainwater: litres = rainfall (mm) x roof area (m²) x runoff coefficient (tile 0.8 to 0.9, metal sheet 0.7 to 0.9, concrete 0.6 to 0.8).
  - Solar: daily units = system size (kWp) x 4 to 5.5; about 10 m² of shade-free roof per kW (MNRE figures).
  - Electricity: units = sum of watts x hours a day x days / 1000; bill = units x tariff the user enters + fixed charge.
  - Pumps: pressure p = ρgh; explain why a suction pump can't lift water more than about 10 m.
  Label every result "learning estimate, not engineering advice".
- A small SVG simulation (tank filling, circuit with switches) using a predict, try, explain sequence.
- One 3D model and three quiz questions.
- A suggested hands-on activity, because evidence shows simulations work best alongside real activity.
- Tag content by concept and give the matching NCERT chapter as a hint, marked "verify against your textbook".

## 8. Image to text (photo of a page or notes)

- Mobile camera capture with `<input type="file" accept="image/*" capture="environment">`.
- In the browser: fix orientation, resize the long edge to about 1,800 px, re-save as JPEG (this strips GPS and EXIF data).
- Backend `POST /api/ocr`: check type and size, strip metadata again, call the provider (Gemini Flash for the demo) asking for verbatim text with no correction or translation, `[?]` for unreadable parts, temperature 0, capped output, JSON reply. Don't store the image.
- Show the photo beside an editable transcript. Only after the student confirms can it be summarised, translated, explained or read aloud.
- Offline fallback for printed pages: Tesseract (server) or Tesseract.js (browser) with Hindi, Kannada and Telugu data.

## 9. Text to image (illustrations)

- Generate images with no words in them. Add labels in the app as HTML or SVG text, so one image works in all four languages and the labels are always spelled correctly.
- Generate images ahead of time for a fixed list of topics, have a teacher review them, store as WebP, cache for offline. Never generate images live for students.
- Show an "AI-generated illustration" badge. Gemini images carry a SynthID watermark.
- Labelled science diagrams (parts of a flower, a circuit) should be drawn as SVG by code or taken from openly licensed sources (Wikimedia Commons CC0 or CC BY with attribution), not generated as pictures. Don't use NCERT illustrations; they are copyrighted.
- Gemini image models have no free tier, so this needs a billed key with a spending cap. No public endpoint that generates images.

## 10. API keys and providers

- One `backend/.env` with `LLM_PROVIDER`, `GEMINI_API_KEY` (and optional keys for other providers), `TTS_PROVIDER`, `OCR_PROVIDER`, `IMAGE_PROVIDER`, `SEED_DEMO_ACCOUNTS`, `SESSION_SECRET`.
- `.env.example` with empty values and a comment for each.
- A provider switch for each feature, so changing provider is a setting, not a rewrite.
- Rate limits on every AI endpoint per user and per IP.
- README warning: Gemini API terms say users must be 18 or over and the API must not be used in a service likely to be accessed by under-18s. The demo is run by adults on sample content. Real use with students needs a provider and contract that allow it.

## 11. Offline and low bandwidth

- Service worker caches the app, interface translations, saved items, viewed 3D models, cached audio and approved images. Never cache AI requests or anything private to another user.
- A clear offline banner; AI buttons disabled with a reason.
- Data-saver switch: no auto-rotation, smaller images, no autoplay audio.

## 12. Testing and acceptance

- Backend tests (pytest) for: auth (hashing, wrong password, lockout, role checks, a student can't read answer keys), every new endpoint's validation, calculator formulas against hand-worked examples, TTS cache behaviour, OCR size and type limits, translation number checks, structure checks.
- Browser checks (Playwright) for: teacher signs up, creates a class, generates and assigns a lesson; student joins with the code, opens the lesson in Kannada, presses Listen, takes a quiz; offline reopening of saved work; a phone-sized screen.
- Accessibility: axe-core with no violations on every page; keyboard use; visible focus; contrast.
- A live check with a real key for each language, with results written to a report and never claimed as reviewed until a fluent speaker has checked them.
- Final status table in the README, honestly filled in.

## 13. Order of work across the three hackathon phases

Each member commits at least once in every phase, from their own account, on their own branch.

Phase 1
- Hardhik: backend skeleton, settings, provider switch, accounts and roles.
- Hrishikesh: React shell, routing, i18n files and language switcher, login and sign-up screens.
- Vamshi: translation service with number and structure checks; document extraction.
- Mohan Krishna: test setup, first auth tests, 3D viewer page with two existing models.

Phase 2
- Hardhik: lesson, quiz and assistant endpoints; TTS endpoint with caching.
- Hrishikesh: teacher and student dashboards, class code flow, voice animations.
- Vamshi: OCR endpoint and the photo-to-text screen; village topic texts at three levels.
- Mohan Krishna: village 3D models, calculators with tests.

Phase 3
- Hardhik: image pre-generation script and approved image set; README and API docs.
- Hrishikesh: offline polish, reduced-motion and data-saver settings, phone layout.
- Vamshi: live checks in Hindi, Kannada, Telugu; record what fails.
- Mohan Krishna: full browser test run, accessibility check, demo rehearsal, backup video.

Feature freeze 4 hours before the end. After that, only real bug fixes.

## 14. Deliverables

Working app, README (setup, technologies, honest status table, limits, how keys are handled), `.env.example`, tests that pass, a short demo script, and the language capability table.
