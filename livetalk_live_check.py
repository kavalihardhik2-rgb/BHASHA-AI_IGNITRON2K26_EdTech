"""LiveTalk live check against the REAL speech-translation provider (uses quota; needs a key in backend/.env).

Spoken test sentences are made with Gemini text-to-speech, then streamed in real time (100 ms frames), so this
checks real speech in and real translated speech out. It does not replace testing with people, real microphones
and two devices: synthetic voices are clearer than a classroom.

  python tools/livetalk_live_check.py languages [codes...]   each language both ways (to and from English)
  python tools/livetalk_live_check.py room [http://127.0.0.1:8000] [speakerA] [speakerB]
      a full two-person conversation through the running server, both people talking at the same time

Run from backend/phase2_education. Prints results only: no audio or captions are saved.
"""
from __future__ import annotations

import asyncio
import base64
import json
import os
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ.setdefault("BHASHA_UNIFIED_SERVER", "1")
from dotenv import load_dotenv  # noqa: E402

load_dotenv(ROOT.parent / ".env", override=True)

import httpx  # noqa: E402
import numpy as np  # noqa: E402
import websockets  # noqa: E402

import app  # noqa: E402,F401  (puts backend/shared on the path)
from app.livetalk.config import get_livetalk_settings  # noqa: E402
from app.livetalk.languages import offered_languages, provider_code  # noqa: E402
from app.livetalk.provider import GeminiTranslationStream  # noqa: E402

SENTENCES = {
    "en": "Good morning everyone. Today we will learn how plants make food from sunlight.",
    "hi": "सुप्रभात सभी को। आज हम सीखेंगे कि पौधे सूरज की रोशनी से भोजन कैसे बनाते हैं।",
    "kn": "ಎಲ್ಲರಿಗೂ ಶುಭೋದಯ. ಇಂದು ನಾವು ಸಸ್ಯಗಳು ಸೂರ್ಯನ ಬೆಳಕಿನಿಂದ ಆಹಾರವನ್ನು ಹೇಗೆ ತಯಾರಿಸುತ್ತವೆ ಎಂದು ಕಲಿಯುತ್ತೇವೆ.",
    "te": "అందరికీ శుభోదయం. ఈ రోజు మొక్కలు సూర్యకాంతి నుండి ఆహారాన్ని ఎలా తయారు చేస్తాయో నేర్చుకుందాం.",
    "ta": "அனைவருக்கும் காலை வணக்கம். இன்று தாவரங்கள் சூரிய ஒளியிலிருந்து உணவை எப்படி தயாரிக்கின்றன என்று கற்றுக்கொள்வோம்.",
    "ml": "എല്ലാവർക്കും സുപ്രഭാതം. സസ്യങ്ങൾ സൂര്യപ്രകാശത്തിൽ നിന്ന് ആഹാരം എങ്ങനെ ഉണ്ടാക്കുന്നു എന്ന് ഇന്ന് നമ്മൾ പഠിക്കും.",
    "bn": "সবাইকে সুপ্রভাত। আজ আমরা শিখব গাছ কীভাবে সূর্যের আলো থেকে খাবার তৈরি করে।",
    "mr": "सर्वांना सुप्रभात. आज आपण शिकणार आहोत की वनस्पती सूर्यप्रकाशापासून अन्न कसे तयार करतात.",
    "gu": "સૌને સુપ્રભાત. આજે આપણે શીખીશું કે છોડ સૂર્યપ્રકાશમાંથી ખોરાક કેવી રીતે બનાવે છે.",
    "pa": "ਸਾਰਿਆਂ ਨੂੰ ਸ਼ੁਭ ਸਵੇਰ। ਅੱਜ ਅਸੀਂ ਸਿੱਖਾਂਗੇ ਕਿ ਪੌਦੇ ਸੂਰਜ ਦੀ ਰੋਸ਼ਨੀ ਤੋਂ ਭੋਜਨ ਕਿਵੇਂ ਬਣਾਉਂਦੇ ਹਨ।",
    "ur": "سب کو صبح بخیر۔ آج ہم سیکھیں گے کہ پودے سورج کی روشنی سے خوراک کیسے بناتے ہیں۔",
    "ne": "सबैलाई शुभ प्रभात। आज हामी बिरुवाले सूर्यको प्रकाशबाट कसरी खाना बनाउँछन् भनेर सिक्नेछौं।",
    "fr": "Bonjour à tous. Aujourd'hui, nous allons apprendre comment les plantes fabriquent leur nourriture grâce au soleil.",
    "es": "Buenos días a todos. Hoy aprenderemos cómo las plantas fabrican su alimento con la luz del sol.",
    "de": "Guten Morgen zusammen. Heute lernen wir, wie Pflanzen mit Sonnenlicht ihre Nahrung herstellen.",
    "ja": "皆さん、おはようございます。今日は植物が太陽の光から養分を作る仕組みを学びます。",
    "zh": "大家早上好。今天我们来学习植物如何利用阳光制造食物。",
    "ar": "صباح الخير للجميع. اليوم سنتعلم كيف تصنع النباتات غذاءها من ضوء الشمس.",
}
TTS_MODEL = os.getenv("LIVETALK_CHECK_TTS_MODEL", "gemini-3.8-flash-tts")
CACHE = Path(tempfile.gettempdir()) / "bhasha_livetalk_check"
FRAME = 1600  # 100 ms at 16 kHz


def speech(code: str) -> np.ndarray:
    """16 kHz PCM16 of the test sentence, spoken by Gemini TTS (cached between runs)."""
    CACHE.mkdir(exist_ok=True)
    path = CACHE / f"{code}.pcm"
    if path.exists():
        return np.fromfile(path, dtype="<i2")
    key = get_livetalk_settings().api_key
    for attempt in range(5):
        r = httpx.post(f"https://generativelanguage.googleapis.com/v1beta/models/{TTS_MODEL}:generateContent",
                       headers={"x-goog-api-key": key}, timeout=120,
                       json={"contents": [{"parts": [{"text": SENTENCES[code]}]}],
                             "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {
                                 "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "Kore"}}}}})
        if r.status_code == 200:
            break
        time.sleep(5 * (attempt + 1))  # rate limited: wait and try again
    r.raise_for_status()
    pcm24 = np.frombuffer(base64.b64decode(r.json()["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]),
                          dtype="<i2").astype(np.float32)
    n = int(len(pcm24) * 16000 / 24000)
    pcm16 = np.interp(np.linspace(0, len(pcm24) - 1, n), np.arange(len(pcm24)), pcm24).astype("<i2")
    pcm16.tofile(path)
    return pcm16


async def stream_pcm(send, pcm: np.ndarray, tail_seconds: float = 2.0) -> None:
    """Send audio at real-time pace, then some silence, like a microphone would."""
    for i in range(0, len(pcm), FRAME):
        await send(pcm[i:i + FRAME].tobytes())
        await asyncio.sleep(0.1)
    silence = np.zeros(FRAME, dtype="<i2").tobytes()
    for _ in range(int(tail_seconds * 10)):
        await send(silence)
        await asyncio.sleep(0.1)


# ------------------------------------------------------------------------------------------------ languages
async def one_direction(src: str, dst: str) -> dict:
    pcm = speech(src)
    s = get_livetalk_settings()
    res = {"heard": "", "said": "", "heard_lang": None, "said_lang": None, "audio_s": 0.0, "first_audio": None}
    t0 = 0.0

    async def sink(ev):
        if ev.kind == "audio":
            if res["first_audio"] is None:
                res["first_audio"] = time.monotonic() - t0
            res["audio_s"] += len(ev.data) / 48000
        elif ev.kind == "heard":
            res["heard"] += ev.data
            res["heard_lang"] = res["heard_lang"] or ev.language
        elif ev.kind == "said":
            res["said"] += ev.data
            res["said_lang"] = res["said_lang"] or ev.language
        elif ev.kind == "error":
            res["error"] = ev.code

    stream = GeminiTranslationStream(s.api_key, s.model, provider_code(dst), sink, s.max_provider_reconnects)
    await stream.start()
    t0 = time.monotonic()
    await stream_pcm(stream.send_audio, pcm, tail_seconds=4)
    await stream.close()
    primary = provider_code(dst).split("-")[0]
    res["ok"] = bool(res["said"].strip()) and res["audio_s"] > 1.0 and (res["said_lang"] or "").split("-")[0] == primary
    res["speech_s"] = len(pcm) / 16000
    return res


async def check_languages(codes: list[str]) -> None:
    # Make every test recording first: generating speech while streams run would stall them and skew timings.
    for code in {"en", *codes}:
        speech(code)
    sem = asyncio.Semaphore(2)
    results = {}

    async def run(src, dst):
        async with sem:
            try:
                results[(src, dst)] = await one_direction(src, dst)
            except Exception as exc:  # report and continue with other languages
                results[(src, dst)] = {"ok": False, "error": f"{type(exc).__name__}: {exc}"[:120]}

    pairs = [p for c in codes if c != "en" for p in (("en", c), (c, "en"))]
    await asyncio.gather(*(run(a, b) for a, b in pairs))
    passed = []
    for c in codes:
        if c == "en":
            continue
        row = []
        for pair in (("en", c), (c, "en")):
            r = results[pair]
            fa = f"{r['first_audio']:.1f}s" if r.get("first_audio") else "-"
            row.append(r["ok"])
            print(f"{pair[0]}->{pair[1]}: {'PASS' if r['ok'] else 'FAIL'}  first audio {fa}  "
                  f"audio {r.get('audio_s', 0):.1f}s  heard[{r.get('heard_lang')}]: {r.get('heard', '')[:70]!r}  "
                  f"said[{r.get('said_lang')}]: {r.get('said', '')[:90]!r}  {r.get('error', '')}")
        if all(row):
            passed.append(c)
    print("\nPassed both directions:", ", ".join(["en", *passed]))


# ------------------------------------------------------------------------------------------------ room
async def check_room(base: str, a: str, b: str) -> None:
    h = {"X-Requested-With": "bhasha"}
    async with httpx.AsyncClient(base_url=base, timeout=30) as http:
        host = (await http.post("/api/livetalk/rooms", json={"name": "Check A", "speak": a, "listen": a}, headers=h))
        host.raise_for_status()
        host = host.json()
        guest = await http.post(f"/api/livetalk/rooms/{host['room_id']}/join",
                                json={"name": "Check B", "speak": b, "listen": b}, headers=h)
        guest.raise_for_status()
        guest = guest.json()
    ws_base = base.replace("http", "ws", 1) + f"/api/livetalk/ws/{host['room_id']}"
    stats = {}
    finished = {"A": asyncio.Event(), "B": asyncio.Event()}
    starts = {}  # when each person started speaking; first-audio times are measured from the partner's start

    async def person(label, seat, pcm, delay):
        st = stats[label] = {"audio_s": 0.0, "first_audio": None, "said": "", "heard_peer": "", "errors": []}
        async with websockets.connect(ws_base, max_size=4 * 1024 * 1024) as ws:
            await ws.send(json.dumps({"type": "hello", "token": seat["token"]}))
            welcome = json.loads(await ws.recv())
            assert welcome["type"] == "welcome", welcome
            await asyncio.sleep(1.0)  # both connected
            await ws.send(json.dumps({"type": "mic", "on": True}))

            async def talk():
                await asyncio.sleep(delay)
                starts[label] = time.monotonic()
                await stream_pcm(ws.send, pcm, tail_seconds=2)
                finished[label].set()
                # Keep the microphone open (silence) until both have finished, so neither hangs up early.
                silence = np.zeros(FRAME, dtype="<i2").tobytes()
                while not all(e.is_set() for e in finished.values()):
                    await ws.send(silence)
                    await asyncio.sleep(0.1)
                for _ in range(40):
                    await ws.send(silence)
                    await asyncio.sleep(0.1)
                await ws.send(json.dumps({"type": "end"}))

            talker = asyncio.create_task(talk())
            try:
                while True:
                    msg = await asyncio.wait_for(ws.recv(), 30)
                    if isinstance(msg, bytes):
                        st["first_audio"] = st["first_audio"] or time.monotonic()
                        st["audio_s"] += len(msg) / 48000
                        continue
                    m = json.loads(msg)
                    if m["type"] == "caption" and m["who"] == "peer" and m["kind"] == "said":
                        st["said"] += m["text"]
                    elif m["type"] == "caption" and m["who"] == "peer" and m["kind"] == "heard":
                        st["heard_peer"] += m["text"]
                    elif m["type"] == "error":
                        st["errors"].append(m["code"])
                    elif m["type"] == "peer" and m["event"] == "left":
                        break
            except (asyncio.TimeoutError, websockets.ConnectionClosed):
                pass
            talker.cancel()

    speech(a), speech(b)  # prepare the recordings before connecting
    # Both people speak at nearly the same time (B starts 0.5 s after A).
    await asyncio.gather(person("A", host, speech(a), 0.0), person("B", guest, speech(b), 0.5))
    for label, other, lang in (("A", "B", a), ("B", "A", b)):
        st = stats[label]
        fa = f"{st['first_audio'] - starts[other]:.1f}s" if st["first_audio"] else "none"
        print(f"{label} (listens in {lang}) received {st['audio_s']:.1f}s of translated speech, first {fa} after {other} began")
        print(f"   {other} said      : {st['heard_peer'][:120]!r}")
        print(f"   translated for {label}: {st['said'][:120]!r}")
        if st["errors"]:
            print("   errors:", st["errors"])


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if not get_livetalk_settings().configured:
        sys.exit("No GEMINI_API_KEY or LIVETALK_API_KEY in backend/.env")
    mode = sys.argv[1] if len(sys.argv) > 1 else "room"
    if mode == "languages":
        asyncio.run(check_languages(sys.argv[2:] or [lang["code"] for lang in offered_languages()]))
    else:
        args = sys.argv[2:]
        asyncio.run(check_room(args[0] if args else "http://127.0.0.1:8000",
                               args[1] if len(args) > 1 else "en", args[2] if len(args) > 2 else "kn"))
