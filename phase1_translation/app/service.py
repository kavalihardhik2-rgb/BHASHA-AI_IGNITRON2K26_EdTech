"""Phase 1 translation service: text and structured translation through the language capability registry and
the configured AI provider, with educational context, explanation modes, glossary hints and the Accuracy Guardian.

Speech to text and text to speech are provided by the browser (Web Speech API), not by this service; the
capability matrix reports them as browser-provided.
"""
from __future__ import annotations

import json
import logging
import re

from bhasha_shared.settings import get_settings
from bhasha_shared.errors import AppError, UnsupportedLanguage
from bhasha_shared.language_registry import registry
from . import glossary
from .schemas import TranslationOut
from .validation import check_translation, foreign_scripts

logger = logging.getLogger("bhasha.translation")
from bhasha_shared.chunking import _split_long
from bhasha_shared.llm import extract_json, generate_json, generate_text
from bhasha_shared.schemas_common import AIMeta
from bhasha_shared.structure import same_shape
from bhasha_shared.text_safety import UNTRUSTED_RULE, wrap_untrusted

MODES = {
    "literal": None,
    "simple": "Do not translate word for word. Rewrite the passage as a SIMPLE explanation in the target language "
              "for a young learner: short sentences, everyday words, one idea per sentence.",
    "classroom": "Do not translate word for word. Rewrite the passage as a CLASSROOM explanation in the target "
                 "language, the way a teacher would explain it to the class, keeping every fact.",
    "advanced": "Do not translate word for word. Rewrite the passage as an ADVANCED explanation in the target "
                "language for older students, keeping correct technical terms and every fact.",
}

TRANSLATOR_SYSTEM = (
    "You are a professional translator for educational content in Indian classrooms. Translate faithfully: "
    "preserve meaning and tone. Do not add, omit or explain content inside the translation. Translate directly "
    "between the two languages requested; do not route through a third language. Use natural, standard written "
    "forms of the target language.\n"
    "Keep exactly as written: every number (keep the same digits; do not convert them to another script), "
    "mathematical and chemical formulas, units and symbols (cm, kg, °C, %, H₂O, x² + y²), code, URLs, and the "
    "names of people and places (write names in the target script where that is normal, but never change them). "
    "Keep the same paragraph and line breaks, and the same bullet or numbering structure.\n" + UNTRUSTED_RULE
)
CHUNK_CHARS = 3500  # translate long texts in parts so the reply never hits the model's output limit


def _status_map(codes: list[str], capability: str) -> dict[str, str]:
    return {c: registry.status_of(c, capability) for c in codes}


def normalise_language_code(value: str | None) -> str | None:
    """Accept 'hi', 'hi-IN', 'HI_in', 'Hindi' or 'हिन्दी' and return the registry code, or the cleaned value."""
    if not value:
        return None
    v = value.strip().lower()
    if registry.get_language(v):
        return v
    base = re.split(r"[-_\s]", v)[0]
    if registry.get_language(base):
        return base
    for lang in registry.all_languages():
        if v in (lang["name"].lower(), lang["native_name"].lower()):
            return lang["code"]
    return base or None


def split_for_translation(text: str, max_chars: int = CHUNK_CHARS) -> list[str]:
    """Split on paragraph boundaries (sentences for very long paragraphs). Joining the parts with blank lines
    restores the original paragraph layout."""
    if len(text) <= max_chars:
        return [text]
    parts, current = [], ""
    for para in re.split(r"\n\s*\n", text):
        pieces = [para] if len(para) <= max_chars else _split_long(para, max_chars)
        for piece in pieces:
            if current and len(current) + len(piece) + 2 > max_chars:
                parts.append(current)
                current = piece
            else:
                current = f"{current}\n\n{piece}" if current else piece
    if current:
        parts.append(current)
    return parts


def _context_line(subject: str | None, grade: int | None, topic: str | None) -> str:
    bits = []
    if subject:
        bits.append(f"subject: {subject}")
    if topic:
        bits.append(f"topic: {topic}")
    if grade:
        bits.append(f"for a Class {grade} student")
    return ("Educational context (use it to choose the right meaning of subject terms; do not add it to the "
            "output): " + ", ".join(bits) + ".\n") if bits else ""


async def _translate_once(text: str, src: str, tgt_lang: dict, pron: str, extra: str = ""):
    src_desc = "Detect the source language" if src == "auto" else (
        f"Source language: {registry.language_name(src)} ({src})")
    prompt = (
        f"{src_desc}.\nTarget language: {tgt_lang['name']} ({tgt_lang['native_name']}, {tgt_lang['script']} script).\n"
        f"{extra}"
        f"Set 'detected_language' to the ISO 639-1 code (two letters, e.g. 'hi') of the source text's language.{pron}\n"
        "If a word is genuinely ambiguous, mention it in 'notes' (in English); otherwise set notes to null.\n\n"
        f"Text to translate:\n{wrap_untrusted(text, 'TEXT')}"
    )
    return await generate_json(TRANSLATOR_SYSTEM, prompt, TranslationOut, temperature=0.2,
                               max_tokens=min(8000, max(1024, len(text) * 3)))


async def translate_text(text: str, source_language: str, target_language: str, *,
                         include_pronunciation: bool = False, allow_untested: bool = False,
                         subject: str | None = None, grade: int | None = None, topic: str | None = None,
                         mode: str = "literal") -> dict:
    settings = get_settings()
    text = text.strip()
    if not text:
        raise AppError("empty_input", "Enter some text to translate.", 422)
    if len(text) > settings.max_text_chars:
        raise AppError("input_too_long",
                       f"Text is too long ({len(text)} characters). The limit is {settings.max_text_chars}.", 413)

    src = source_language.strip().lower()
    tgt = target_language.strip().lower()
    warnings: list[str] = []

    registry.require(tgt, "text_translation", allow_untested)
    if src != "auto":
        registry.require(src, "text_translation", allow_untested)
        if src == tgt:
            raise UnsupportedLanguage("Source and target languages are the same. Choose a different target language.")

    tgt_lang = registry.get_language(tgt)
    pron = ""
    if include_pronunciation and tgt != "en":
        if registry.status_of(tgt, "pronunciation") in registry.USABLE or allow_untested:
            pron = (" Also give 'pronunciation': a simple romanised (Latin-letter) reading of the translated text "
                    "to help an English reader pronounce it.")
        else:
            warnings.append(f"Pronunciation guide is not available for {tgt_lang['name']}.")

    if mode not in MODES:
        raise AppError("invalid_mode", "Mode must be literal, simple, classroom or advanced.", 422)
    hints = glossary.prompt_hints(text, tgt, subject)
    extra = _context_line(subject, grade, topic)
    if hints:
        extra += hints + "\n"
    if MODES[mode]:
        extra += MODES[mode] + "\n"

    parts = split_for_translation(text)
    outputs, results = [], []
    detected = None
    for i, part in enumerate(parts):
        part_src = src if src != "auto" or detected is None else (
            detected if registry.get_language(detected) else "auto")
        out, result = await _translate_once(part, part_src, tgt_lang, pron, extra)
        wrong = foreign_scripts(out.translated_text, tgt)
        if wrong:  # the model slipped into another language: ask once more, naming the mistake
            logger.info("Translation to %s contained %s letters; retrying once", tgt, ",".join(wrong))
            out, result = await _translate_once(
                part, part_src, tgt_lang, pron,
                extra + f"Your previous reply contained {', '.join(wrong)} letters. Write the translation only in "
                        f"{tgt_lang['name']} ({tgt_lang['script']} script); keep code, units and names as they are.\n")
        outputs.append(out)
        results.append(result)
        if i == 0:
            detected = normalise_language_code(out.detected_language)

    if src == "auto":
        if detected and registry.get_language(detected) is None:
            warnings.append(f"Detected language '{detected}' is not in the BHASHA AI catalogue; result is unverified.")
        elif detected:
            dstat = registry.status_of(detected, "text_translation")
            if dstat not in registry.USABLE and not allow_untested:
                raise UnsupportedLanguage(
                    f"The text appears to be {registry.language_name(detected)}, which has not been tested for "
                    "translation. Enable untested languages in Language Settings to continue.")
        if detected == tgt:
            warnings.append("The text already appears to be in the target language.")

    translated = "\n\n".join(o.translated_text.strip() for o in outputs)
    used = [c for c in [detected if src == "auto" else src, tgt] if c]
    statuses = _status_map(used, "text_translation")
    if any(s == "not_tested" for s in statuses.values()):
        warnings.append("This language pair has not been tested. Have a fluent speaker check the result.")
    if any(r.truncated for r in results):
        warnings.append("The translation may be incomplete because the AI reply hit its length limit.")
    guardian = check_translation(text, translated, tgt, subject=subject, literal=(mode == "literal"))
    for issue in guardian["issues"]:
        if issue["severity"] == "warning":
            warnings.append(issue["message"])
    if mode != "literal":
        warnings.append(f"This is a {mode} explanation written by AI, not a word-for-word translation.")
    notes = [o.notes for o in outputs if o.notes]
    pronunciation = "\n\n".join(o.pronunciation for o in outputs if o.pronunciation) if pron else None

    return {
        "source_text": text,
        "translated_text": translated,
        "source_language": src,
        "detected_language": detected,
        "target_language": tgt,
        "pronunciation": pronunciation or None,
        "notes": " ".join(notes) or None,
        "parts": len(parts),
        "mode": mode,
        "is_literal": mode == "literal",
        "context": {"subject": subject, "grade": grade, "topic": topic},
        "guardian": guardian,
        "meta": AIMeta(provider=results[0].provider, model=results[0].model, language_status=statuses,
                       warnings=warnings).model_dump(),
    }


# ---------- structured content (lessons, worksheets, flashcards, quizzes, 3D model labels) ----------
async def translate_structured(data: dict, target_language: str, grade: int, allow_untested: bool = False) -> dict:
    """Translate the string values of a JSON object, keeping keys, list lengths, ids and answer indexes identical.
    The caller (the Education service) validates the result against its own schema as well."""
    status = registry.require(target_language, "text_translation", allow_untested)
    tgt = registry.get_language(target_language)
    prompt = (
        f"Translate every human-readable string value in this JSON object into {tgt['name']} "
        f"({tgt['native_name']}, {tgt['script']} script) for a Class {grade} student. Keep every key, every array "
        "length and the order exactly the same. Do not translate the values of 'id' or 'type' fields. Keep formulas, "
        "numbers, code and units unchanged. When a technical term is usually taught in English, add the English term in "
        "brackets after the native term once. A true/false answer must stay exactly 'True' or 'False'.\n\n"
        + wrap_untrusted(json.dumps(data, ensure_ascii=False), "JSON")
        + "\nReturn ONLY the translated JSON object, with no markdown fences and no commentary."
    )
    last = ""
    for attempt in range(2):
        result = await generate_text(TRANSLATOR_SYSTEM, prompt + (f"\nYour previous reply was not usable: {last}" if last else ""),
                                     max_tokens=8000, temperature=0.2, json_output=True)
        try:
            out = extract_json(result.text)
        except ValueError:
            last = "it was not valid JSON."
            continue
        diff = same_shape(data, out)
        if diff is None:
            warnings = ["Translated by AI and not yet reviewed by a fluent speaker."]
            if status == "not_tested":
                warnings.append("This language has not been tested.")
            return {"language": target_language, "content": out,
                    "meta": AIMeta(provider=result.provider, model=result.model,
                                   language_status={target_language: status}, warnings=warnings).model_dump()}
        last = f"its structure changed ({diff.lstrip('.')})."
    raise AppError("translation_mismatch", f"The translation came back with a different structure: {last} Please try again.", 502)
