"""Science Around My Village simulations (/api/simulations). Fixed formulas, no AI: they work without any key.

Only the learner-facing text can be translated (through Phase 1, cached per language). Numbers, formulas and the
answer key never pass through translation, and an observation whose {placeholders} were lost in translation falls
back to English rather than showing a wrong number.
"""
from __future__ import annotations

import asyncio
import re
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.review.checks import check, register_check
from app.simulations import village_sims as vs
from app.services import translation_client
from bhasha_shared.errors import AppError
from bhasha_shared.language_registry import registry

router = APIRouter(prefix="/api/simulations", tags=["village simulations"])

NOTE = ("Simplified school models with stated assumptions: good for seeing how things change, not for engineering "
        "or safety decisions.")


@router.get("")
def list_sims():
    return {"note": NOTE, "simulations": [
        {"id": sid, "icon": s["icon"], "title": vs.TEXT[sid]["title"], "intro": vs.TEXT[sid]["intro"],
         "subject": s["subject"], "classes": s["classes"], "concepts": vs.TEXT[sid]["concepts"]}
        for sid, s in vs.SIMS.items()]}


@router.get("/{sim_id}")
def get_sim(sim_id: str):
    d = vs.definition(sim_id)
    d["note"] = NOTE
    d["initial"] = vs.run(sim_id, {})
    return d


class RunRequest(BaseModel):
    params: dict = Field(default_factory=dict)


@router.post("/{sim_id}/run")
def run_sim(sim_id: str, req: RunRequest):
    if len(req.params) > 20:
        raise AppError("invalid_input", "Too many parameters.", 422)
    return vs.run(sim_id, req.params)


class CheckRequest(BaseModel):
    answers: list[int] = Field(max_length=20)


@router.post("/{sim_id}/check")
def check_sim(sim_id: str, req: CheckRequest):
    return vs.check_answers(sim_id, req.answers)


# ------------------------------------------------------------------ translation of the learner-facing text
class QText(BaseModel):
    q: str
    options: list[str]


class SimText(BaseModel):
    title: str
    intro: str
    concepts: list[str]
    controls: dict[str, str]
    options: dict[str, str]
    results: dict[str, str]
    formulas: dict[str, str]
    observations: dict[str, str]
    assumptions: list[str]
    questions: list[QText]


class TranslateRequest(BaseModel):
    language: str
    grade: int = Field(default=8, ge=1, le=16)
    allow_untested: bool = False


_CACHE: dict[tuple[str, str, int], dict] = {}
_LOCK = asyncio.Lock()
_PLACEHOLDER = re.compile(r"\{[a-z_0-9]+\}")


def source_text(sim_id: str) -> dict:
    t = vs.definition(sim_id)["text"]
    return SimText(**t).model_dump()


def keep_placeholders(src: dict, out: dict) -> tuple[dict, list[str]]:
    """Observation templates must keep every {placeholder}; any that lost one fall back to English."""
    fallen = []
    for k, en in src["observations"].items():
        if sorted(_PLACEHOLDER.findall(en)) != sorted(_PLACEHOLDER.findall(out["observations"].get(k, ""))):
            out["observations"][k] = en
            fallen.append(k)
    return out, fallen


@router.post("/{sim_id}/translate")
async def translate_sim(sim_id: str, req: TranslateRequest):
    src = source_text(sim_id)
    if req.language == "en":
        raise AppError("same_language", "The simulation text is already in English.", 422)
    status = registry.require(req.language, "text_translation", req.allow_untested)
    key = (sim_id, req.language, req.grade)
    if key not in _CACHE:
        async with _LOCK:
            if key not in _CACHE:
                out, meta = await translation_client.translate_structured(src, req.language, req.grade, SimText,
                                                                          req.allow_untested)
                text, fallen = keep_placeholders(src, out.model_dump())
                _CACHE[key] = {"text": text, "fallen": fallen, "provider": meta.get("provider"),
                               "model": meta.get("model")}
    hit = _CACHE[key]
    warnings = ["Translated by AI and not yet reviewed by a fluent speaker. Numbers and formulas are not translated."]
    if hit["fallen"]:
        warnings.append(f"{len(hit['fallen'])} observation(s) shown in English because the translation lost a number.")
    if status == "not_tested":
        warnings.append("This language has not been tested.")
    return {"language": req.language, "text": hit["text"],
            "meta": {"provider": hit["provider"], "model": hit["model"], "language_status": {req.language: status},
                     "warnings": warnings}}


def reset_cache_for_tests() -> None:
    _CACHE.clear()


# ------------------------------------------------------------------ review checks for a submitted simulation activity
def simulation_checks(body) -> list[dict]:
    """A teacher may submit a simulation set-up (sim id + control values) as class material: check it runs."""
    if not isinstance(body, dict) or body.get("sim") not in vs.SIMS:
        return [check("sim_known", "Simulation exists", "fail", "The body must name one of: " + ", ".join(vs.SIMS))]
    try:
        out = vs.run(body["sim"], body.get("params") or {})
    except AppError as e:
        return [check("sim_known", "Simulation exists", "pass"), check("sim_params", "Control values in range", "fail", e.message)]
    bad = [r["id"] for r in out["results"] if isinstance(r["value"], float) and r["value"] != r["value"]]
    return [check("sim_known", "Simulation exists", "pass"), check("sim_params", "Control values in range", "pass"),
            check("sim_formulas", "Formulas give finite results", "fail" if bad else "pass", ", ".join(bad))]


register_check("simulation", simulation_checks)
