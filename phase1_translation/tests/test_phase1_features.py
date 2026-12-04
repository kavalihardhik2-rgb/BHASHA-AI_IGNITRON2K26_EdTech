"""PRD Phase 1 features: health with a real probe, capability matrix, context-aware translation, explanation modes,
glossary hints, the Accuracy Guardian, language detection, structured translation and feedback.
All AI replies here come from the FakeProvider test double; they say nothing about real translation quality."""
import pytest
import json
import subprocess
import sys
from pathlib import Path

PHASE_DIR = Path(__file__).resolve().parents[1]


def test_health_without_provider_is_degraded(client):
    r = client.get("/health").json()
    assert r["service"] == "translation" and r["status"] == "degraded" and r["ai"]["configured"] is False


def test_health_probe_makes_a_real_request(client, fake):
    from bhasha_shared.llm import _probe_cache
    _probe_cache.clear()
    fake.queue.append("OK")
    r = client.get("/health?probe=true").json()
    assert r["ai_check"]["reachable"] is True and r["status"] == "ok"
    assert len(fake.calls) == 1  # configured is not enough: one real call was made


def test_health_probe_reports_a_rejected_key(client, fake):
    from bhasha_shared.errors import ProviderError
    from bhasha_shared.llm import _probe_cache
    _probe_cache.clear()

    async def boom(*a, **k):
        raise ProviderError("rejected", code="ai_invalid_key")
    fake.complete = boom
    r = client.get("/health?probe=true").json()
    assert r["status"] == "degraded" and r["ai_check"]["error"]["code"] == "ai_invalid_key"
    _probe_cache.clear()


def test_capabilities_matrix(client):
    c = client.get("/capabilities").json()
    assert c["target_languages"] == ["en", "hi", "kn", "te", "ta", "ml", "bn", "mr", "gu", "pa"]
    langs = {l["code"]: l for l in c["languages"]}
    for code in c["target_languages"]:
        caps = langs[code]["capabilities"]
        assert {"text_translation", "speech_to_text", "text_to_speech", "language_detection", "glossary"} <= set(caps)
        assert "verified" not in caps.values(), "nothing is verified before live and human review"
    assert langs["ta"]["capabilities"]["text_translation"] == "not_tested"
    assert {"source": "en", "target": "kn", "text_translation": "tested"} in c["pairs"]
    assert "browser" in c["speech"]


def test_translate_with_context_and_mode(client, fake):
    fake.queue.append({"translated_text": "ಸರಳ ವಿವರಣೆ 5", "detected_language": "en"})
    r = client.post("/translate", json={"text": "A force of 5 N moves the cart.", "source_language": "en",
                                        "target_language": "kn", "subject": "physics", "grade": 7, "mode": "simple"})
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["mode"] == "simple" and b["is_literal"] is False
    assert any("not a word-for-word translation" in w for w in b["meta"]["warnings"])
    prompt = fake.calls[0]["messages"][0].content
    assert "subject: physics" in prompt and "Class 7" in prompt and "SIMPLE explanation" in prompt
    assert b["guardian"]["issues"][0]["check"] == "units"  # "N" did not survive


def test_unreviewed_glossary_terms_are_not_forced(client, fake):
    fake.queue.append({"translated_text": "पौधे भोजन बनाते हैं।", "detected_language": "en"})
    r = client.post("/translate", json={"text": "Photosynthesis makes food.", "source_language": "en",
                                        "target_language": "hi", "subject": "biology"})
    assert "teacher-approved terms" not in fake.calls[0]["messages"][0].content
    term = [i for i in r.json()["guardian"]["issues"] if i["check"] == "terminology"]
    assert term and term[0]["severity"] == "info" and "not yet reviewed" in term[0]["message"]


def test_reviewed_terms_are_hinted_and_ambiguous_terms_need_a_subject(client, fake, monkeypatch):
    from app import glossary
    entries = [dict(e) for e in glossary.entries()]
    for e in entries:
        e["review_status"] = "reviewed"
    monkeypatch.setattr(glossary, "entries", lambda: entries)
    fake.responder = lambda s, m: {"translated_text": "x", "detected_language": "en"}
    client.post("/translate", json={"text": "The cell divides.", "source_language": "en", "target_language": "hi"})
    assert "कोशिका" not in fake.calls[-1]["messages"][0].content  # "cell" is ambiguous without a subject
    client.post("/translate", json={"text": "The cell divides.", "source_language": "en", "target_language": "hi",
                                    "subject": "biology"})
    assert "cell = कोशिका" in fake.calls[-1]["messages"][0].content
    client.post("/translate", json={"text": "The cell gives 1.5 V.", "source_language": "en", "target_language": "hi",
                                    "subject": "physics"})
    assert "cell = सेल" in fake.calls[-1]["messages"][0].content


def test_guardian_endpoint(client):
    r = client.post("/translate/validate", json={"source_text": "Speed is 20 m/s.\n\nH2O boils at 100 °C.",
                                                 "translated_text": "गति 20 m/s है।", "target_language": "hi"}).json()
    checks = {i["check"] for i in r["issues"]}
    assert {"numbers", "units", "formulas", "paragraphs"} <= checks and r["passed"] is False
    ok = client.post("/translate/validate", json={"source_text": "Speed is 20 m/s.", "translated_text": "गति 20 m/s है।",
                                                  "target_language": "hi"}).json()
    assert ok["passed"] is True and "do not prove" in ok["note"]


def test_guardian_catches_wrong_script(client):
    r = client.post("/translate/validate", json={"source_text": "Water", "translated_text": "पानी",
                                                 "target_language": "kn"}).json()
    assert any(i["check"] == "script" for i in r["issues"])


def test_detect_language_by_script(client, fake):
    assert client.post("/detect-language", json={"text": "ನಮಸ್ಕಾರ"}).json()["language"] == "kn"
    assert client.post("/detect-language", json={"text": "నమస్కారం"}).json()["language"] == "te"
    r = client.post("/detect-language", json={"text": "नमस्कार", "use_ai": False}).json()
    assert r["language"] == "hi" and r["confidence"] == "low" and "mr" in r["candidates"]
    fake.queue.append("mr")
    r = client.post("/detect-language", json={"text": "तुम्ही कसे आहात"}).json()
    assert r["language"] == "mr" and r["method"] == "script+ai"
    assert client.post("/detect-language", json={"text": "12345"}).status_code == 422


def test_structured_translation_keeps_shape(client, fake):
    data = {"title": "Cells", "questions": [{"id": "q1", "type": "mcq", "options": ["a", "b"], "correct_index": 1}]}
    good = json.loads(json.dumps(data))
    good["title"] = "ಕೋಶಗಳು"
    fake.queue.append(good)
    r = client.post("/translate/structured", json={"data": data, "target_language": "kn"})
    assert r.status_code == 200 and r.json()["content"]["title"] == "ಕೋಶಗಳು"
    bad = json.loads(json.dumps(data))
    bad["questions"][0]["correct_index"] = 0
    fake.queue += [bad, bad]
    r = client.post("/translate/structured", json={"data": data, "target_language": "kn"})
    assert r.status_code == 502 and r.json()["error"]["code"] == "translation_mismatch"


def test_feedback_is_stored_without_user_details(client, tmp_path, monkeypatch):
    f = tmp_path / "fb.jsonl"
    monkeypatch.setenv("TRANSLATION_FEEDBACK_FILE", str(f))
    r = client.post("/feedback", json={"source_language": "en", "target_language": "hi", "source_text": "Hello",
                                       "ai_text": "नमस्ते", "corrected_text": "नमस्कार", "rating": 3})
    assert r.status_code == 200
    rec = json.loads(f.read_text(encoding="utf-8"))
    assert rec["corrected_text"] == "नमस्कार" and not {"ip", "user", "username"} & set(rec)
    assert client.get("/feedback/summary").json() == {"count": 1, "by_pair": {"en-hi": 1}}


def test_errors_carry_a_request_id(client):
    r = client.post("/translate", json={"text": "", "source_language": "en", "target_language": "hi"})
    assert r.json()["error"]["request_id"] and r.headers["x-request-id"] == r.json()["error"]["request_id"]


BLOCK_EDUCATION_DEPS = """
import sys, importlib.abc
BLOCKED = {"pypdfium2", "docx", "pytesseract", "trimesh", "numpy", "sympy", "PIL", "multipart"}
class Block(importlib.abc.MetaPathFinder):
    def find_spec(self, name, path, target=None):
        if name.split(".")[0] in BLOCKED:
            raise ImportError(f"blocked for the independence test: {name}")
sys.meta_path.insert(0, Block())
"""


def test_phase1_starts_without_any_education_code_or_libraries():
    code = BLOCK_EDUCATION_DEPS + """
from fastapi.testclient import TestClient
from app.main import app
r = TestClient(app).get("/health")
assert r.status_code == 200, r.text
loaded = [m for m in sys.modules if m.startswith(("app.services.learning", "app.stem", "app.models3d", "app.accounts"))]
assert not loaded, loaded
assert not any("phase2_education" in p for p in sys.path)
print("independent")
"""
    out = subprocess.run([sys.executable, "-c", code], cwd=PHASE_DIR, capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and "independent" in out.stdout, out.stderr[-2000:]


# ------------------------------------------------------------------ BHASHA AI 3.0: teacher-edited glossary
@pytest.fixture
def overrides(tmp_path, monkeypatch):
    from app import glossary
    monkeypatch.setenv("GLOSSARY_OVERRIDES_FILE", str(tmp_path / "overrides.json"))
    glossary.entries.cache_clear()
    yield glossary
    glossary.entries.cache_clear()


def test_teacher_terms_are_per_language_and_used_once_reviewed(client, fake, overrides):
    g = overrides
    e = g.save_term(term="friction", subject="physics", language="kn", text="ಘರ್ಷಣೆ", status="reviewed", reviewer="Mrs Rao")
    assert e["targets"]["kn"] == "ಘರ್ಷಣೆ" and g.is_reviewed(e, "kn") and e["reviewed_by"]["kn"] == "Mrs Rao"
    # The shipped Hindi term for friction stays unreviewed.
    assert e["targets"].get("hi") and not g.is_reviewed(e, "hi")
    fake.responder = lambda s, m: {"translated_text": "x", "detected_language": "en"}
    client.post("/translate", json={"text": "Friction slows the cart.", "source_language": "en", "target_language": "kn",
                                    "subject": "physics"})
    assert "friction = ಘರ್ಷಣೆ" in fake.calls[-1]["messages"][0].content
    client.post("/translate", json={"text": "Friction slows the cart.", "source_language": "en", "target_language": "hi",
                                    "subject": "physics"})
    assert "teacher-approved terms" not in fake.calls[-1]["messages"][0].content
    assert g.summary()["by_language"]["kn"]["reviewed"] == 1


def test_new_terms_start_unreviewed_and_a_damaged_file_is_ignored(overrides, tmp_path):
    g = overrides
    e = g.save_term(term="lever", subject="physics", language="te", text="మీట", status="unreviewed", reviewer="x")
    assert not g.is_reviewed(e, "te") and e["reviewed_by"]["te"] is None
    assert any(x["term"] == "lever" for x in g.entries())
    (tmp_path / "overrides.json").write_text("{not json", encoding="utf-8")
    g.entries.cache_clear()
    assert len(g.entries()) == 27 and not any(x["term"] == "lever" for x in g.entries())


def test_reply_in_the_wrong_script_is_retried_once(client, fake):
    # Seen live: a Kannada translation came back partly in Sinhala. The service asks once more, naming the mistake.
    fake.queue.append({"translated_text": "2.5 kg ಅನ್ನು ග්‍රෑම් වලට පරිවර්තනය කරන්න", "detected_language": "en"})
    fake.queue.append({"translated_text": "2.5 kg ಅನ್ನು ಗ್ರಾಂಗಳಿಗೆ ಪರಿವರ್ತಿಸಿ", "detected_language": "en"})
    r = client.post("/translate", json={"text": "Convert 2.5 kg into grams.", "source_language": "en",
                                        "target_language": "kn"}).json()
    assert r["translated_text"] == "2.5 kg ಅನ್ನು ಗ್ರಾಂಗಳಿಗೆ ಪರಿವರ್ತಿಸಿ"
    assert len(fake.calls) == 2 and "Sinhala" in fake.calls[1]["messages"][-1].content
    assert not any("Sinhala" in w for w in r["meta"]["warnings"])


def test_wrong_script_that_persists_is_reported_not_hidden(client, fake):
    bad = {"translated_text": "ಗ್ರಾಂ ග්‍රෑම් වලට", "detected_language": "en"}
    fake.queue.extend([bad, bad])
    r = client.post("/translate", json={"text": "grams", "source_language": "en", "target_language": "kn"}).json()
    assert len(fake.calls) == 2  # one retry only, no loop
    assert any("Sinhala" in w for w in r["meta"]["warnings"])


def test_code_and_units_in_latin_letters_are_not_a_wrong_script():
    from app.validation import foreign_scripts
    assert foreign_scripts("Python ನಲ್ಲಿ, print('Hello') 2500 g", "kn") == []
    assert foreign_scripts("ಗ್ರಾಂ ග්‍රෑම්", "kn") == ["Sinhala"]
    assert foreign_scripts("Hello", "en") == []
