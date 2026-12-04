"""Quick live check of the merged STEM Lab with a REAL AI key (about 30 calls, 2 to 5 minutes).

Needs BOTH backends: the Translation backend (Phase 1, port 8001) running with a real key in
backend/phase1_translation/.env, then from backend/phase2_education:
    python tools/live_check_stem.py
It sends the STEM text to Phase 1 exactly as the app does.

What it does:
  1. Confirms the provider is configured and answers.
  2. Translates one explanation from 8 STEM topics and 4 village topics into Hindi, Kannada and Telugu, and checks
     automatically that the answer is in the right script and that every number and formula survived.
  3. Writes docs/live_eval_runs/<date>_stem_check.md with a table that has empty columns for a fluent speaker.

The automatic checks catch mechanical faults only. Whether the Kannada reads naturally is for a person to judge.
"""
from __future__ import annotations

import asyncio
import datetime as dt
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import app  # noqa: E402,F401

from bhasha_shared.errors import AppError  # noqa: E402
import httpx  # noqa: E402

from bhasha_shared.settings import get_settings  # noqa: E402
from bhasha_shared.text_safety import missing_numbers  # noqa: E402
from app.services.translation_client import translate_text  # noqa: E402
from app.stem.content import TOPIC  # noqa: E402
from app.stem.village import TOPICS as VILLAGE  # noqa: E402
sys.path.insert(0, str(ROOT / "tools"))
from live_eval import script_share  # noqa: E402

STEM = [("p_motion", "discoverer"), ("p_electric", "discoverer"), ("p_light", "explorer"), ("c_acids", "discoverer"),
        ("b_photo", "discoverer"), ("b_heart", "explorer"), ("m_mensuration", "discoverer"), ("m_prob", "explorer")]
VILLAGE_PICKS = [("Rainwater harvesting", "advanced"), ("Solar energy on farms", "student"),
                 ("Electricity in the home", "student"), ("Irrigation and water flow", "advanced")]
FORMULA_MARKS = ["=", "×", "/", "²", "³", "√", "π"]


def _formula_kept(src: str, out: str) -> bool:
    return all(out.count(m) >= src.count(m) for m in FORMULA_MARKS if m in src)


async def main() -> int:
    base = get_settings().translation_api_base_url
    try:
        health = httpx.get(f"{base}/health", timeout=5).json()
    except httpx.HTTPError:
        print(f"The Translation backend is not running at {base}. Start it first (see README).")
        return 1
    status = health["ai"]
    if not status.get("configured"):
        print("The Translation backend has no AI provider. Put your key in backend/phase1_translation/.env and restart it.")
        return 1
    if status.get("model") == "stub":
        print("This is the test stub, not a real model. Configure a real provider in backend/.env.")
        return 1
    print(f"Provider: {status['provider']} / {status['model']}")

    items = [(f"STEM {tid} ({lvl})", TOPIC[tid]["levels"][lvl]) for tid, lvl in STEM]
    items += [(f"Village: {name} ({lvl})", VILLAGE[name][lvl]) for name, lvl in VILLAGE_PICKS]
    rows, failures = [], 0
    for label, text in items:
        for lang in ("hi", "kn", "te"):
            t0 = time.perf_counter()
            try:
                r = await translate_text(text, "en", lang)
                out = r["translated_text"]
                share = script_share(out, lang)
                lost = missing_numbers(text, out)
                formula = _formula_kept(text, out)
                ok = share >= 0.6 and not lost and formula
                rows.append((label, lang, round(time.perf_counter() - t0, 1), share, ", ".join(lost) or "none",
                             "yes" if formula else "NO", "pass" if ok else "CHECK", out.replace("|", "/").replace("\n", " ")))
                failures += 0 if ok else 1
                print(f"{'ok   ' if ok else 'CHECK'} {label} -> {lang}  script {share}  lost numbers: {lost or 'none'}")
            except AppError as e:
                failures += 1
                rows.append((label, lang, round(time.perf_counter() - t0, 1), "-", "-", "-", f"ERROR {e.code}", e.message))
                print(f"ERROR {label} -> {lang}: {e.code}: {e.message}")
                if "API key" in e.message or "model" in e.message or "reach" in e.message:
                    print("Stopping: fix the key, model name or internet connection first (see the message above).")
                    break

    out_dir = ROOT.parents[1] / "docs" / "live_eval_runs"
    out_dir.mkdir(parents=True, exist_ok=True)
    stamp = dt.datetime.now().strftime("%Y-%m-%d_%H%M")
    path = out_dir / f"{stamp}_stem_check.md"
    lines = [f"# STEM Lab live translation check, {stamp}", "",
             f"Provider: {status['provider']} / {status['model']}. Automatic result: {len(rows) - failures} of {len(rows)} passed "
             "(right script, no lost numbers, formulas kept). Fluent-speaker columns are for a person to fill in.", "",
             "| Item | Lang | Seconds | Script share | Lost numbers | Formula kept | Auto | Output | Fluent speaker 1-5 | Notes |",
             "|---|---|---|---|---|---|---|---|---|---|"]
    lines += [f"| {a} | {b} | {c} | {d} | {e} | {f} | {g} | {h} |  |  |" for a, b, c, d, e, f, g, h in rows]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"\n{len(rows) - failures} of {len(rows)} passed the automatic checks. Report: {path}")
    return 0 if failures == 0 else 2


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
