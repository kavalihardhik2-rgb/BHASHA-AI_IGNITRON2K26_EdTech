"""The translation live-evaluation script's own logic, exercised with the test double (its output is NOT a live result)."""
import asyncio
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import live_eval  # noqa: E402


def test_refuses_without_real_provider(fake):
    with pytest.raises(SystemExit) as e:
        asyncio.run(live_eval.main(["--only", "translation", "--limit", "1"]))
    assert "not a real model" in str(e.value)


def test_script_share():
    assert live_eval.script_share("ನೀರು 100 °C ನಲ್ಲಿ ಕುದಿಯುತ್ತದೆ", "kn") > 0.6   # the C in °C is Latin
    assert live_eval.script_share("Water boils", "kn") == 0.0
    assert live_eval.script_share("Water", "en") == 1.0


def test_datasets_are_well_formed():
    tr = json.loads((live_eval.EVAL_DIR / "translation_eval.json").read_text(encoding="utf-8"))["items"]
    pairs = {(i["source_language"], t) for i in tr for t in i["targets"]}
    assert {("en", "hi"), ("en", "kn"), ("en", "te"), ("hi", "en"), ("kn", "en"), ("te", "en")} <= pairs
    for i in tr:
        assert all(k in i["text"] for k in i["keep"]), i["id"]


def test_pipeline_runs_and_flags_lost_numbers(fake, tmp_path):
    fake.responder = lambda system, messages: {"translated_text": "पानी उबलता है", "detected_language": "en"}
    path = asyncio.run(live_eval.main(["--only", "translation", "--limit", "1"], out_dir=tmp_path, allow_stub=True))
    rows = json.loads(Path(str(path) + ".json").read_text(encoding="utf-8"))["translation"]
    hi = next(r for r in rows if r["pair"] == "en→hi")
    assert hi["numbers_missing"] == ["100"] and hi["auto_pass"] is False
    kn = next(r for r in rows if r["pair"] == "en→kn")
    assert kn["script_share"] == 0.0  # Devanagari output for a Kannada target is caught
