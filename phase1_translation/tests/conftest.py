"""Test fixtures. FakeProvider is a TEST DOUBLE ONLY: it lets us test request validation, registry gating,
JSON validation/retry and response shapes without an API key. It is never used by the running app."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app  # noqa: E402,F401  (puts backend/shared on the path and loads this phase's settings)
for k in ("ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "LLM_PROVIDER"):
    os.environ.pop(k, None)
os.environ["RATE_LIMIT_PER_MINUTE"] = "10000"
os.environ.setdefault("TRANSLATION_FEEDBACK_FILE", str(Path(__file__).resolve().parent / ".feedback_test.jsonl"))

from fastapi.testclient import TestClient  # noqa: E402

from bhasha_shared.settings import reset_settings  # noqa: E402
from bhasha_shared.llm import set_provider_override  # noqa: E402
from bhasha_shared.llm.base import LLMResult  # noqa: E402


class FakeProvider:
    name = "fake-test-double"
    model = "fake-model"

    def __init__(self):
        self.calls: list[dict] = []
        self.queue: list[str] = []
        self.responder = None

    async def complete(self, system, messages, max_tokens=None, temperature=0.4, json_output=False):
        self.calls.append({"system": system, "messages": messages, "json": json_output})
        if self.queue:
            text = self.queue.pop(0)
        elif self.responder:
            text = self.responder(system, messages)
        else:
            text = "{}"
        if not isinstance(text, str):
            text = json.dumps(text, ensure_ascii=False)
        return LLMResult(text=text, provider=self.name, model=self.model)


@pytest.fixture
def fake():
    reset_settings()
    f = FakeProvider()
    set_provider_override(f)
    yield f
    set_provider_override(None)


@pytest.fixture
def client():
    from app.main import app

    return TestClient(app)
