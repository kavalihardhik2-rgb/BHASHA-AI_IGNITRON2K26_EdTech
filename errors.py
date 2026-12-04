"""Consistent error type for the API. Every error response has the shape
{"error": {"code": str, "message": str, "details": any}}.
"""
from __future__ import annotations

from typing import Any


class AppError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 400, details: Any = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details


class ProviderNotConfigured(AppError):
    def __init__(self) -> None:
        super().__init__(
            "ai_not_configured",
            "No AI provider is configured on this service. Add ANTHROPIC_API_KEY, GEMINI_API_KEY or "
            "OPENAI_API_KEY to this backend's .env file and restart it.",
            503,
        )


class ProviderError(AppError):
    """An AI provider call failed. The code says why, so the app and the health page can tell apart a missing key
    (ai_not_configured), a rejected key (ai_invalid_key), an exhausted quota (ai_quota), a timeout (ai_timeout),
    an unreachable provider (ai_unreachable), an unknown model (ai_model_not_found) and a provider outage."""

    def __init__(self, message: str, status_code: int = 502, details: Any = None, code: str = "ai_provider_error"):
        super().__init__(code, message, status_code, details)


class UnsupportedLanguage(AppError):
    def __init__(self, message: str, details: Any = None):
        super().__init__("unsupported_language", message, 422, details)
