"""Translation feedback ("Flag as inaccurate"), stored as JSON lines in phase1_translation/data/feedback.jsonl.

Stores the texts so reviewers can improve the glossary and evaluation sets, but no user id, name or IP address.
The data folder is excluded from git. Delete the file to remove all feedback.
"""
from __future__ import annotations

import json
import os
import threading
import time
from pathlib import Path

_LOCK = threading.Lock()


def _path() -> Path:
    default = Path(__file__).resolve().parents[1] / "data" / "feedback.jsonl"
    return Path(os.getenv("TRANSLATION_FEEDBACK_FILE", str(default)))


def add(record: dict) -> None:
    p = _path()
    p.parent.mkdir(parents=True, exist_ok=True)
    with _LOCK, p.open("a", encoding="utf-8") as f:
        f.write(json.dumps({"at": round(time.time()), **record}, ensure_ascii=False) + "\n")


def summary() -> dict:
    p = _path()
    if not p.is_file():
        return {"count": 0, "by_pair": {}}
    by_pair: dict[str, int] = {}
    count = 0
    for line in p.read_text(encoding="utf-8").splitlines():
        try:
            r = json.loads(line)
        except ValueError:
            continue
        count += 1
        key = f"{r.get('source_language')}-{r.get('target_language')}"
        by_pair[key] = by_pair.get(key, 0) + 1
    return {"count": count, "by_pair": by_pair}


def recent(limit: int = 50) -> list[dict]:
    """Newest reports first, for teachers reviewing translations. Holds no user id, name or address."""
    p = _path()
    if not p.is_file():
        return []
    out = []
    for line in p.read_text(encoding="utf-8").splitlines()[-limit:]:
        try:
            out.append(json.loads(line))
        except ValueError:
            continue
    return out[::-1]
