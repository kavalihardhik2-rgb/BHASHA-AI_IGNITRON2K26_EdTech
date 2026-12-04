"""Translation API (Phase 1). Handlers stay thin: validate input, call a service, return its result."""
from __future__ import annotations

from fastapi import APIRouter, Query

from . import feedback, glossary
from .detect import detect_language
from .schemas import (DetectRequest, FeedbackRequest, StructuredTranslateRequest, TranslateRequest,
                      ValidateRequest)
from .service import translate_structured, translate_text
from .validation import check_translation
from bhasha_shared.language_registry import registry
from bhasha_shared.llm import probe_provider, provider_status, usage_stats
from bhasha_shared.settings import get_settings

router = APIRouter()
SERVICE = "translation"
VERSION = "2.0.0"

# Pairs exercised by the automated tests (with a test double) and by the live evaluation set. Live and human
# results are recorded in docs/LIVE_AI_VALIDATION_REPORT.md; nothing here changes until a real run is reviewed.
PAIRS = [("en", "hi"), ("en", "kn"), ("en", "te"), ("hi", "en"), ("kn", "en"), ("te", "en")]


@router.get("/health")
async def health(probe: bool = Query(default=False, description="Make one tiny real AI request (cached 5 min)")):
    status = provider_status()
    out = {"service": SERVICE, "version": VERSION, "status": "ok", "ai": status, "usage": usage_stats()}
    if probe:
        p = await probe_provider()
        out["ai_check"] = p
        if not p["reachable"]:
            out["status"] = "degraded"
    elif not status["configured"]:
        out["status"] = "degraded"
    return out


@router.get("/capabilities")
def capabilities():
    langs = registry.all_languages()
    return {
        "service": SERVICE,
        "languages": langs,
        "capability_definitions": registry.capability_definitions(),
        "statuses": list(registry.STATUSES),
        "status_names": {"verified": "verified", "tested": "tested", "experimental": "experimental", "not_tested": "untested",
                         "unavailable": "disabled"},
        "target_languages": [l["code"] for l in langs if l.get("target_release")],
        "pairs": [{"source": s, "target": t, "text_translation": max(registry.status_of(s, "text_translation"),
                                                                     registry.status_of(t, "text_translation"),
                                                                     key=list(registry.STATUSES).index)}
                  for s, t in PAIRS],
        "speech": "Speech to text and text to speech run in the browser (Web Speech API) and depend on the browser, "
                  "the device and its installed voices. This service has no server-side speech provider.",
        "glossary": glossary.summary(),
        "limits": {"max_text_chars": get_settings().max_text_chars},
    }


@router.post("/translate")
async def translate(req: TranslateRequest):
    return await translate_text(req.text, req.source_language, req.target_language,
                                include_pronunciation=req.include_pronunciation, allow_untested=req.allow_untested,
                                subject=req.subject, grade=req.grade, topic=req.topic, mode=req.mode)


@router.post("/translate/structured")
async def translate_json(req: StructuredTranslateRequest):
    return await translate_structured(req.data, req.target_language, req.grade, req.allow_untested)


@router.post("/translate/validate")
def validate(req: ValidateRequest):
    registry.get_language(req.target_language) or registry.require(req.target_language, "text_translation")
    return check_translation(req.source_text, req.translated_text, req.target_language, subject=req.subject,
                             literal=req.literal)


@router.post("/detect-language")
async def detect(req: DetectRequest):
    return await detect_language(req.text, req.use_ai)


@router.post("/feedback")
def add_feedback(req: FeedbackRequest):
    feedback.add(req.model_dump())
    return {"ok": True, "stored": "on this translation server, without any user name or address"}


@router.get("/feedback/summary")
def feedback_summary():
    return feedback.summary()


@router.get("/glossary")
def get_glossary(language: str | None = None, subject: str | None = None):
    items = glossary.entries()
    if language:
        items = [e for e in items if language in e.get("targets", {})]
    if subject:
        items = [e for e in items if e["subject"].lower() == subject.lower()]
    return {"entries": items, "note": "Only entries marked 'reviewed' are used as translation hints."}
