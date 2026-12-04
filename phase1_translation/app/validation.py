"""Bhasha Accuracy Guardian: structural checks on a translation.

It checks things a program can check reliably: numbers, units, formulas, paragraph count, the script of the output and
glossary terms. It cannot tell whether a sentence means the same thing, so a clean result is not proof that the
translation is correct; a fluent speaker or teacher still needs to review it.
"""
from __future__ import annotations

import re

from . import glossary
from bhasha_shared.language_registry import registry
from bhasha_shared.text_safety import missing_numbers, unsupported_numbers

SCRIPT_RANGES = {
    "Devanagari": (0x0900, 0x097F), "Bengali": (0x0980, 0x09FF), "Gurmukhi": (0x0A00, 0x0A7F),
    "Gujarati": (0x0A80, 0x0AFF), "Odia": (0x0B00, 0x0B7F), "Tamil": (0x0B80, 0x0BFF), "Telugu": (0x0C00, 0x0C7F),
    "Kannada": (0x0C80, 0x0CFF), "Malayalam": (0x0D00, 0x0D7F), "Arabic": (0x0600, 0x06FF),
}
UNITS = ["cm", "mm", "km", "kg", "mg", "mL", "ml", "m/s", "m/s²", "km/h", "°C", "K", "J", "kJ", "W", "kW", "kWh", "V",
         "A", "Ω", "N", "Pa", "Hz", "mol", "L", "%"]
_FORMULA = re.compile(r"\b(?:[A-Z][a-z]?[0-9₀-₉]*){2,}\b|[A-Za-z]\s*[²³]|[a-zA-Z]\^\d|√|π")


def script_share(text: str, lang_code: str) -> float | None:
    """Share of letters in the language's script, or None when the script is not one we can check (e.g. Latin)."""
    lang = registry.get_language(lang_code)
    rng = SCRIPT_RANGES.get(lang["script"]) if lang else None
    letters = [c for c in text if c.isalpha()]
    if not letters:
        return 0.0
    if lang and lang["script"] == "Latin":
        return round(sum(c.isascii() for c in letters) / len(letters), 2)
    if not rng:
        return None
    return round(sum(rng[0] <= ord(c) <= rng[1] for c in letters) / len(letters), 2)


# Scripts a model sometimes slips into by mistake (e.g. Sinhala words inside a Kannada sentence). Used only to spot
# letters from the wrong script; language detection still uses SCRIPT_RANGES.
_OTHER_SCRIPTS = {**SCRIPT_RANGES, "Sinhala": (0x0D80, 0x0DFF), "Thai": (0x0E00, 0x0E7F),
                  "Myanmar": (0x1000, 0x109F), "Cyrillic": (0x0400, 0x04FF)}


def foreign_scripts(text: str, lang_code: str) -> list[str]:
    """Scripts other than the target's (and Latin, used for code, units and names) that appear in the text."""
    lang = registry.get_language(lang_code)
    own = lang["script"] if lang else None
    if own not in SCRIPT_RANGES:  # Latin, CJK and other scripts are not checked
        return []
    found = []
    for name, (lo, hi) in _OTHER_SCRIPTS.items():
        if name != own and sum(lo <= ord(c) <= hi for c in text if c.isalpha()) >= 2:
            found.append(name)
    return found


def _units_in(text: str) -> list[str]:
    found = []
    for u in UNITS:
        if re.search(rf"(?<![A-Za-z]){re.escape(u)}(?![A-Za-z])", text):
            found.append(u)
    return found


def _paragraphs(text: str) -> int:
    return len([p for p in re.split(r"\n\s*\n", text.strip()) if p.strip()])


def check_translation(source: str, translated: str, target: str, *, subject: str | None = None,
                      literal: bool = True) -> dict:
    issues: list[dict] = []

    def add(kind: str, severity: str, message: str, items=None):
        issues.append({"check": kind, "severity": severity, "message": message, "items": items or []})

    lost = missing_numbers(source, translated)
    if lost:
        add("numbers", "warning", "These numbers from the original do not appear in the translation: "
            + ", ".join(lost) + ". Check them before use.", lost)
    if literal:
        extra = unsupported_numbers(source, translated)
        if extra:
            add("numbers", "info", "The translation has numbers that are not in the original: " + ", ".join(extra) + ".", extra)

    lost_units = [u for u in _units_in(source) if u not in _units_in(translated)]
    if lost_units:
        add("units", "warning", "These units are missing from the translation: " + ", ".join(lost_units) + ".", lost_units)

    src_formulas = set(_FORMULA.findall(source))
    lost_formulas = sorted(f for f in src_formulas if f not in translated)
    if lost_formulas:
        add("formulas", "warning", "These formulas or symbols changed or are missing: " + ", ".join(lost_formulas) + ".",
            lost_formulas)

    if literal and _paragraphs(source) != _paragraphs(translated):
        add("paragraphs", "info", f"The original has {_paragraphs(source)} paragraphs; the translation has "
            f"{_paragraphs(translated)}.")

    share = script_share(translated, target)
    if share is not None and share < 0.6:
        add("script", "warning", f"Only {int(share * 100)}% of the letters are in the expected script for "
            f"{registry.language_name(target)}. The output may be in the wrong language.")
    other = foreign_scripts(translated, target)
    if other:
        add("script", "warning", f"The translation contains {', '.join(other)} letters, which are not "
            f"{registry.language_name(target)}. Part of it may be in the wrong language.", other)

    for e in glossary.matches(source, target, subject):
        if e["targets"][target] not in translated:
            sev = "warning" if glossary.is_reviewed(e, target) else "info"
            add("terminology", sev, f"'{e['term']}' ({e['subject']}): the "
                + ("approved" if sev == "warning" else "suggested, not yet reviewed,")
                + f" term '{e['targets'][target]}' was not used. A teacher should check this term.", [e["term"]])

    return {
        "passed": not any(i["severity"] == "warning" for i in issues),
        "issues": issues,
        "script_share": share,
        "note": "Automatic structural checks only. They do not prove the meaning is correct.",
    }
