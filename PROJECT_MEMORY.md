# Project Memory

## 1. Project Identity

**Name:** BHASHA AI  
**Tagline:** Bridging Languages. Empowering Learning.  
**Category:** AI for Education & Smart Learning  
**Project type:** Software-only multilingual education platform  
**Initial context:** CODE RUSH 24-hour hackathon

## 2. Project Purpose

BHASHA AI aims to reduce language barriers in education. It helps teachers translate lesson content, create bilingual learning materials and use supported speech features. It also provides students with multilingual lessons and basic interactive learning activities.

The project should be more than a generic translator: its core purpose is educational communication and learning.

## 3. Source Problem Statement Context

The project idea was selected after reviewing SIH26042, titled:

**AI-Powered Vernacular Pedagogy and Real-Time Translation Tool for Mother Tongue-Based Primary Education.**

The SIH statement describes a need to help teachers deliver primary education in languages students understand. It identifies Ho, Mundari and Santhali and calls for translation, voice-to-voice interaction, bilingual worksheets, visual flashcards and offline operation.

The current product direction deliberately sets aside those three SIH-specific languages and explores broader Indian-language support instead. The project remains aligned with the wider education and multilingual-learning problem, but the language scope has been broadened by the team.

## 4. Language Direction

### Initial prototype priorities
- English
- Hindi
- Kannada
- Telugu

### Proposed Indian-language expansion
- Tamil
- Malayalam
- Bengali
- Marathi
- Gujarati
- Punjabi
- Odia
- Assamese
- Urdu
- Sanskrit
- Kashmiri
- Nepali
- Konkani
- Manipuri (Meitei)

### Possible international expansion
- French
- Spanish
- German
- Japanese
- Chinese
- Arabic

This is a proposed catalogue, not a claim that all languages are currently integrated.

Ho, Mundari and Santhali are intentionally outside the initial language shortlist in the current project direction. They may be revisited later if the team chooses to align more closely with the original SIH target languages.

## 5. Language Support Principle

A language name in the catalogue does not guarantee every capability.

Track these separately for each language:
- Text translation.
- Speech-to-text.
- Text-to-speech.
- Pronunciation support.
- Offline saved-content access.
- Offline translation/generation.

Use the statuses:
- Verified
- Experimental
- Not tested
- Unavailable

Do not claim universal language coverage until each capability has been tested.

## 6. Main Modules

1. Multilingual text translator.
2. Voice translation where supported.
3. AI lesson generator.
4. Bilingual worksheet and flashcard generator.
5. Student quizzes and feedback.
6. Teacher workspace and saved materials.
7. Optional offline access to previously saved content.

## 7. Core Product Workflow

```text
Teacher selects subject, topic and learner level
                    |
          Selects source and target language
                    |
       Generates or enters educational content
                    |
        Translates / formats bilingual lesson
                    |
             Teacher reviews content
                    |
       Creates worksheet or student quiz
                    |
          Student learns and responds
```

Voice translation is an additional workflow and should be added only for verified language capabilities.

## 8. Proposed Technology Stack

- Frontend: React.js.
- Styling: Tailwind CSS.
- Backend: Python + FastAPI.
- Translation: Provider adapter or validated model.
- Speech: Speech-to-text and text-to-speech services selected after language testing.
- Lesson generation: LLM API.
- Database: Supabase or Firebase; choose one for the prototype.
- Offline saved content: Browser storage/service worker if time permits.

These are proposed choices. No integration should be described as completed until it exists in the codebase and has been tested.

## 9. Hackathon Scope

### Must-have
- Language selection.
- Text translation for verified pairs.
- AI lesson generation.
- Bilingual lesson display.
- Worksheet or quiz generation.
- Teacher review/editing.

### Stretch
- Voice translation.
- Flashcards.
- Adaptive quiz difficulty.
- Saved lessons.
- Offline access to saved content.

## 10. Important Product Decisions

- Build a configurable, language-independent architecture.
- Prioritise Indian languages beyond the SIH-specific language shortlist.
- Keep international languages as a future extension.
- Do not imply all language pairs or speech features work.
- Prefer one reliable end-to-end demo over many incomplete features.
- Teacher review is required for generated educational material.
- Offline saved content must not be confused with offline AI generation.

## 11. Risks and Limitations

- Translation quality differs by language pair and subject.
- Some languages may have limited speech or text resources.
- AI-generated lessons and translations can contain errors.
- API rate limits, cost and internet access may affect the demo.
- Offline generation is significantly more demanding than offline access to saved material.
- Student privacy must be considered, especially for voice recordings and quiz records.

## 12. Current Status

**Prototype implemented (2026-11-22). Not yet tested against a live AI model.**

All modules below exist in the codebase and are connected end to end (React frontend → FastAPI backend → LLM provider adapter). They were tested with automated backend tests and a headless-browser walkthrough using a *test-only stub* of an OpenAI-compatible endpoint (see `docs/TEST_REPORT.md`). No real API key was available during the build, so **the quality of AI output (lessons, translations, summaries) in any language has not been observed yet.** The first job for the team is to add a key and run the manual checklist in `docs/TEST_REPORT.md`.

| Module | Status |
|---|---|
| Language capability registry (24 languages × 7 capabilities) | Implemented, tested |
| Subject catalogue (7 groups) + custom subject/chapter/topic | Implemented, tested |
| Text translator (auto-detect, edit, flag, copy, save, pronunciation guide) | Implemented, wiring tested; output quality untested |
| Voice translation (browser Web Speech API STT + TTS) | Implemented; typed-transcript path tested; real microphone not tested (no mic in CI) |
| Lesson generator (bilingual, edit, AI refine, regenerate, .docx, print) | Implemented, wiring tested |
| Worksheet generator (5 question types, separate answer key, bilingual copy) | Implemented, wiring tested |
| Quizzes with instant feedback + documented adaptive rule | Implemented, tested |
| Flashcards (flip, known/learning, from topic or pasted notes) | Implemented, wiring tested |
| Student learning assistant (chat, follow-ups, voice input) | Implemented, wiring tested |
| Textbook/paragraph summariser (paste, PDF, DOCX, TXT; 5 formats; map-reduce chunking; OCR if Tesseract installed) | Implemented; extraction tested on real generated files incl. OCR |
| Teacher and student dashboards | Implemented |
| Saved materials + offline access (IndexedDB + service worker) | Implemented; offline reopen tested in headless Chrome |
| User accounts / cloud database | **Not implemented** (decision below) |
| 3D Explore: 8 interactive models + maths shapes lab (added 2026-11-29) | Implemented; tested in headless Chrome (WebGL via SwiftShader), incl. offline reopen and mobile |

### Implementation decisions (2026-11-22)
- **AI provider:** provider-adapter layer with three interchangeable adapters: Anthropic Claude, Google Gemini, and any OpenAI-compatible endpoint (OpenAI, Groq, OpenRouter, local Ollama). Chosen via `backend/.env`. The same LLM performs translation and content generation.
- **Translation through the LLM**, translating directly between the selected pair (prompt forbids pivoting through a third language). Lesson bilingual versions are produced by translating the generated lesson JSON so both versions stay aligned.
- **Capability status:** English, Hindi, Kannada, Telugu are `experimental` (implemented, not reviewed by a fluent speaker) for translation, generation and speech. All other languages are `not_tested` and are disabled unless the user enables “Allow untested languages”. `offline_generation` is `unavailable` everywhere. A 7th capability, `ai_generation`, was added to the registry because generating content in a language is distinct from translating into it.
- **Speech:** browser Web Speech API instead of a backend STT/TTS provider. No audio reaches the BHASHA AI server. In Chrome/Edge, recognition audio is processed by the browser vendor; the UI says so. TTS availability is checked at runtime per device.
- **Storage (PRD open decision):** browser IndexedDB, not Supabase/Firebase. Reasons: offline access is required anyway, no accounts are needed for the demo, and student content stays on the device. Cloud sync is future work.
- **Documents:** pypdfium2 (PDF), python-docx (DOCX), optional Tesseract OCR. Files are processed in memory and never stored. Extraction reports list exactly which pages were read.
- **3D Explore (2026-11-29):** added as a separate page and router; existing features unchanged. Models are built in code with trimesh (`backend/tools/build_models.py`) and shown with Google's `<model-viewer>`, loaded only on the 3D page so other pages stay light. Insights are hand-written in English, one line each, with an optional "Tell me more" line; other languages come from the existing AI translation, validated so hotspot ids and answer options keep their structure, cached per device, and labelled as unreviewed. Topic search is keyword-based (no AI), so it never claims a model that does not exist. The shapes lab computes values with standard formulas, not AI.
- **Adaptive quiz rule:** last score ≥ 80% → one level harder; ≤ 40% → one level easier; otherwise same. Missed concepts are sent to the next quiz. Shown to the learner.

## 13. Next Steps

1. Add an API key to `backend/.env` and run the manual live-model checklist in `docs/TEST_REPORT.md`.
2. Have fluent speakers review English↔Hindi, English↔Kannada and English↔Telugu output; only then change statuses to `verified` in `backend/app/language_registry/languages.json`, recording the provider/model and examples in `docs/TEST_REPORT.md`.
3. Test microphone input and installed voices on the actual demo laptop and phone (Chrome).
4. Test the subject × class matrix from the master prompt (Section 10) with the live model and record observations.
5. Install Tesseract with `kan` and `tel` language packs if scanned Kannada/Telugu textbooks must be read.
6. Only after the above: consider Tamil/Malayalam and other expansion languages.

## 14. Core Product Principle

**BHASHA AI is an educational platform that uses multilingual AI to make learning content easier to understand. It is not simply a translator with an education-themed interface.**

## 14. Audit and hardening (2 December 2026)

A full technical audit was done on the 3D version. 17 defects were reproduced and fixed, each with a regression test; see `docs/BUG_AUDIT_REPORT.md` and `docs/SECURITY_AUDIT_REPORT.md`. Highlights: OCR no longer blocks other users, small "zip bomb" Word files are rejected, Windows-encoded text files no longer become garbage, answer keys are validated more strictly, prompts treat uploaded text as untrusted data, the assistant keeps working past ten exchanges with Anthropic, and the translator no longer saves text under the wrong language.

Added: translation in parts for long texts, warnings when numbers are lost in translation or appear in a summary without being in the source, one automatic retry for brief provider outages, and a live evaluation kit (`backend/tools/live_eval.py` with `backend/evaluation/*.json`).

### Status words used in all docs

| Word | Meaning |
|---|---|
| Implemented | The code exists and is reachable from the UI |
| Automated-test verified | Covered by backend tests or browser checks (AI replies come from a test double or stub) |
| Live-model tested | Run against a real AI provider and recorded in LIVE_AI_VALIDATION_REPORT.md |
| Human-reviewed | Output checked by a fluent speaker or teacher, recorded with their name |
| Not yet tested | Built, but not checked in the way that matters (for example AR on a phone) |
| Planned | Not built |

Current position: every feature is implemented and automated-test verified; nothing is live-model tested or human-reviewed yet; AR, real microphones and installed voices are not yet tested; accounts, cloud sync and offline AI are planned.

## December 2026: STEMVERSE-NOVEXA merged in

- STEM Lab pages: `/stem` (topics), `/sims` (simulations), `/village` (Science in my village), `/chemlab` (balancer, periodic table, formula solver). All calculation is fixed code, no AI; only the "Read this in" translation uses the AI provider.
- Accounts: optional teacher and student login (`/account`, `/classes`). SQLite at `backend/data/bhasha.db` (override with `ACCOUNTS_DB`). PBKDF2-SHA256 600,000 iterations, hashed session tokens, httpOnly SameSite=Lax cookie, `X-Requested-With: bhasha` header required on changes, lock-out after 10 failed logins for 15 minutes.
- Progress recorded for logged-in users: STEM practice, village checks, quizzes. Teachers see attempts, % correct and topics under 50%.
- New backend dependencies: numpy, sympy. No new frontend dependencies (the graph is plain SVG).
- Not carried over: games, guided labs with PDF reports, EVA, admin dashboard, XP/badges, Plotly 3D organs.

## 4 December 2026: live AI tests and the "tested" status

- New language status **tested** (between verified and experimental): passed the automated tests *and* a recorded live
  AI test, but not yet reviewed by a fluent speaker. "Verified" still requires that human review.
- Changed to **tested** for English, Hindi, Kannada and Telugu: `text_translation`, `ai_generation`, `language_detection`.
  Evidence:
  - `docs/live_eval_runs/2026-12-04_0835_gemini.md`: full live run with Gemini, 87 items (translation in all 12
    directions plus 27 science terms). All terminology passed. Of the 6 automatic flags, 5 were false alarms (code,
    units and numbers are meant to stay in Latin letters). One was a real error: en→kn "Convert 2.5 kg into grams"
    came back partly in Sinhala.
  - That error is now caught: the translator retries once when the reply contains another script, and warns if it
    still does (`app/validation.py: foreign_scripts`, tests in `test_phase1_features.py`).
  - A live short lesson ("Friction", class 7) generated in all four languages, with no warnings and no wrong-script
    letters.
  - Language detection is by script (no AI) and is covered by automated tests.
- Still **experimental**: speech to text, text to speech, pronunciation and offline saved content. These need real
  devices and microphones (LiveTalk two-device test still pending).
- Also added: a procedural "Human heart" 3D template (`modelgen/templates.py`), so the heart no longer needs an AI
  text-to-3D service.
