# Project Task

## 1. Project Goal

Develop BHASHA AI, a multilingual AI-powered learning and communication platform that helps teachers create bilingual educational content and helps students access learning material in languages they understand.

The initial language direction prioritises English, Hindi, Kannada and Telugu, with additional Indian languages planned for expansion. Language support must be verified capability by capability.

## 2. Development Strategy

The hackathon prototype should demonstrate one complete, reliable learning workflow rather than many partially working features.

## 3. Phase 1 — Project Setup

**Priority:** Must

### Tasks
- Create frontend and backend projects.
- Set up the development environment.
- Configure environment variables.
- Create the initial API health check.
- Establish the project folder structure.
- Add the language capability registry.

**Expected outcome:** Frontend and backend run locally and communicate.

**Completion criteria:** The application loads and the backend health endpoint responds.

## 4. Phase 2 — Language Catalogue and Verification

**Priority:** Must

### Tasks
- Add the proposed language catalogue.
- Select the initial language pairs to test.
- Verify text translation for each selected pair.
- Record provider/model and test examples.
- Mark speech capabilities separately.
- Display unsupported or untested capabilities clearly.

**Expected outcome:** An honest, configurable language selector.

**Completion criteria:** The UI only enables capabilities that have been tested or explicitly marked experimental.

## 5. Phase 3 — Core Text Translation

**Priority:** Must

### Tasks
- Build source and target language selectors.
- Create the translation API endpoint.
- Integrate a translation provider or model.
- Add input validation and error handling.
- Display source and translated text.
- Add copy and correction/feedback controls.

**Expected outcome:** Working text translation for the verified language pairs.

**Completion criteria:** Representative test phrases translate and unsupported pairs return a clear message.

## 6. Phase 4 — AI Lesson Generator

**Priority:** Must

### Tasks
- Build the lesson-generation form.
- Capture subject, topic, learner level and language selection.
- Create structured prompts.
- Generate simple educational explanations.
- Generate or format a bilingual version.
- Allow teacher review and editing.

**Expected outcome:** A teacher can generate a bilingual lesson from a topic.

**Completion criteria:** The generated lesson is displayed clearly and can be edited before use.

## 7. Phase 5 — Worksheet / Quiz Generator

**Priority:** Should

### Tasks
- Generate questions from a topic or lesson.
- Generate an answer key separately.
- Add a worksheet preview.
- Add a basic student quiz flow.
- Provide feedback after answers are submitted.

**Expected outcome:** Reusable educational exercises.

**Completion criteria:** A teacher can review a generated worksheet or a student can complete a basic quiz.

## 8. Phase 6 — Voice Translation

**Priority:** Stretch

### Tasks
- Integrate speech-to-text for a verified language.
- Display and allow correction of the transcript.
- Translate the transcript.
- Integrate text-to-speech for a verified target language.
- Add recording and playback controls.
- Measure actual end-to-end latency.

**Expected outcome:** A demonstrable speech translation workflow.

**Completion criteria:** The workflow succeeds for the tested language pair and limitations are documented.

## 9. Phase 7 — Flashcards and Adaptive Learning

**Priority:** Stretch

### Tasks
- Generate vocabulary flashcards.
- Display a question set.
- Track basic quiz performance.
- Adjust question difficulty using a simple, documented rule.
- Avoid claims of advanced personalisation unless implemented and evaluated.

**Expected outcome:** A basic interactive learning experience.

**Completion criteria:** A learner can use flashcards and complete a quiz with feedback.

## 10. Phase 8 — Saved Content and Offline Access

**Priority:** Stretch

### Tasks
- Save lessons and worksheets.
- Add a saved-materials page.
- Cache selected materials for offline access.
- Display offline status.
- Test previously saved content without connectivity.

**Expected outcome:** Previously saved learning resources remain accessible offline.

**Completion criteria:** Saved content can be reopened after network access is disabled.

**Note:** Offline access to saved content does not mean offline translation or AI generation.

## 11. Phase 9 — Testing and Demo Preparation

**Priority:** Must

### Tasks
- Test each verified language pair.
- Test unsupported-language handling.
- Test long and empty inputs.
- Test generated lesson quality.
- Test provider failure and network loss.
- Check the interface on laptop and mobile.
- Prepare a short end-to-end demo.
- Document implemented and incomplete features.

**Expected outcome:** A stable, honest hackathon demonstration.

**Completion criteria:** The demo can be repeated reliably and all claims match tested behaviour.

## 12. Suggested 24-Hour Time Allocation

| Time | Focus |
|---|---|
| Hours 0–2 | Setup, architecture and language capability checks |
| Hours 2–6 | Frontend shell, backend API and language selector |
| Hours 6–10 | Text translation integration |
| Hours 10–14 | Lesson generation and bilingual display |
| Hours 14–17 | Worksheet or quiz generation |
| Hours 17–20 | Voice workflow if core features are stable |
| Hours 20–22 | Testing, error handling and UI refinement |
| Hours 22–24 | Demo preparation, documentation and final fixes |

Adjust this schedule based on team size, API access and provider limitations. Do not sacrifice a working core workflow to add optional features.

## 13. Final Deliverables

- Working web application.
- Frontend and backend source code.
- Setup instructions.
- Language capability matrix.
- Test examples and observed limitations.
- Demo script.
- Project documentation.

## 14. Progress Log (2026-11-22)

| Phase | Status |
|---|---|
| 1 Project setup | Done. Backend health endpoint; backend also serves the built frontend. |
| 2 Language catalogue | Done in code. Verification with a live model and fluent speakers is **still open**. |
| 3 Text translation | Done (wiring tested). Live quality untested. |
| 4 Lesson generator | Done, incl. bilingual view, teacher editing, AI refinement. |
| 5 Worksheet / quiz | Done. |
| 6 Voice translation | Implemented in the browser. Latency is measured and shown per request; no figure has been recorded yet because no live model was available. |
| 7 Flashcards + adaptive | Done; adaptive rule documented in PROJECT_MEMORY.md. |
| 8 Saved content + offline | Done; offline reopen tested. |
| 9 Testing + demo | Automated tests done (`docs/TEST_REPORT.md`). Live-model checks, mic/voice checks and demo rehearsal remain. |
| Extra: Summariser (master prompt Module 10) | Done. |
| Extra: Learning assistant, dashboards | Done. |

## 15. Audit progress (2 December 2026)

| Step | Status |
|---|---|
| Baseline tests on the unmodified code | Done: 66 backend, build, 19/19 and 12/12 browser checks |
| Audit and reproduction of suspected defects | Done: 17 confirmed, 3 not reproduced, 5 unverified risks |
| Fixes with regression tests | Done: 29 backend regression tests, 4 new browser checks |
| Security review | Done: docs/SECURITY_AUDIT_REPORT.md |
| Live evaluation kit | Done; not yet run (needs a key) |
| Live-model and human review | Open |
| Microphone, installed voices, AR on phones | Open (needs devices) |
