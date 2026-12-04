"""Request and response models for the Translation API (Phase 1)."""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

Mode = Literal["literal", "simple", "classroom", "advanced"]


class TranslateRequest(BaseModel):
    # Hard upper bound against huge bodies; the service applies the real, configurable limit (MAX_TEXT_CHARS).
    text: str = Field(min_length=1, max_length=200_000)
    source_language: str = Field(description="Language code, or 'auto' to detect")
    target_language: str
    include_pronunciation: bool = False
    allow_untested: bool = False
    # Educational context (optional): helps choose the right meaning of subject terms.
    subject: Optional[str] = Field(default=None, max_length=60)
    grade: Optional[int] = Field(default=None, ge=1, le=12)
    topic: Optional[str] = Field(default=None, max_length=120)
    mode: Mode = Field(default="literal", description="literal translation, or a simple/classroom/advanced explanation")


class TranslationOut(BaseModel):
    translated_text: str = Field(min_length=1)
    detected_language: Optional[str] = Field(default=None, description="ISO code of the source text's language")
    pronunciation: Optional[str] = Field(default=None, description="Romanised reading of the translation, if requested")
    notes: Optional[str] = Field(default=None, description="Brief note on ambiguous terms, if any; otherwise null")


class StructuredTranslateRequest(BaseModel):
    data: dict
    target_language: str = Field(min_length=2, max_length=8)
    grade: int = Field(default=8, ge=1, le=16)
    allow_untested: bool = False


class DetectRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    use_ai: bool = Field(default=True, description="Ask the AI when the script is shared by several languages")


class ValidateRequest(BaseModel):
    source_text: str = Field(min_length=1, max_length=200_000)
    translated_text: str = Field(min_length=1, max_length=200_000)
    target_language: str
    subject: Optional[str] = Field(default=None, max_length=60)
    literal: bool = True


class FeedbackRequest(BaseModel):
    source_language: str = Field(max_length=8)
    target_language: str = Field(max_length=8)
    source_text: str = Field(min_length=1, max_length=5000)
    ai_text: str = Field(min_length=1, max_length=10000)
    corrected_text: Optional[str] = Field(default=None, max_length=10000)
    rating: Optional[int] = Field(default=None, ge=1, le=5)
    reason: Optional[str] = Field(default=None, max_length=500)
