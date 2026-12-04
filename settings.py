"""Settings shared by both backends, read from environment variables.

Each phase loads its own .env file (backend/phase1_translation/.env or backend/phase2_education/.env) at start-up
through bhasha_shared.env, so the two services can use different keys, providers and limits.

API keys are only ever read here, on the server. They are never sent to the frontend.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path



def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, default))
    except (TypeError, ValueError):
        return default


def _float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, default))
    except (TypeError, ValueError):
        return default


@dataclass(frozen=True)
class Settings:
    # Which LLM provider adapter to use: "anthropic", "gemini" or "openai_compatible".
    # If unset, the first provider with a configured key is chosen.
    llm_provider: str = field(default_factory=lambda: os.getenv("LLM_PROVIDER", "").strip().lower())

    anthropic_api_key: str = field(default_factory=lambda: os.getenv("ANTHROPIC_API_KEY", "").strip())
    anthropic_model: str = field(default_factory=lambda: os.getenv("ANTHROPIC_MODEL", "claude-sonnet-5-5"))
    anthropic_api_url: str = field(
        default_factory=lambda: os.getenv("BHASHA_ANTHROPIC_API_URL", "https://api.anthropic.com/v1/messages")
    )

    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", "").strip())
    gemini_model: str = field(default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-2.5-flash"))

    # Any OpenAI-compatible chat-completions endpoint (OpenAI, Groq, OpenRouter, a local Ollama server ...)
    openai_api_key: str = field(default_factory=lambda: os.getenv("OPENAI_API_KEY", "").strip())
    openai_base_url: str = field(default_factory=lambda: os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1"))
    openai_model: str = field(default_factory=lambda: os.getenv("OPENAI_MODEL", "gpt-4o-mini"))

    llm_timeout_seconds: float = field(default_factory=lambda: _float("LLM_TIMEOUT_SECONDS", 90.0))
    llm_max_output_tokens: int = field(default_factory=lambda: _int("LLM_MAX_OUTPUT_TOKENS", 4096))

    # Input limits
    max_text_chars: int = field(default_factory=lambda: _int("MAX_TEXT_CHARS", 20000))
    max_upload_mb: int = field(default_factory=lambda: _int("MAX_UPLOAD_MB", 15))
    max_document_pages: int = field(default_factory=lambda: _int("MAX_DOCUMENT_PAGES", 120))
    max_document_chars: int = field(default_factory=lambda: _int("MAX_DOCUMENT_CHARS", 150000))
    summary_chunk_chars: int = field(default_factory=lambda: _int("SUMMARY_CHUNK_CHARS", 12000))
    ocr_enabled: bool = field(default_factory=lambda: os.getenv("OCR_ENABLED", "true").lower() == "true")
    max_ocr_pages: int = field(default_factory=lambda: _int("MAX_OCR_PAGES", 20))

    # Address of the Translation backend (Phase 1), used only by the Education backend (Phase 2) for optional
    # translated output. If it is not running, education features still work in the source language.
    translation_api_base_url: str = field(default_factory=lambda: os.getenv("TRANSLATION_API_BASE_URL", "http://127.0.0.1:8001").rstrip("/"))
    translation_api_timeout_seconds: float = field(default_factory=lambda: _float("TRANSLATION_API_TIMEOUT_SECONDS", 120.0))

    # Simple per-client rate limit for AI endpoints
    rate_limit_per_minute: int = field(default_factory=lambda: _int("RATE_LIMIT_PER_MINUTE", 30))

    cors_origins: tuple[str, ...] = field(
        default_factory=lambda: tuple(
            o.strip()
            for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,"
                                    "http://localhost:8002,http://127.0.0.1:8002").split(",")
            if o.strip()
        )
    )


_settings: Settings | None = None


def get_settings() -> Settings:
    global _settings
    if _settings is None:
        _settings = Settings()
    return _settings


def reset_settings() -> None:
    """Used by tests after changing environment variables."""
    global _settings
    _settings = None
