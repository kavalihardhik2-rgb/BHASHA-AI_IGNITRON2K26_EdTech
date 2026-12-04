"""Educational terminology glossary ("Meaning Lock").

Entries live in data/glossary.json with the English term, subject, a short definition, target-language equivalents
and a review status. Only entries a teacher or fluent speaker has marked "reviewed" are given to the AI as terms to use.
Unreviewed entries are never forced: the Accuracy Guardian only flags them for a person to check. When a term has
different meanings in different subjects (for example "cell" in biology and in physics), the hint is given only
when the request names the subject.

Teacher edits (BHASHA AI 3.0) are kept apart from the shipped file, in data/glossary_overrides.json next to the
translation feedback (outside git; GLOSSARY_OVERRIDES_FILE overrides the path). They are merged over the base entries.
Review status is per language ("review": {"kn": "reviewed"}), so approving a Kannada term does not mark the Hindi one
as reviewed; entries without it keep using the entry-wide "review_status".
"""
from __future__ import annotations

import json
import os
import threading
import time
from functools import lru_cache
from pathlib import Path
import re

_FILE = Path(__file__).with_name("data") / "glossary.json"
_LOCK = threading.Lock()


def overrides_path() -> Path:
    default = Path(__file__).resolve().parents[1] / "data" / "glossary_overrides.json"
    return Path(os.getenv("GLOSSARY_OVERRIDES_FILE", str(default)))


def _key(term: str, subject: str) -> tuple[str, str]:
    return term.strip().lower(), subject.strip().lower()


def _overrides() -> list[dict]:
    p = overrides_path()
    if not p.is_file():
        return []
    try:
        return json.loads(p.read_text(encoding="utf-8")).get("entries", [])
    except (OSError, ValueError):
        return []  # a damaged overrides file must not break translation


@lru_cache(maxsize=1)
def entries() -> list[dict]:
    base = json.loads(_FILE.read_text(encoding="utf-8"))["entries"]
    merged = {_key(e["term"], e["subject"]): dict(e, targets=dict(e.get("targets", {}))) for e in base}
    for o in _overrides():
        k = _key(o["term"], o["subject"])
        e = merged.setdefault(k, {"term": o["term"], "subject": o["subject"], "definition": o.get("definition", ""),
                                  "targets": {}, "review_status": "unreviewed", "ambiguous": False})
        if o.get("definition"):
            e["definition"] = o["definition"]
        e["targets"].update(o.get("targets", {}))
        e["review"] = {**e.get("review", {}), **o.get("review", {})}
        if o.get("reviewed_by"):
            e["reviewed_by"] = {**e.get("reviewed_by", {}), **o["reviewed_by"]}
    # A term used in more than one subject needs the subject named before it is used as a hint.
    counts: dict[str, int] = {}
    for term, _ in merged:
        counts[term] = counts.get(term, 0) + 1
    for (term, _), e in merged.items():
        if counts[term] > 1:
            e["ambiguous"] = True
    return list(merged.values())


def is_reviewed(entry: dict, language: str) -> bool:
    review = entry.get("review") or {}
    if language in review:
        return review[language] == "reviewed"
    return entry.get("review_status") == "reviewed"


def save_term(*, term: str, subject: str, language: str, text: str, status: str, reviewer: str,
              definition: str | None = None) -> dict:
    """Store a teacher's term for one language. status: 'reviewed' (a fluent teacher checked it) or 'unreviewed'."""
    if status not in ("reviewed", "unreviewed"):
        raise ValueError("status must be 'reviewed' or 'unreviewed'")
    with _LOCK:
        p = overrides_path()
        data = {"entries": _overrides()}
        k = _key(term, subject)
        o = next((x for x in data["entries"] if _key(x["term"], x["subject"]) == k), None)
        if o is None:
            o = {"term": term.strip(), "subject": subject.strip().lower(), "targets": {}, "review": {}}
            data["entries"].append(o)
        if definition:
            o["definition"] = definition.strip()
        o["targets"][language] = text.strip()
        o["review"][language] = status
        o.setdefault("reviewed_by", {})[language] = reviewer if status == "reviewed" else None
        o["updated"] = round(time.time())
        p.parent.mkdir(parents=True, exist_ok=True)
        tmp = p.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        tmp.replace(p)
        entries.cache_clear()
    return next(e for e in entries() if _key(e["term"], e["subject"]) == k)


def _present(term: str, text: str) -> bool:
    return re.search(rf"(?<![A-Za-z]){re.escape(term)}(?![A-Za-z])", text, re.IGNORECASE) is not None


def matches(text: str, target: str, subject: str | None) -> list[dict]:
    """Entries whose English term appears in the text and that have an equivalent in the target language.
    Ambiguous terms (several entries with the same term) are returned only for the named subject."""
    found = [e for e in entries() if e.get("targets", {}).get(target) and _present(e["term"], text)]
    by_term: dict[str, list[dict]] = {}
    for e in found:
        by_term.setdefault(e["term"].lower(), []).append(e)
    out = []
    for term, group in by_term.items():
        if len(group) == 1 and not group[0].get("ambiguous"):
            out.append(group[0])
            continue
        subj = (subject or "").strip().lower()
        out.extend(e for e in group if subj and e["subject"].lower() == subj)
    return out


def prompt_hints(text: str, target: str, subject: str | None) -> str:
    reviewed = [e for e in matches(text, target, subject) if is_reviewed(e, target)]
    if not reviewed:
        return ""
    pairs = "; ".join(f"{e['term']} = {e['targets'][target]}" for e in reviewed)
    return f"Use these teacher-approved terms: {pairs}."


def summary() -> dict:
    counts: dict[str, dict[str, int]] = {}
    for e in entries():
        for lang in e.get("targets", {}):
            c = counts.setdefault(lang, {"reviewed": 0, "unreviewed": 0})
            c["reviewed" if is_reviewed(e, lang) else "unreviewed"] += 1
    return {"entries": len(entries()), "by_language": counts}
