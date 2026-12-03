"""Live AI evaluation: runs the translation and content test sets against the REAL configured provider.

Usage (from backend/, with a key in backend/.env):
    python tools/live_eval.py                 # translation + content
    python tools/live_eval.py --only translation --limit 10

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

from app.errors import AppError  # noqa: E402
from app.schemas import LessonRequest, QuizRequest, WorksheetRequest  # noqa: E402
from app.services.learning import generators  # noqa: E402
from app.services.llm import provider_status  # noqa: E402
from app.services.text_safety import missing_numbers  # noqa: E402
from app.services.translation.service import translate_text  # noqa: E402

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


async def eval_translation(limit: int | None) -> list[dict]:
    data = json.loads((EVAL_DIR / "translation_eval.json").read_text(encoding="utf-8"))["items"]
    rows = []
    for item in data[:limit] if limit else data:
        for tgt in item["targets"]:
            t0 = time.perf_counter()
            row = {"id": item["id"], "pair": f"{item['source_language']}→{tgt}", "source": item["text"],
                   "meaning": item.get("meaning"), "human_rating_1_to_5": None, "human_notes": None}
            try:
                r = await translate_text(item["text"], item["source_language"], tgt)
                out = r["translated_text"]
                kept = [k for k in item["keep"] if _norm(k) in _norm(out)]
                row.update({
                    "output": out, "seconds": round(time.perf_counter() - t0, 1),
                    "script_share": script_share(out, tgt),
                    "numbers_missing": missing_numbers(item["text"], out),
                    "keep_missing": [k for k in item["keep"] if k not in kept],
                    "paragraphs_same": item["text"].count("\n\n") == out.count("\n\n"),
                    "warnings": r["meta"]["warnings"],
                })
                row["auto_pass"] = (row["script_share"] >= 0.6 and not row["numbers_missing"]
                                    and not row["keep_missing"] and row["paragraphs_same"])
            except AppError as e:
                row.update({"error": e.message, "auto_pass": False, "seconds": round(time.perf_counter() - t0, 1)})
            rows.append(row)
            print(f"{row['id']:14} {row['pair']:6} {'ok ' if row['auto_pass'] else 'FLAG'} {row.get('error', '')}")
    return rows


def _avg_sentence_words(text: str) -> float:
    sents = [s for s in re.split(r"[.!?।]\s+", text) if s.strip()]
    return round(sum(len(s.split()) for s in sents) / max(1, len(sents)), 1)


async def eval_content(limit: int | None) -> list[dict]:
    cases = json.loads((EVAL_DIR / "content_eval.json").read_text(encoding="utf-8"))["cases"]
    rows = []
    for c in cases[:limit] if limit else cases:
        base = {**c, "difficulty": "medium"}
        row = {**c, "teacher_rating_1_to_5": None, "level_appropriate": None, "factual_errors_found": None, "teacher_notes": None}
        t0 = time.perf_counter()
        try:
            lesson = await generators.generate_lesson(LessonRequest(**base, length="short"))
            ws = await generators.generate_worksheet(WorksheetRequest(**base, num_questions=5,
                                                                      question_types=["mcq", "true_false", "short_answer"]))
            quiz = await generators.generate_quiz(QuizRequest(**base, num_questions=5))
            L = lesson["primary"]["lesson"]
            body = " ".join([L["introduction"]] + [s["explanation"] for s in L["sections"]])
            topic_words = [w for w in re.findall(r"[a-z]{4,}", c["topic"].lower())]
            row.update({
                "seconds": round(time.perf_counter() - t0, 1),
                "lesson_title": L["title"], "sections": len(L["sections"]), "examples": len(L["examples"]),
                "avg_sentence_words": _avg_sentence_words(body) if c["language"] == "en" else None,
                "mentions_topic": (any(w in body.lower() for w in topic_words) if c["language"] == "en" and topic_words else None),
                "worksheet_questions": len(ws["worksheet"]["questions"]), "quiz_questions": len(quiz["quiz"]["questions"]),
                "lesson": L, "worksheet": ws["worksheet"], "quiz": quiz["quiz"],
                "warnings": lesson["meta"]["warnings"] + ws["meta"]["warnings"],
            })
            row["auto_pass"] = row["worksheet_questions"] == 5 and row["quiz_questions"] == 5 and row["mentions_topic"] is not False
        except AppError as e:
            row.update({"error": e.message, "auto_pass": False})
        rows.append(row)
        print(f"{c['subject'][:22]:22} class {c['grade']:2} {c['language']}  {'ok ' if row['auto_pass'] else 'FLAG'} {row.get('error', '')}")
    return rows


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
                  "| ID | Pair | Script share | Numbers lost | Tokens lost | Paragraphs kept | Auto | Output |", "|---|---|---|---|---|---|---|---|"]
        for r in tr:
            out = (r.get("output") or r.get("error", "")).replace("\n", " ⏎ ").replace("|", "/")[:120]
            lines.append(f"| {r['id']} | {r['pair']} | {r.get('script_share', '')} | {', '.join(r.get('numbers_missing', []))} | "
                         f"{', '.join(r.get('keep_missing', []))} | {r.get('paragraphs_same', '')} | {'pass' if r['auto_pass'] else 'FLAG'} | {out} |")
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
    ap.add_argument("--only", choices=["translation", "content"])
    ap.add_argument("--limit", type=int)
    args = ap.parse_args(argv)
    status = provider_status()
    if not status["configured"]:
        sys.exit("No AI provider configured. Add a key to backend/.env first.")
    if not allow_stub and (str(status["model"]).startswith("stub") or str(status["provider"]).startswith("fake")):
        sys.exit("This is the test stub, not a real model. Live results must come from a real provider.")
    tr = await eval_translation(args.limit) if args.only in (None, "translation") else []
    ct = await eval_content(args.limit) if args.only in (None, "content") else []
    path = write_report(status, tr, ct, out_dir or ROOT.parent / "docs" / "live_eval_runs")
    print(f"\nWrote {path}.md and .json")
    return path


if __name__ == "__main__":
    asyncio.run(main())
