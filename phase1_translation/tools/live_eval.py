"""Live AI evaluation of TRANSLATION (Phase 1): runs the translation test set against the REAL configured provider.

Usage (from backend/phase1_translation, with a key in this folder's .env):
    python tools/live_eval.py                 # all 60 translation runs
    python tools/live_eval.py --limit 10

Writes docs/live_eval_runs/<date>_<provider>.json and .md. The automatic checks only catch mechanical problems
(wrong script, lost numbers or formulas, broken answer keys). They do NOT measure translation quality: every row has
empty columns for a fluent speaker or teacher to fill in. Copy the summary into docs/LIVE_AI_VALIDATION_REPORT.md.
"""
from __future__ import annotations

import argparse
import asyncio
import datetime as dt
import json
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import app  # noqa: E402,F401  (shared code on the path, this phase's .env loaded)

from bhasha_shared.errors import AppError  # noqa: E402
from bhasha_shared.llm import provider_status  # noqa: E402
from bhasha_shared.text_safety import missing_numbers  # noqa: E402
from app.service import translate_text  # noqa: E402
from app import glossary  # noqa: E402

SCRIPTS = {"hi": (0x0900, 0x097F), "kn": (0x0C80, 0x0CFF), "te": (0x0C00, 0x0C7F)}
EVAL_DIR = ROOT / "evaluation"


def script_share(text: str, lang: str) -> float:
    """Share of letters written in the expected script (Latin for English)."""
    letters = [c for c in text if c.isalpha()]
    if not letters:
        return 0.0
    if lang == "en":
        ok = sum(1 for c in letters if c.isascii())
    else:
        lo, hi = SCRIPTS[lang]
        ok = sum(1 for c in letters if lo <= ord(c) <= hi)
    return round(ok / len(letters), 2)


def _norm(s: str) -> str:
    return re.sub(r"\s+", "", s).casefold()


def glossary_use(item: dict, target: str, output: str) -> list[dict]:
    """For items that name science terms: the glossary equivalent, whether a teacher reviewed it, and whether it
    appears in the output. Reported only; unreviewed terms are suggestions, not the right answer."""
    out = []
    for e in glossary.matches(item["text"], target, item.get("subject")):
        if e["term"].lower() in [t.lower() for t in item.get("terms", [])]:
            expected = e["targets"][target]
            out.append({"term": e["term"], "expected": expected, "reviewed": glossary.is_reviewed(e, target),
                        "used": _norm(expected) in _norm(output)})
    return out


async def eval_translation(limit: int | None, terms_only: bool = False) -> list[dict]:
    data = json.loads((EVAL_DIR / "translation_eval.json").read_text(encoding="utf-8"))["items"]
    if terms_only:
        data = [i for i in data if i.get("terms")]
    rows = []
    for item in data[:limit] if limit else data:
        for tgt in item["targets"]:
            t0 = time.perf_counter()
            row = {"id": item["id"], "pair": f"{item['source_language']}→{tgt}", "source": item["text"],
                   "meaning": item.get("meaning"), "human_rating_1_to_5": None, "human_notes": None}
            try:
                r = await translate_text(item["text"], item["source_language"], tgt, subject=item.get("subject"))
                out = r["translated_text"]
                kept = [k for k in item["keep"] if _norm(k) in _norm(out)]
                row.update({
                    "output": out, "seconds": round(time.perf_counter() - t0, 1),
                    "script_share": script_share(out, tgt),
                    "numbers_missing": missing_numbers(item["text"], out),
                    "keep_missing": [k for k in item["keep"] if k not in kept],
                    "paragraphs_same": item["text"].count("\n\n") == out.count("\n\n"),
                    "warnings": r["meta"]["warnings"],
                    "glossary": glossary_use(item, tgt, out),
                })
                row["auto_pass"] = (row["script_share"] >= 0.6 and not row["numbers_missing"]
                                    and not row["keep_missing"] and row["paragraphs_same"]
                                    and all(g["used"] for g in row["glossary"] if g["reviewed"]))
            except AppError as e:
                row.update({"error": e.message, "auto_pass": False, "seconds": round(time.perf_counter() - t0, 1)})
            rows.append(row)
            print(f"{row['id']:14} {row['pair']:6} {'ok ' if row['auto_pass'] else 'FLAG'} {row.get('error', '')}")
    return rows


def _terms(row: dict) -> str:
    return ", ".join(f"{g['term']}={'used' if g['used'] else 'NOT used'}{'' if g['reviewed'] else ' (unreviewed)'}"
                     for g in row.get("glossary", []))


def write_report(status: dict, tr: list, ct: list, out_dir: Path) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    stamp = dt.datetime.now().strftime("%Y-%m-%d_%H%M")
    base = out_dir / f"{stamp}_{status['provider']}"
    base.with_suffix(".json").write_text(json.dumps({"provider": status, "translation": tr, "content": ct},
                                                    ensure_ascii=False, indent=1), encoding="utf-8")
    lines = [f"# Live AI evaluation run {stamp}", "",
             f"Provider: {status['provider']} · model: {status['model']}", "",
             "Automatic checks catch mechanical problems only. Quality needs the human columns in the JSON file.", ""]
    if tr:
        ok = sum(r["auto_pass"] for r in tr)
        lines += ["## Translation", "", f"{ok} of {len(tr)} runs passed the automatic checks.", "",
                  "| ID | Pair | Script share | Numbers lost | Tokens lost | Paragraphs kept | Glossary term | Auto | Output |",
                  "|---|---|---|---|---|---|---|---|---|"]
        for r in tr:
            out = (r.get("output") or r.get("error", "")).replace("\n", " ⏎ ").replace("|", "/")[:120]
            lines.append(f"| {r['id']} | {r['pair']} | {r.get('script_share', '')} | {', '.join(r.get('numbers_missing', []))} | "
                         f"{', '.join(r.get('keep_missing', []))} | {r.get('paragraphs_same', '')} | {_terms(r)} | "
                         f"{'pass' if r['auto_pass'] else 'FLAG'} | {out} |")
    if ct:
        ok = sum(r["auto_pass"] for r in ct)
        lines += ["", "## Content generation", "", f"{ok} of {len(ct)} cases passed the automatic checks.", "",
                  "| Subject | Topic | Class | Lang | Sections | Avg sentence words | Mentions topic | Worksheet Qs | Quiz Qs | Auto |",
                  "|---|---|---|---|---|---|---|---|---|---|"]
        for r in ct:
            lines.append(f"| {r['subject']} | {r['topic']} | {r['grade']} | {r['language']} | {r.get('sections', '')} | "
                         f"{r.get('avg_sentence_words', '')} | {r.get('mentions_topic', '')} | {r.get('worksheet_questions', '')} | "
                         f"{r.get('quiz_questions', '')} | {'pass' if r['auto_pass'] else 'FLAG: ' + r.get('error', '')} |")
    base.with_suffix(".md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return base


async def main(argv=None, out_dir: Path | None = None, allow_stub: bool = False) -> Path:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", choices=["translation", "terminology"])
    ap.add_argument("--limit", type=int)
    args = ap.parse_args(argv)
    status = provider_status()
    if not status["configured"]:
        sys.exit("No AI provider configured. Add a key to backend/phase1_translation/.env first.")
    if not allow_stub and (str(status["model"]).startswith("stub") or str(status["provider"]).startswith("fake")):
        sys.exit("This is the test stub, not a real model. Live results must come from a real provider.")
    tr = await eval_translation(args.limit, terms_only=args.only == "terminology")
    ct = []
    path = write_report(status, tr, ct, out_dir or ROOT.parents[1] / "docs" / "live_eval_runs")
    print(f"\nWrote {path}.md and .json")
    return path


if __name__ == "__main__":
    asyncio.run(main())
