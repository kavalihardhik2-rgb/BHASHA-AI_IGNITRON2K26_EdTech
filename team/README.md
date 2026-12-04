# Team Vidya Vertex: work split for CodeRush 2026

This folder splits BHASHA AI between the four of us. The code stays in one repository. Each person owns an area, works on their own branch and commits from their own GitHub account.

Start here, then open your own file:

| File | Who |
|---|---|
| 01_HARDHIK_backend_and_ai.md | Hardhik Kavali (team lead) |
| 02_HRISHIKESH_frontend.md | Hrishikesh S P |
| 03_VAMSHI_documents_and_summariser.md | Gooty Vamshi Reddy |
| 04_MOHAN_3d_testing_and_demo.md | B Mohan Krishna |
| API_CONTRACT_ask_chapter.md | Hardhik, Hrishikesh and Vamshi (shared spec for the new feature) |
| GIT_WORKFLOW.md | Everyone |
| BEFORE_THE_EVENT.md | Everyone |
| EMAIL_TO_ORGANISERS.txt | Hardhik sends it |
| TIMELINE_24H.md | Everyone |

## Ownership at a glance

| Member | Owns | New work at the event |
|---|---|---|
| Hardhik | backend/app/main.py, routes/, schemas/, services/llm/, services/learning/, services/translation/, language_registry/, config/ | Backend for "Ask about this chapter" |
| Hrishikesh | frontend/src/ (pages, components, context, services/api.js, db.js, speech.js), public/sw.js | Screen for "Ask about this chapter" |
| Vamshi | services/documents/, services/summarizer/, services/text_safety.py | Chunk retrieval for the new feature and testing it on NCERT chapters |
| Mohan Krishna | models3d/, routes/models3d.py, Explore3D.jsx, tools/, tests/, evaluation/ | Tests for the new feature, the demo and the backup video |

## Rules that shape this plan

- Rule 2.5: a pre-built project can't be submitted as new. Send EMAIL_TO_ORGANISERS.txt first and follow their reply.
- Rules 5.3 and 5.6: commit regularly, and every commit message has to be true. Never split old code into fake small commits.
- Rule 6.3: each of us explains our own part to the judges. Learn your area before the event.
- Rule 4.1: at least two of us at the venue at all times. Sleep in pairs.

## The new feature

"Ask about this chapter" lets a student upload an NCERT chapter and ask questions. The answers use only that chapter and show which passage they came from. It's the feature we build at the event. The spec is in API_CONTRACT_ask_chapter.md. There is deliberately no code for it here: it has to be written during the 24 hours.
