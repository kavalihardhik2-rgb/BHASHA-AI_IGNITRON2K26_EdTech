"""BHASHA AI Phase 1: Translation backend.

Run from backend/phase1_translation:   uvicorn app.main:app --reload --port 8001
It does not import or need the Educational AI backend (Phase 2). OpenAPI docs: http://localhost:8001/docs
"""
from __future__ import annotations

from .routes import VERSION, router
from bhasha_shared.http_app import create_app

app = create_app(
    title="BHASHA AI Translation API (Phase 1)",
    description="Context-aware educational translation, language detection, the Accuracy Guardian and feedback.",
    version=VERSION,
    logger="bhasha.translation",
    limited_prefixes=("/translate", "/detect-language", "/feedback"),
)
app.include_router(router)
