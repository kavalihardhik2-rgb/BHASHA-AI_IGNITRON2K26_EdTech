# B Mohan Krishna: 3D Explore, testing and demo

## Files you own

- backend/app/models3d/catalogue.json: the 8 models with their hotspots, insights and quiz questions
- backend/app/models3d/solids.py: the Shapes lab (cube, cuboid, cylinder, cone, sphere, hemisphere) with exact formulas
- backend/app/routes/models3d.py: catalogue, topic search, label translation, solid builder
- backend/tools/build_models.py: builds the .glb files in frontend/public/models/ from simple shapes
- frontend/src/pages/Explore3D.jsx: the viewer, guided tour, hotspots, quiz, Shapes lab
- backend/tests/: all automated tests, including e2e/ (browser checks) and the test-only stub AI server
- backend/evaluation/ and tools/live_eval.py: the live AI evaluation sets (with Hardhik)

## Before the event

1. Run all three test suites once and make sure they pass on your laptop:
   ```
   cd backend
   pip install -r requirements-dev.txt
   pytest -q
   ```
   The browser checks are explained in docs/TEST_REPORT.md.
2. Go through the animal cell, the Earth and the Shapes lab until you can give the tour without notes.
3. Try "View in your room" on an Android phone. Note whether it works. It has never been tested on a real phone.
4. Write the demo script with the team, using section 14 of the project PDF as a starting point.

## At the event

- Write tests for "Ask about this chapter" as the others build it: the schema limits, the rejection of citations to passages that weren't sent, the "not found" answer, and a browser check for the new page.
- Run `pytest -q` after every merge to main and tell the team straight away when something breaks.
- From hour 16: rehearse the demo twice with the whole team and time it.
- Record a backup video of the full demo on the demo laptop, in case the Wi-Fi or the AI provider fails during judging.
- If there's time, add one more 3D model that matches an NCERT chapter you're demoing. Follow how build_models.py makes the existing ones.

## What judges may ask you

- How were the 3D models made? In Python with trimesh, from simple shapes with real proportions: water's 104.5° bond angle, methane's 109.5°, ten DNA base pairs per turn, Earth's layers at real depths. Each model says where it isn't to scale.
- How do you know the Shapes lab is right? The numbers come from the standard formulas, not from AI. A test also measures the volume and area of the actual 3D mesh and checks they match the formulas within 1%.
- What is tested? 105 backend tests, 21 browser checks of the main app, 14 checks of 3D Explore, and an accessibility check with zero violations. Live AI quality hasn't been tested yet. Be honest about that if asked.
- Why a stub AI in tests? So the tests run without a key and give the same result every time. The live evaluation tool refuses to run against the stub.
