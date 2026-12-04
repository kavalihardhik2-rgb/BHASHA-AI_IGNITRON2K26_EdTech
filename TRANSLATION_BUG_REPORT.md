# BHASHA AI — Translation System Bug Report

This report traces the translation pipeline from the React UI through the FastAPI backend to the LLM provider adapters and back. The unified-server wiring described below is implemented; the remaining previously reported findings were not reverified or fixed by that refactor.

## Current Wiring Status

- The frontend translation client calls `/api/translation/*` on the same origin; Vite proxies `/api` to the unified FastAPI server.
- `backend/phase2_education/app/unified_main.py` includes the translation router and retains the original root-level translation paths for compatibility.
- Education modules call translation service functions directly in unified mode; the legacy separate-server mode still uses the HTTP client.
- The integration smoke test verifies route registration and in-process dispatch. No live provider request or fluent-speaker quality review has been performed.

---

## 1. End-to-End Pipeline Trace

1. **React UI** (`frontend/src/pages/Translate.jsx`, `components/stem.jsx`, `pages/Lesson.jsx`, `pages/Worksheet.jsx`, `pages/Explore3D.jsx`)
2. **Frontend API Clients** (`frontend/src/services/translationApi.js`, `api.js`, `httpClient.js`, `config.js`)
3. **HTTP Request / CORS / Vite Dev Environment** (`frontend/.env.development`, `vite.config.js`, `bhasha_shared/http_app.py`)
4. **FastAPI Routes** (`phase1_translation/app/routes.py`, `phase2_education/app/routes/api.py`, `models3d.py`)
5. **Request Validation & Language Registry** (`schemas.py`, `bhasha_shared/language_registry/`)
6. **Translation Service** (`phase1_translation/app/service.py`, `glossary.py`, `detect.py`, `phase2_education/app/services/translation_client.py`)
7. **LLM Provider Selection & Adapters** (`bhasha_shared/settings.py`, `bhasha_shared/llm/__init__.py`, `providers.py`)
8. **AI Response Extraction & Accuracy Guardian** (`extract_json`, `phase1_translation/app/validation.py`)
9. **Frontend Result Rendering & Error Handling**

---

## 2. Confirmed Defects

### A. Provider Configuration & Model Names
1. **Anthropic model ID is not live-verified (`claude-sonnet-5-5`):**
   - This is the configured default in `backend/shared/bhasha_shared/settings.py` and environment examples. A live provider probe is required to confirm that the selected account accepts it; this task did not make a provider request.
2. **`OpenAICompatibleProvider.complete` ignores `json_output`:**
   - `backend/shared/bhasha_shared/llm/providers.py:144-151` never passes `response_format={"type": "json_object"}` (or safe fallback if endpoint rejects it) when `json_output=True`, unlike `GeminiProvider`.
3. **`extract_json` fails when prose surrounds fenced JSON:**
   - `backend/shared/bhasha_shared/llm/__init__.py:71-88`: `_FENCE` only strips fences anchored at `^`/`$`. Any leading/trailing prose with `{`/`}` or `[`/`]` breaks JSON extraction.
   - **Fix:** Search for fenced blocks anywhere in text first, then balanced/valid JSON spans.
4. **`_probe_cache` ignores provider/model changes:**
   - `backend/shared/bhasha_shared/llm/__init__.py:113-134` caches `"result"` globally for 300s without keying on `(provider, model)` or clearing on `reset_settings()`.

### B. API URLs, CORS & Internal HTTP Client
5. **RESOLVED — hardcoded `localhost` in `frontend/.env.development`:**
   - `frontend/.env.development` hardcodes `http://localhost:8001` and `http://localhost:8002`, overriding `config.js` host matching (`hostOn(...)`). Opening the app via `http://127.0.0.1:5173` results in cross-site requests to `localhost`.
   - **Resolution:** development env now uses same-origin URLs, with Vite `/api` proxying to port 8000.
6. **RESOLVED — split-port assumption in `config.js`:**
   - `frontend/src/services/config.js` previously special-cased port 8002, breaking reverse proxies and unified port 8000.
   - **Resolution:** default API base URLs are same-origin; translation uses `/api/translation`.
7. **PARTIALLY RESOLVED — cross-service HTTP call and non-JSON errors:**
   - Unified mode invokes translation services directly, avoiding `translation_client._post`. The old standalone HTTP path remains and still classifies a non-JSON error as unavailable.

### C. Language Codes, Registry & Service Logic
8. **`/translate/validate` short-circuits `registry.require(...)`:**
   - `phase1_translation/app/routes.py:75`: `registry.get_language(req.target_language) or registry.require(...)` evaluates truthy for every language in `languages.json`, bypassing capability checks for `unavailable`/`not_tested` languages and skipping code normalisation.
9. **Script verification disabled for 6 catalogued languages:**
   - `languages.json` uses `"Bengali-Assamese"` (`as`), `"Perso-Arabic"` (`ur`), `"Perso-Arabic / Devanagari"` (`ks`), `"Meitei Mayek / Bengali"` (`mni`), `"Kanji / Kana"` (`ja`), `"Han (Simplified)"` (`zh`).
   - `validation.py` `SCRIPT_RANGES` lacks these keys, silently disabling script checks.
   - `detect.py` lacks Meitei Mayek, Kana, and Han Unicode ranges, failing with `422 cannot_detect` for `ja`, `zh`, and Meitei-script `mni`. Both `detect.py` and `validation.py` also use `c.isascii()` for `"Latin"`, misclassifying accented French/Spanish/German letters.
10. **Prompt demands 2-letter ISO 639-1 codes despite 3-letter codes (`kok`, `mni`):**
    - `service.py:104` instructs the LLM to always output a two-letter ISO 639-1 code, whereas Konkani (`kok`) and Manipuri (`mni`) are 3-letter codes in `languages.json`.
11. **Inconsistent language code normalisation & `allow_untested` enforcement:**
    - `translate_text()` only runs `.strip().lower()` on `source_language` and `target_language`, not `normalise_language_code()`, rejecting `"hi-IN"` or `"Hindi"`.
    - `include_pronunciation` and `src == "auto"` allow `"unavailable"` languages when `allow_untested=True`.
    - `src == "auto"` rejects `not_tested` detected languages *after* spending LLM calls on all chunks (should fail after chunk 0 or pre-detect).
    - `translate_structured()` does not normalise `target_language`, and `models3d.py` checks `req.language == "en"` before `.strip().lower()`.

### D. Accuracy Guardian, Glossary & Chunking
12. **False-positive `"units"` warning on the English article `"A"`:**
    - `validation.py` `UNITS` includes `"A"` (Amperes) and `"K"`, `"J"`, `"V"`, `"W"`, `"N"`, `"L"` matched with `(?<![A-Za-z])...(?![A-Za-z])` without requiring a preceding digit/quantity. `"A force of 5 N..."` always flags `"A"` as a missing unit. Also `"60 km/h"` matches both `"km"` and `"km/h"`.
13. **False-positive `"formulas"` warning on normal acronyms (`DNA`, `ATP`, `CPU`, `ISRO`):**
    - `_FORMULA` matches any all-caps acronym of 2+ letters, flagging translated/transliterated acronyms as missing chemical/math formulas.
14. **Glossary matching misses plurals/inflections and `"Science"` subject:**
    - `_present()` requires an exact singular word boundary, missing `"acids"`/`"cells"`, and `glossary.json` uses `"biology"`/`"physics"` so `subject="Science"` fails to resolve ambiguous terms.
15. **Long single-paragraph chunking introduces false paragraph breaks:**
    - `split_for_translation` splits paragraphs `> 3500` chars at sentences, and `translate_text` rejoins all parts with `"\n\n"`, inserting new paragraph boundaries and triggering a paragraph-count mismatch in `check_translation`.

### E. Frontend Rendering & Validation Mismatches
16. **STEM `TranslateText` displays `undefined` provider (`components/stem.jsx:150`):**
    - Reads `result.provider` instead of `result.meta.provider`.
17. **Worksheets with `include_answer_key=False` fail translation (`422 invalid_content`):**
    - `generate_worksheet` clears `answer = ""` when `include_answer_key=False`, then `translate_content` re-validates against `WorksheetContent` which rejects empty `answer` on `mcq` and `true_false`.
18. **`Lesson.jsx` & `Worksheet.jsx` drop `r.meta` warnings/language_status** after translation.
19. **`Explore3D.jsx` `ModelExplorer` crashes or shows wrong labels** when switching models while a non-English translation is pending (`text` not cleared on `id` change).
20. **`VoiceTranslator` (`Translate.jsx`)** lacks `canUse(pair.target, 'text_translation')`, crashes if `srcLang` is undefined, passes string instead of `ApiError` to `ErrorNotice`, and allows swapping into a language without `speech_to_text`.
21. **`TranslateText` (`components/stem.jsx`)** initializes `target` to an unusable `preferredLanguage` when `allowUntested` is false.
