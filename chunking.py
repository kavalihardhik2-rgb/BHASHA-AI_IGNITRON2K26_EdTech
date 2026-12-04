"""Split long text into chunks on paragraph boundaries, carrying the latest heading into each chunk."""
from __future__ import annotations

import re

_HEADING = re.compile(r"^(#{1,6}\s+.+|\[Page \d+\])$")


def chunk_text(text: str, max_chars: int) -> list[str]:
    text = text.strip()
    if len(text) <= max_chars:
        return [text] if text else []
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks: list[str] = []
    current: list[str] = []
    size = 0
    last_heading = ""
    for para in paragraphs:
        # Very long paragraphs are split on sentence boundaries.
        pieces = [para] if len(para) <= max_chars else _split_long(para, max_chars)
        for piece in pieces:
            if size + len(piece) + 2 > max_chars and current:
                chunks.append("\n\n".join(current))
                current, size = ([f"(continuing) {last_heading}"] if last_heading else []), len(last_heading)
            current.append(piece)
            size += len(piece) + 2
            first_line = piece.split("\n", 1)[0].strip()
            if first_line.startswith("#") and _HEADING.match(first_line):
                last_heading = first_line
    if current:
        chunks.append("\n\n".join(current))
    return chunks


def _split_long(para: str, max_chars: int) -> list[str]:
    sentences = re.split(r"(?<=[.!?।॥])\s+", para)
    out, buf = [], ""
    for s in sentences:
        while len(s) > max_chars:  # no sentence boundary at all: hard split
            out.append(s[:max_chars])
            s = s[max_chars:]
        if len(buf) + len(s) + 1 > max_chars and buf:
            out.append(buf)
            buf = s
        else:
            buf = f"{buf} {s}".strip()
    if buf:
        out.append(buf)
    return out
