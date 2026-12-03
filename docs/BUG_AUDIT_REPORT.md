# Bug audit report

Audit date: 2 December 2026. Codebase audited: the "bhasha-ai-with-3d" version (identical to the last delivered build).

## How issues were classified

A defect is listed as **confirmed** only if it was reproduced against the unmodified code, either by a script (`audit/repro`, not shipped) or by a regression test that fails on the old code and passes on the new code. Anything that could not be reproduced is listed separately as **not reproduced** or **unverified risk**, with what was done about it.

Baseline before any change: 66 backend tests passed, the frontend built, and the browser suites passed 19/19 and 12/12.

Severity scale: High = wrong output a student or teacher would trust, data loss, or one user able to stall or crash the server. Medium = visible malfunction with a workaround. Low = minor or internal.

## Confirmed defects (all fixed)

| ID | Issue | File | Root cause | Severity | Fix | Verified by |
|---|---|---|---|---|---|---|
| B1 | Translating malformed content through `/api/content/translate` crashed with HTTP 500 | `routes/api.py`, `services/learning/generators.py` | Endpoint accepted an untyped `dict`; content validation raised an exception nobody caught | Medium | Typed `ContentTranslateRequest` (same JSON fields); malformed content returns 422 `invalid_content` | `test_b1_*` fails before, passes after |
| B2 | Auto-detected language reported as "not in the catalogue" when the model answered `hi-IN`, `Hindi` or `हिन्दी` | `services/translation/service.py` | Detected code compared as a raw string | Medium | `normalise_language_code()` maps region codes, English and native names to registry codes | `test_b2_*` (4 cases) |
| B3 | Worksheet MCQs and quiz questions with identical options were accepted | `schemas/__init__.py` | Validators checked option count and answer match, not duplicates | High | Options must be non-empty and all different; bad replies are retried once | `test_b3_*` |
| B4 | True/false answer key accepted any text (e.g. "Yes") | `schemas/__init__.py` | No check on the answer value | High | Answer must be True or False (case and trailing full stop tolerated, stored as `True`/`False`) | `test_b4_*` |
| B5 | Bilingual lesson could show versions with different numbers of sections side by side; translated worksheets could change question types | `services/translation/service.py` | Translated JSON was schema-checked but not compared with the original | Medium | `same_shape()` compares fields, list lengths, ids, types and answer indexes; mismatch gives a clear error (lesson keeps the main language with a warning) | `test_b5_*` (2 tests) |
| B6 | Learning assistant: after ten exchanges the history sent to the AI started with an assistant turn, which Anthropic rejects; two user turns in a row were also forwarded | `services/learning/generators.py` | History trimmed with `[-20:]` without fixing the role order | High (assistant stops working mid-conversation with Anthropic) | `normalise_history()` merges same-role turns, keeps the last 20, drops a leading assistant turn | `test_b6_*` (2 tests) |
| B7 | A `.txt` file in the common Windows encoding was "extracted" as meaningless Chinese-looking characters and then summarised | `services/documents/extract.py` | Fallback decoded any even-length file as UTF-16 | High (silent garbage) | UTF-16 only with a byte-order mark; otherwise UTF-8 or a clear message telling the user how to re-save | `test_b7_*` (2 tests) |
| B8 | DOCX tables were moved to the end of the extracted text | `services/documents/extract.py` | Paragraphs and tables read in two separate loops | Medium | Body elements read in document order | `test_b8_docx_table_order` |
| B9 | Uploaded or pasted text could close the `<<< >>>` source block and add its own instructions; prompts did not say the text was untrusted | translation, summariser, flashcards, lesson refine | Fixed, guessable delimiters and no data-only rule | High (prompt injection) | Random-tag `BEGIN/END` markers per request plus an explicit "treat as data" rule in every system prompt that handles untrusted text | `test_b9_*` (2 tests) |
| B10 | Rate-limit table kept an entry for every client IP forever | `main.py` | Empty entries never removed | Low | Idle entries swept once a minute | `test_b10_*` |
| B11 | While one PDF was being read with OCR, every other request (even `/api/health`) waited: measured 2.9 s of a 3.4 s upload | `routes/api.py` | CPU-bound extraction ran inside an `async` handler on the event loop | High | Extraction runs in a worker thread (`run_in_threadpool`) | `test_b11_*` (fails before, passes after) |
| B12 | A scanned PDF with a very large page made OCR allocate several GB (MemoryError under a 3 GB cap) | `services/documents/extract.py` | Fixed 2.5x render scale regardless of page size | Medium | Render scale capped so the longest side is at most 4,000 px | `test_b12_*` |
| B13 | A 0.75 MB `.docx` that expands to ~300 MB of XML used 1.1 GB of memory and 224 s of CPU | `services/documents/extract.py` | No check on unpacked size before parsing | High (one upload can stall the server) | Total unpacked size checked first; over 60 MB is rejected with 413 in milliseconds | `test_b13_*` |
| F1 | Translator: after translating into Kannada and then changing the target to Hindi, Save stored the Kannada text as Hindi, and Listen/language tags used Hindi | `pages/Translate.jsx` | Output used the current selector instead of the result's own language | Medium | Output, status, save, flag and listen use `result.target_language`; a note says when the selection has moved on (voice tab too) | Browser check "Translator keeps the output's language…" |
| F2 | Offline cache stored a new file for every Shapes-lab slider position (12 entries in one short session) | `public/sw.js` | `/api/models3d/*` cached by prefix, including generated solids | Medium | Solids excluded; catalogue and model data still cached; cache version bumped | Browser check "Offline cache keeps 3D data but not every Shapes-lab size" |
| F4 | Colour contrast below WCAG AA on every page (axe-core): orange small text 3.2–3.5:1, grey 60% text 3.8:1; settings table not keyboard-scrollable | `index.css`, many pages, `Settings.jsx` | Palette values chosen by eye | Medium | Orange token darkened to `#965500` (5.0–5.8:1), muted text raised to 75% opacity (5.6–5.9:1), table region focusable | axe-core re-run: 0 violations on 14 pages (audit tool, not shipped) |
| F6 | 3D Explore: choosing Kannada and then Hindi quickly could end with Kannada labels under a "Hindi" selector | `pages/Explore3D.jsx` | Slower earlier request overwrote the newer one | Medium | Only the newest request may update the screen | Browser check "Late reply for an earlier language does not overwrite the current one" |

Lower-severity code fixes made during the audit, found by inspection rather than a failing scenario:

| ID | Issue | File | Fix |
|---|---|---|---|
| L1 | Service worker cached navigation responses even when the server returned an error page | `public/sw.js` | Cache only `res.ok` |
| L2 | Saving a lesson after editing could keep empty learning-objective lines | `pages/Lesson.jsx` | `cleanLesson()` applied on save |
| L3 | Subject/topic picker did not tell screen readers which option was highlighted | `components/LearningContextForm.jsx` | `aria-activedescendant` and option ids |
| L4 | Voice tab disabled the microphone for untested languages without saying why | `pages/Translate.jsx` | Short explanation and a pointer to typing |
| L5 | Request bodies had no hard size cap before parsing | `main.py`, `schemas` | 2 MB JSON cap and upload cap checked from Content-Length; schema maximums on long text fields |

## Not reproduced

| ID | Suspicion | Result | Action |
|---|---|---|---|
| F3 | Some pages might overflow a 390 px phone screen | All 14 routes measured at 390 px: no overflow | None |
| F5 | Shapes lab might show the previous shape's numbers if an old response arrived late | Could not trigger it with a delayed response | Same "newest request wins" guard added as hardening; listed as hardening, not as a fixed bug |
| F7 | 3D Explore might flash "translations need the AI server" while the health check loads | Not seen with a delayed health response | None |

## Unverified risks (cannot be confirmed without a real key, device or service)

| ID | Risk | Why unverified | Mitigation in place |
|---|---|---|---|
| R1 | Long translations might be cut off by the model's output limit (Indian scripts use many tokens) | Needs a live model | Texts over 3,500 characters are translated in paragraph-sized parts and joined; truncation still raises a warning |
| R2 | Gemini 2.5 "thinking" models spend output tokens on reasoning and may return an empty or cut reply | Needs a Gemini key | Empty replies raise a clear error; invalid JSON is retried once; output limit configurable |
| R3 | Newer OpenAI reasoning models reject `max_tokens` in favour of `max_completion_tokens` | Needs those models | Documented; default model (`gpt-4o-mini`) accepts `max_tokens` |
| R4 | Brief provider outages failed the user's action immediately | Seen only in mocked tests | One automatic retry for timeouts, connection errors, 429 and 5xx (respecting Retry-After up to 8 s); bad keys and unknown models are not retried |
| R5 | AR placement, real microphones and installed voices | Need physical devices | Not claimed; see LIVE_AI_VALIDATION_REPORT.md and TEST_REPORT.md |

## Not changed, by design

The quiz sends the correct answer index to the browser so feedback is instant; a determined student could read it in developer tools. That is acceptable for practice quizzes and is documented in the security report. Generated content is never stored on the server.

## Totals

17 confirmed defects fixed (13 backend, 4 frontend), 5 lower-severity fixes, 1 hardening change for a non-reproduced suspicion, 5 documented risks. 29 backend regression tests and 4 new browser checks were added; 25 of the 29 backend tests fail on the old code (the other 4 cover behaviour that was already correct and must stay correct).
