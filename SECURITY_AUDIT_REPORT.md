# Security audit report

Audit date: 2 December 2026. Scope: backend API, file uploads, AI prompt construction, browser storage, configuration. This is a code review plus targeted tests, not a penetration test.

## Deployment assumption

BHASHA AI is a demo-mode application with no user accounts. "Teacher" and "Student" are two dashboards, not roles: anyone who can open the app can use every feature. The backend binds to `127.0.0.1` by default (`uvicorn app.main:app`), so only the same computer can reach it. Do not expose it to a network or the internet without adding authentication, because every request spends the server's AI key. No fake login was added.

## Findings and changes

| Area | Finding | Status |
|---|---|---|
| Prompt injection | Pasted text and uploaded documents were placed between fixed `<<< >>>` markers that the content itself could close, and prompts did not say the text was untrusted (B9) | Fixed. Each request now wraps untrusted text in `BEGIN/END` markers with a random 8-character tag, and every system prompt that handles user text includes a rule to treat it as data and ignore instructions inside it. Tested with an injection attempt. This lowers the risk; no prompt technique removes it completely, which is why teachers review output. |
| Output checks | Model output could contain broken answer keys (B3, B4) or a translation with a different structure (B5) | Fixed with schema validation and structure comparison. Numbers that disappear in translation, or appear in a summary without being in the source, now raise a visible warning. |
| File uploads | Size was checked only after the body was read; a small DOCX could expand to hundreds of MB (B13); huge PDF pages could exhaust memory at OCR (B12); a wrong text encoding produced garbage (B7) | Fixed. Content-Length is checked before the body is read (when the client sends it), DOCX unpacked size is capped at 60 MB, OCR images are capped at 4,000 px, text files must be UTF-8 or UTF-16 with BOM. File type is detected from the file's bytes, not its name. Files are processed in memory and never stored. |
| Denial of service | OCR blocked the whole server (B11) | Fixed: extraction runs in a worker thread. Other limits already present: pages (120), characters (150,000), OCR pages (20), per-IP rate limit on AI endpoints. |
| API validation | `/api/content/translate` accepted an untyped dictionary (B1) | Fixed with a Pydantic model; the JSON contract is unchanged. Long text fields now have hard schema maximums in addition to the configurable service limits. |
| Rate limiting | In-memory, per-process sliding window keyed by client IP; table grew without limit (B10) | Memory growth fixed. Limitation kept and documented: each server process counts separately, and behind a reverse proxy all users share the proxy's IP. A shared store (for example Redis) and trusted proxy headers would be needed for a multi-process deployment; not added because the demo runs as one process. |
| CORS | Only `localhost:5173` and `127.0.0.1:5173` allowed (the dev server); credentials not enabled | No change needed. |
| API keys | Read only from environment variables or `backend/.env` on the server; never sent to the browser; `.env` is in `.gitignore`; the uploaded project contained no `.env` | No change needed. |
| Error messages | Provider errors are turned into plain messages; up to 300 characters of the provider's error body can appear in `details` for unexpected 4xx errors | Acceptable for a local demo. Provider responses do not contain the API key. |
| Logging | Request bodies are not logged. Provider failures log only the HTTP status. Uvicorn's access log includes query strings, which for 3D search contains the topic typed by the user | Acceptable; no student names or content are logged. |
| Health endpoint | Reveals the provider and model name | Low risk on localhost; remove or protect it before any public deployment. |
| Browser storage | Saved materials, quiz scores, translation flags (IndexedDB) and translated 3D labels (localStorage) are stored unencrypted in the browser | Documented. On a shared school computer, other users of the same browser profile can see them. Settings has "Delete all local data". |
| Quiz answers | The correct answer index is sent to the browser for instant feedback | By design for practice quizzes; not suitable for graded tests. |
| Third parties | Google Fonts are loaded from Google's servers; in Chrome and Edge, speech recognition audio is processed by the browser vendor | Documented in the UI (voice) and here. Self-hosting the fonts would remove the font request. |

## AI provider terms that matter for a school app

Google's Gemini API Additional Terms (the versions dated September and October 2025 that we read) say two things that matter here. Content sent through unpaid quota (free tier, AI Studio) may be used by Google to improve its products, so student text should not go through a free key in production. The September 2025 version also said API clients should not be directed towards, or be likely to be accessed by, people under 18. Check the current terms before using Gemini with students; the same caution applies to every provider's age and data rules. For a hackathon demo run by the team, this is not a technical blocker, but it must not be described as ready for children in production.

## What remains before any real deployment

1. Authentication and per-user authorisation (teacher and student accounts).
2. A paid or education-approved AI plan whose terms allow use with minors, with data-retention settings reviewed.
3. HTTPS, a reverse proxy with trusted forwarded-IP handling, and a shared rate-limit store.
4. Self-hosted fonts and a written privacy notice for students and parents.
