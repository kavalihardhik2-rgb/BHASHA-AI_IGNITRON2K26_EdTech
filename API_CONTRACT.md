# API contract (summary)

All errors from both services have the shape `{"error": {"code", "message", "request_id", "details?"}}` and an `X-Request-ID` header.

## Phase 1: Translation (http://127.0.0.1:8001)

| Method and path | Body | Returns |
|---|---|---|
| GET /health?probe=1 | | service, version, status, ai {configured, provider, model, probe?}, usage |
| GET /capabilities | | target languages with status, supported pairs, glossary summary |
| POST /translate | text, source_language ("auto" allowed), target_language, subject?, grade?, topic?, mode (literal, simple, classroom, advanced), include_pronunciation? | translation, detected language, mode, context, guardian {warnings, checks}, meta |
| POST /translate/structured | data (JSON), target_language, grade? | {language, content (same shape), meta} |
| POST /translate/validate | source, translation, target_language | Accuracy Guardian result |
| POST /detect-language | text | script, candidates, language, confidence, method |
| POST /feedback | source, translation, languages, reason, comment? | stored id |
| GET /feedback/summary | | counts by language pair and reason |
| GET /glossary | ?subject= | reviewed terms |

## Phase 2: Education (http://127.0.0.1:8002)

Same routes as before under /api (see MIGRATION_MAP.md), plus:

| Method and path | Body | Returns |
|---|---|---|
| GET /health?probe=1 | | as Phase 1, plus translation_service {url, reachable} |
| POST /api/models3d/{id}/challenges | mode (discover, match, quiz), language? | round {token, items} without answers |
| POST /api/models3d/{id}/challenges/check | token, answers | score, per-item correct answer; records progress once if logged in |
| GET /api/gamification/profile | student session | experience, level, badges, and unlockable characters derived from verified 3D challenge results |
| POST /api/classes/{id}/code | (teacher, CSRF header) | new class code; the old one stops working |
