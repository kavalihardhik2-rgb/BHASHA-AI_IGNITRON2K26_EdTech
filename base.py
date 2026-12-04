"""Provider-independent LLM interface. Adapters live in sibling modules."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, Protocol

Role = Literal["user", "assistant"]


@dataclass
class ChatMessage:
    role: Role
    content: str


@dataclass
class LLMResult:
    text: str
    provider: str
    model: str
    truncated: bool = False  # True when the provider stopped because of the output-token limit


class LLMProvider(Protocol):
    name: str
    model: str

    async def complete(
        self,
        system: str,
        messages: list[ChatMessage],
        max_tokens: int | None = None,
        temperature: float = 0.4,
        json_output: bool = False,
    ) -> LLMResult: ...
