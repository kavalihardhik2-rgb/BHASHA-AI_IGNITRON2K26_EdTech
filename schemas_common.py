"""Response pieces used by both backends."""
from __future__ import annotations

from pydantic import BaseModel


class AIMeta(BaseModel):
    provider: str
    model: str
    language_status: dict[str, str] = {}
    warnings: list[str] = []
