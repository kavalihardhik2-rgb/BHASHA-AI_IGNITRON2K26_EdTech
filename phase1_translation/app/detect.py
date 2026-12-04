"""Language detection: a script check first (fast, free, works offline), and the AI only when the script is shared
by several languages (for example Devanagari is used for Hindi, Marathi, Nepali, Sanskrit and Konkani)."""
from __future__ import annotations

from .validation import SCRIPT_RANGES
from bhasha_shared.errors import AppError
from bhasha_shared.language_registry import registry
from bhasha_shared.llm import generate_text, provider_status
from bhasha_shared.text_safety import wrap_untrusted

SCRIPT_LANGS = {
    "Devanagari": ["hi", "mr", "ne", "sa", "kok"], "Bengali": ["bn", "as", "mni"], "Gurmukhi": ["pa"],
    "Gujarati": ["gu"], "Odia": ["or"], "Tamil": ["ta"], "Telugu": ["te"], "Kannada": ["kn"], "Malayalam": ["ml"],
    "Arabic": ["ur", "ks", "ar"], "Latin": ["en", "fr", "es", "de"],
}


def _dominant_script(text: str) -> tuple[str | None, float]:
    letters = [c for c in text if c.isalpha()]
    if not letters:
        return None, 0.0
    counts = {name: sum(lo <= ord(c) <= hi for c in letters) for name, (lo, hi) in SCRIPT_RANGES.items()}
    counts["Latin"] = sum(c.isascii() for c in letters)
    name = max(counts, key=counts.get)
    return (name, counts[name] / len(letters)) if counts[name] else (None, 0.0)


async def detect_language(text: str, use_ai: bool = True) -> dict:
    script, share = _dominant_script(text)
    if not script:
        raise AppError("cannot_detect", "No letters found to detect a language from.", 422)
    candidates = [c for c in SCRIPT_LANGS.get(script, []) if registry.get_language(c)]
    result = {"script": script, "script_share": round(share, 2), "candidates": candidates, "method": "script"}
    if len(candidates) == 1:
        return {**result, "language": candidates[0], "confidence": "high" if share > 0.8 else "medium"}
    if use_ai and provider_status()["configured"]:
        reply = await generate_text(
            "You identify languages. Reply with only the ISO 639 code of the language of the text, from this list: "
            + ", ".join(candidates) + ".",
            wrap_untrusted(text[:2000], "TEXT"), max_tokens=10, temperature=0)
        code = reply.text.strip().lower().split()[0].strip(".,'\"") if reply.text.strip() else ""
        if code in candidates:
            return {**result, "language": code, "confidence": "medium", "method": "script+ai",
                    "provider": reply.provider, "model": reply.model}
    return {**result, "language": candidates[0] if candidates else None, "confidence": "low",
            "note": f"The {script} script is used by several languages ({', '.join(candidates)}); "
                    "this is the most common one. Choose the language yourself if it is wrong."}
