# Hardhik Kavali: backend and AI layer (team lead)

You're also the point of contact for the organisers (rule 3.5). Send EMAIL_TO_ORGANISERS.txt before the event.

## Files you own

- backend/app/main.py: app setup, request size limit, rate limiter, serving the built frontend
- backend/app/routes/api.py: every /api endpoint except the 3D ones
- backend/app/schemas/__init__.py: request and response models with their limits
- backend/app/services/llm/: base.py (common interface), providers.py (Anthropic, Gemini, OpenAI-compatible, retry on 429/5xx/timeouts)
- backend/app/services/learning/: prompts.py (class-level writing guide), generators.py (lesson, worksheet, quiz, flashcards, assistant)
- backend/app/services/translation/service.py: translation in parts, number check, structure check
- backend/app/language_registry/: languages.json and registry.py
- backend/app/config/settings.py and backend/.env.example

## Before the event

1. Get a Gemini key from Google AI Studio, put it in backend/.env and run the app. Generate one lesson, one worksheet and one translation in each of Hindi, Kannada and Telugu.
2. Run `python tools/live_eval.py --limit 5` in backend/. Read the output in docs/live_eval_runs/. Ask a friend who speaks each language whether the translations sound natural.
3. Read generators.py from top to bottom and follow one lesson request through the code: route, schema, prompt, provider, validation, second-language translation.
4. Read API_CONTRACT_ask_chapter.md and agree it with Hrishikesh and Vamshi.

## At the event

Build the backend for "Ask about this chapter" (see the contract):

- New schemas: ChapterAskRequest and ChapterAnswer in schemas/__init__.py, with sensible max_length limits.
- New route: POST /api/chapter/ask in routes/api.py.
- New function in services/learning/generators.py (or a new services/chapter/ module) that takes the chapter passages Vamshi's retrieval picks, wraps them with wrap_untrusted() from text_safety.py, and asks the AI for a structured answer with the passage numbers it used.
- Reject the answer if it cites a passage number that wasn't sent. If the chapter doesn't contain the answer, the AI has to say so, not guess.
- Check the registry for the answer language, the same way the other generators do.

Commit after each working step: schema, route that returns a fixed error, prompt, validation, translation of the answer.

## What judges may ask you

- Why FastAPI? It validates every request from the Pydantic models, it's async so slow AI calls don't block other users, and it documents the API at /docs automatically.
- What if the AI returns broken JSON? generate_json validates the reply against the schema. A bad reply goes back to the AI once with the exact error. If that fails too, the user gets a clear message instead of a crash.
- Can you change AI provider? Yes. Set LLM_PROVIDER in .env. All three providers use the same interface in services/llm/base.py.
- Where are the API keys? Only in backend/.env on the server. That file is in .gitignore, and the browser never sees a key.
- How do you stop someone wasting your key? There's a limit of 30 AI requests a minute per computer, a 2 MB limit on request bodies, and a maximum length on every text field.
- What does Experimental mean for a language? It has been built and tested by us, but a fluent speaker hasn't reviewed the output yet. See section 5 of the project PDF.

## Commands

```
cd backend
.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
pytest -q
```
