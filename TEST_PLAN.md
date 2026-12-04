# Test plan

| Level | Where | What | Needs a key |
|---|---|---|---|
| Unit and API | backend/phase1_translation/tests | translation, modes, glossary, Guardian, detection, feedback, structured shape, independence from Phase 2 libraries | no |
| Unit and API | backend/phase2_education/tests | learning tools, STEM, 3D, challenges, accounts, class codes, Phase 1 down and up (test double), audit regressions | no |
| Browser | backend/phase2_education/tests/e2e | ui_check (21), ui_check_3d (17), ui_check_merged (11) against both backends and the [STUB] model | no |
| Availability | manual or scripted | Phase 1 down, Phase 2 down, both up (see PRD_CHANGES.md) | no |
| Live AI | tools/live_eval.py in each backend, tools/live_check_stem.py | real model output, rated by fluent speakers | yes |

Results from the build workspace: Phase 1 35 passed, Phase 2 303 passed, browser 21/21, 17/17, 11/11. Live AI: not run (no network access to providers from the workspace).
