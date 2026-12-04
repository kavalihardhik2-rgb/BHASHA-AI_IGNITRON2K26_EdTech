"""Provider selection plus helpers for getting validated JSON out of an LLM."""
from __future__ import annotations

import json
import re
import time
from typing import Any, TypeVar

from pydantic import BaseModel, ValidationError

from bhasha_shared.settings import get_settings
from bhasha_shared.errors import AppError, ProviderError, ProviderNotConfigured

from .base import ChatMessage, LLMProvider, LLMResult
from .providers import AnthropicProvider, GeminiProvider, OpenAICompatibleProvider

__all__ = ["ChatMessage", "LLMResult", "get_provider", "provider_status", "generate_json", "generate_text",
           "set_provider_override", "probe_provider", "usage_stats"]

T = TypeVar("T", bound=BaseModel)
_override: LLMProvider | None = None  # tests inject a provider double here; never set in the running app


def set_provider_override(provider: LLMProvider | None) -> None:
    global _override
    _override = provider


def _build_provider() -> LLMProvider | None:
    s = get_settings()
    choice = s.llm_provider
    if not choice:
        if s.anthropic_api_key:
            choice = "anthropic"
        elif s.gemini_api_key:
            choice = "gemini"
        elif s.openai_api_key:
            choice = "openai_compatible"
        else:
            return None
    if choice == "anthropic" and s.anthropic_api_key:
        return AnthropicProvider(s.anthropic_api_key, s.anthropic_model, s.anthropic_api_url,
                                 s.llm_timeout_seconds, s.llm_max_output_tokens)
    if choice == "gemini" and s.gemini_api_key:
        return GeminiProvider(s.gemini_api_key, s.gemini_model, s.llm_timeout_seconds, s.llm_max_output_tokens)
    if choice == "openai_compatible":
        # A key is optional so that local servers such as Ollama can be used.
        return OpenAICompatibleProvider(s.openai_api_key, s.openai_base_url, s.openai_model,
                                        s.llm_timeout_seconds, s.llm_max_output_tokens)
    return None


def get_provider() -> LLMProvider:
    if _override is not None:
        return _override
    provider = _build_provider()
    if provider is None:
        raise ProviderNotConfigured()
    return provider


def provider_status() -> dict[str, Any]:
    if _override is not None:
        return {"configured": True, "provider": _override.name, "model": _override.model}
    p = _build_provider()
    if p is None:
        return {"configured": False, "provider": None, "model": None}
    return {"configured": True, "provider": p.name, "model": p.model}


_FENCE = re.compile(r"^```(?:json)?\s*|\s*```$", re.IGNORECASE)


def extract_json(text: str) -> Any:
    """Parse JSON from a model reply, tolerating code fences or a sentence before/after the object."""
    cleaned = _FENCE.sub("", text.strip()).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass
    for open_c, close_c in (("{", "}"), ("[", "]")):
        start, end = cleaned.find(open_c), cleaned.rfind(close_c)
        if start != -1 and end > start:
            try:
                return json.loads(cleaned[start : end + 1])
            except json.JSONDecodeError:
                continue
    raise ValueError("Reply did not contain valid JSON")


# ---------- outcome tracking for the health pages (no prompt or answer text is stored) ----------
_stats: dict[str, Any] = {"last_success": None, "last_error": None, "calls": 0, "errors": 0, "latency_ms": []}


def _record(ok: bool, started: float, err: Exception | None = None) -> None:
    now = time.time()
    _stats["calls"] += 1
    _stats["latency_ms"] = (_stats["latency_ms"] + [round((time.perf_counter() - started) * 1000)])[-50:]
    if ok:
        _stats["last_success"] = now
    else:
        _stats["errors"] += 1
        _stats["last_error"] = {"at": now, "code": getattr(err, "code", type(err).__name__),
                                "message": getattr(err, "message", "error")}


def usage_stats() -> dict[str, Any]:
    lat = sorted(_stats["latency_ms"])
    return {"calls": _stats["calls"], "errors": _stats["errors"], "last_success": _stats["last_success"],
            "last_error": _stats["last_error"], "median_latency_ms": lat[len(lat) // 2] if lat else None}


_probe_cache: dict[str, Any] = {}
PROBE_TTL = 300


async def probe_provider(force: bool = False) -> dict[str, Any]:
    """Make one tiny real request to the provider, so 'configured' is not mistaken for 'working'.
    Cached for five minutes to avoid spending quota on health checks."""
    status = provider_status()
    if not status["configured"]:
        return {**status, "reachable": False, "checked_at": None, "error": {"code": "ai_not_configured"}}
    cached = _probe_cache.get("result")
    if cached and not force and time.time() - cached["checked_at"] < PROBE_TTL:
        return cached
    started = time.perf_counter()
    try:
        await generate_text("Reply with the single word OK.", "Health check. Reply OK.", max_tokens=8, temperature=0)
        result = {**status, "reachable": True, "error": None}
    except AppError as e:
        result = {**status, "reachable": False, "error": {"code": e.code, "message": e.message}}
    result.update(checked_at=time.time(), latency_ms=round((time.perf_counter() - started) * 1000))
    _probe_cache["result"] = result
    return result


async def generate_text(system: str, prompt: str | list[ChatMessage], *, max_tokens: int | None = None,
                        temperature: float = 0.4, json_output: bool = False) -> LLMResult:
    messages = [ChatMessage("user", prompt)] if isinstance(prompt, str) else prompt
    started = time.perf_counter()
    try:
        result = await get_provider().complete(system, messages, max_tokens=max_tokens, temperature=temperature,
                                               json_output=json_output)
        if not result.text.strip():
            raise ProviderError("The AI returned an empty response. Please try again.", code="ai_empty_response")
    except AppError as e:
        _record(False, started, e)
        raise
    _record(True, started)
    return result


async def generate_json(system: str, prompt: str, model_cls: type[T], *, max_tokens: int | None = None,
                        temperature: float = 0.4) -> tuple[T, LLMResult]:
    """Ask for JSON matching `model_cls`; validate it; retry once with the validation error if needed."""
    provider = get_provider()
    schema_hint = json.dumps(model_cls.model_json_schema(), ensure_ascii=False)
    sys_prompt = (
        f"{system}\n\nReturn ONLY one JSON object, with no markdown fences and no commentary. "
        f"It must validate against this JSON Schema:\n{schema_hint}"
    )
    messages = [ChatMessage("user", prompt)]
    last_error = ""
    for attempt in range(2):
        started = time.perf_counter()
        try:
            result = await provider.complete(sys_prompt, messages, max_tokens=max_tokens, temperature=temperature,
                                             json_output=True)
        except AppError as e:
            _record(False, started, e)
            raise
        _record(True, started)
        try:
            data = extract_json(result.text)
            return model_cls.model_validate(data), result
        except (ValueError, ValidationError) as exc:
            last_error = str(exc)[:800]
            if result.truncated:
                last_error = "The output was cut off because it was too long. Produce a shorter answer. " + last_error
            messages = messages + [
                ChatMessage("assistant", result.text[:6000] or "(empty)"),
                ChatMessage("user", f"That reply was not valid. Problem: {last_error}\nReturn the corrected JSON object only."),
            ]
    raise ProviderError("The AI returned content in an unexpected format twice. Please try again.", 502, last_error)
