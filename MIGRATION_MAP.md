# Migration map: old single backend to two services

| Old route (port 8000) | New home | New route |
|---|---|---|
| POST /api/translate | Phase 1 (8001) | POST /translate |
| (new) | Phase 1 | POST /translate/structured, /translate/validate, /detect-language, /feedback; GET /feedback/summary, /glossary |
| GET /api/health, /api/capabilities | both | each service has its own /health (with ?probe=1) and /capabilities |
| GET /api/languages, /api/catalogue | Phase 2 (8002) | unchanged |
| POST /api/lessons/*, worksheets, quizzes, flashcards, assistant, summarize/*, documents/extract, export/docx | Phase 2 | unchanged; translated output now comes from Phase 1 |
| POST /api/lessons/translate, /api/content/translate | Phase 2 | unchanged path, calls Phase 1 /translate/structured |
| /api/stem/* | Phase 2 | unchanged (no AI) |
| /api/models3d/* | Phase 2 | unchanged, plus POST /{id}/challenges and /{id}/challenges/check |
| /api/auth/*, /api/classes/*, /api/progress, /api/me/class | Phase 2 | unchanged, plus POST /api/classes/{id}/code |

STEMVERSE-NOVEXA features: topics, simulations, question bank, village science, calculators, chemistry tools and the periodic table are retained in Phase 2. Its translation now goes through Phase 1. Games, virtual labs with PDF reports, the EVA assistant, the admin dashboard, XP and badges and the Plotly organ models are still not carried over (the new 3D challenges replace the games part).
