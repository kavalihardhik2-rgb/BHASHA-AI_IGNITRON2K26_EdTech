"""Structure check for translated JSON content (lessons, worksheets, quizzes, flashcards, 3D labels).
Used by the Translation service when it returns structured content and by the Education service when it receives it."""
from __future__ import annotations

FIXED_KEYS = {"id", "type", "correct_index", "position", "normal"}


def same_shape(a, b, path="") -> str | None:
    """Return a description of the first structural difference, or None if a and b have the same shape.
    Keys, list lengths and non-text fields (ids, question types, answer indexes) must be identical."""
    if isinstance(a, dict) and isinstance(b, dict):
        if set(a) != set(b):
            return f"{path or 'object'}: different fields"
        for k in a:
            if k in FIXED_KEYS and a[k] != b[k]:
                return f"{path}.{k}: changed"
            d = same_shape(a[k], b[k], f"{path}.{k}")
            if d:
                return d
        return None
    if isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            return f"{path}: {len(a)} items became {len(b)}"
        for i, (x, y) in enumerate(zip(a, b)):
            d = same_shape(x, y, f"{path}[{i}]")
            if d:
                return d
        return None
    if isinstance(a, (dict, list)) != isinstance(b, (dict, list)):
        return f"{path}: changed type"
    return None
