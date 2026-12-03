# Development Rules

## 1. General Rules

- Build BHASHA AI as a multilingual educational platform, not merely a general-purpose translator.
- Prioritise Indian languages outside the SIH-specific Ho, Mundari and Santhali shortlist for the initial product direction.
- Keep the architecture extensible for future Indian and international languages.
- Do not claim that a language or capability works until it has been tested.
- Distinguish implemented, experimental, planned and unavailable features.
- Do not fabricate translation examples, benchmark results or user feedback.

## 2. Hackathon Priorities

For the 24-hour prototype, prioritise:
1. A working language selector.
2. Text translation for verified language pairs.
3. AI lesson generation.
4. Bilingual lesson presentation.
5. Basic worksheet or quiz generation.

Speech features, flashcards, adaptive learning and offline functionality are stretch goals unless the core workflow is complete.

## 3. Code Organization

- Keep frontend and backend code separate.
- Put translation provider integrations in dedicated adapter modules.
- Put speech recognition and text-to-speech integrations in separate modules.
- Keep lesson-generation prompts outside route handlers where practical.
- Store language capability information in a central registry.
- Avoid duplicating provider logic across pages or components.

## 4. Python / Backend Rules

- Use descriptive names and type hints where useful.
- Keep API routes small; move business logic into service modules.
- Validate request and response schemas.
- Read secrets from environment variables.
- Never commit API keys or credentials.
- Return consistent error responses.
- Add timeouts and handle provider failures.

## 5. Frontend Rules

- Keep language selection consistent across modules.
- Show the source and translated text together.
- Clearly label experimental or unavailable capabilities.
- Provide loading, empty, success and error states.
- Request microphone permission only when the user starts a voice workflow.
- Always display a transcript when speech recognition is used.
- Ensure the main workflows work on common laptop and mobile screen sizes.

## 6. AI and Translation Rules

- Preserve the meaning of the source text.
- Prefer simple, age-appropriate language for educational content.
- Do not present generated content as curriculum-approved.
- Allow teachers to review and edit translations and lesson material.
- Do not silently translate through an unintended intermediate language.
- Record the provider/model used for important test cases.
- Test representative phrases, questions and educational terminology for each claimed language pair.
- Have a competent speaker review translations when possible.

## 7. Language Capability Rules

Each language must have separate status for:
- Text translation.
- Speech-to-text.
- Text-to-speech.
- Pronunciation support.
- Offline saved-content access.
- Offline translation or generation, if ever implemented.

Use capability states such as:
- Verified
- Experimental
- Not tested
- Unavailable

Do not use a single generic “supported” flag to imply that every capability works.

## 8. Educational Content Rules

- Ask for or define the learner level before generating a lesson.
- Keep explanations age-appropriate and clear.
- Include answer keys separately from student-facing worksheets.
- Ensure generated quizzes have unambiguous questions and answers.
- Allow teacher review before content is shared with students.
- Avoid collecting unnecessary student data.

## 9. Speech and Audio Rules

- Handle microphone permission denial gracefully.
- Display recognised speech before or alongside translation.
- Make it possible to correct a mistaken transcript.
- Do not claim a latency target without measuring it.
- Do not claim a natural or accurate voice for a language without testing it.

## 10. Offline Rules

- Offline access to saved lessons is distinct from offline AI generation.
- If implemented, cache only content intended for offline use.
- Clearly show when the application is offline.
- Do not imply that online provider calls work without connectivity.
- Test offline behaviour after the content has been synchronised.

## 11. Testing and Validation

Test:
- Supported and unsupported language pairs.
- Empty text and long text.
- Mixed-language input.
- Punctuation, numbers and educational terms.
- Provider timeout and rate-limit scenarios.
- Speech permission denial and noisy audio.
- Generated lesson and worksheet quality.
- Mobile and desktop layouts.
- Saved-content access if offline support is included.

## 12. Privacy and Security

- Keep API keys server-side.
- Do not commit `.env` files.
- Avoid logging raw student content or audio.
- Request clear user action before microphone capture.
- Store the minimum data required.
- Use test accounts and synthetic student data for demonstrations.

## 13. Git and Version Control

- Make small, meaningful commits.
- Keep dependencies documented.
- Exclude secrets, temporary files and large generated artifacts.
- Do not commit private student data or raw recordings.
- Maintain a clear README with setup and run instructions.

## 14. Completion Standard

A feature is complete only when:
- Its main workflow runs.
- Errors are handled.
- Its actual language coverage is documented.
- It has been tested with representative inputs.
- The UI does not claim unsupported behaviour.

## 15. Project-Specific Additions (2026-11-22)

- Change a language status in `backend/app/language_registry/languages.json` only after the test is recorded in `docs/TEST_REPORT.md`.
- The stub LLM in `backend/tests/e2e/` is for automated tests only. Never point a demo or a deployment at it, and never present its `[STUB]` output as AI output.
- Run `pytest` in `backend/` and `python -I tests/e2e/ui_check.py` (with the stub running) before each demo build.

## 16. Rules added after the December 2026 audit

- Any text that comes from a user or a document goes into a prompt only through `wrap_untrusted()`, and the system prompt must include `UNTRUSTED_RULE`.
- Long-running or CPU-heavy work (extraction, OCR, mesh building) must not run directly in an `async` route; use `run_in_threadpool` or a plain `def` route.
- Every confirmed bug gets a regression test that fails on the old code. Record it in `docs/BUG_AUDIT_REPORT.md`.
- Live AI results come only from `tools/live_eval.py` against a real provider; it refuses the test stub. Never copy stub output into a report.
- New text colours must reach 4.5:1 contrast. Check with axe-core or a contrast calculator before merging.
