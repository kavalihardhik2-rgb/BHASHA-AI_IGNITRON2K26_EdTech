# Live AI validation report

## Status: no live-model run has been recorded yet

Every AI test so far used a test double (backend tests) or a local stub server (browser tests). Those prove the plumbing: requests, validation, retries, error handling and screens. They say nothing about translation quality or the accuracy of generated lessons. No API key was available during development, so the tables below are empty on purpose. Do not quote a quality figure until a run is recorded here.

## Status by capability

| Capability | Implemented | Automated-test verified | Live-model tested | Human-reviewed |
|---|---|---|---|---|
| Translation EN↔HI, EN↔KN, EN↔TE | Yes | Yes (stub) | Not yet | Not yet |
| Number, formula and paragraph preservation checks | Yes | Yes | Not yet | n/a |
| Lesson, worksheet, quiz, flashcard generation | Yes | Yes (stub) | Not yet | Not yet |
| Answer-key validation (MCQ, true/false) | Yes | Yes | Not yet | Not yet |
| Learning assistant | Yes | Yes (stub) | Not yet | Not yet |
| Summariser (all 5 formats, map-reduce) | Yes | Yes (stub) | Not yet | Not yet |
| 3D label translation | Yes | Yes (stub) | Not yet | Not yet |
| Speech recognition and playback | Yes (browser) | Unsupported-browser path only | Not yet (needs microphone) | n/a |
| AR | Yes (model-viewer) | No | Not yet (needs phone) | n/a |

## How to run the live evaluation

1. Put one real key in `backend/.env` (see README).
2. From `backend/`, run `python tools/live_eval.py` (about 60 translations and 16 lesson/worksheet/quiz sets; use `--limit 5` for a quick first try).
3. The script refuses to run against the test stub. It writes `docs/live_eval_runs/<date>_<provider>.md` and `.json`.
4. A fluent speaker fills `human_rating_1_to_5` and `human_notes` for each translation in the JSON file; a teacher fills the content columns.
5. Copy the summary tables below and record who reviewed.

### What the automatic checks catch, and what they don't

They flag output in the wrong script, numbers that disappeared, formulas or units that changed (`keep` tokens), paragraphs merged or split, wrong question counts, and lessons that never mention the topic. They cannot tell whether a translation is natural, whether a term is the one used in Indian textbooks, or whether a lesson is accurate. That is what the human columns are for.

### Evaluation sets

`backend/evaluation/translation_eval.json`: 15 English sentences (each translated into Hindi, Kannada and Telugu) built around numbers, units, chemical and algebraic formulas, names, code and paragraph breaks, plus 5 Hindi, 5 Kannada and 5 Telugu sentences translated into English. The Indian-language sentences were written by the developer and should be checked by a fluent speaker first.

`backend/evaluation/content_eval.json`: 16 cases covering Mathematics (Fractions at Class 3 and Class 8 for level comparison, Algebra, Geometry), Physics, Chemistry, Biology, English, EVS, History, Geography, Economics, Computer Science, Programming, AI/ML and one custom subject (Indian Classical Music), in English, Hindi, Kannada and Telugu.

## Results

| Date | Provider and model | Runs | Passed automatic checks | Human-reviewed | Reviewer | Notes |
|---|---|---|---|---|---|---|
| (none yet) | | | | | | |
