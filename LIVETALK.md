# LiveTalk: real-time two-way speech translation

LiveTalk lets two people who speak different languages hold a spoken conversation. Each person talks in their own
language and hears the other person translated into theirs, a second or two behind, with live captions of both the
original speech and the translation. It is at `/livetalk` (sidebar: Tools → LiveTalk).

It is an additive module: no existing route, API contract, page or setting was changed in behaviour.

## How it works

```
 Person A's browser                      BHASHA AI server (unified, port 8000)                 Gemini Live Translate
 mic ─► AudioWorklet ─► 16 kHz PCM ──WS──► room A/B ─► stream A (target = B's language) ──WSS──► translates A's speech
                                                  ▲                                                      │
 speaker ◄─ player ◄─ 24 kHz PCM ◄──WS── relay ◄──┼──────── stream B (target = A's language) ◄──────────┘ (and B's)
                                                  │
 Person B's browser: the same, mirrored. Captions of both streams go to both people.
```

- **Two independent streams per conversation.** A's microphone is translated into B's listening language and played
  only to B; B's microphone into A's language and played only to A. The streams never mix, so both people can talk at
  the same time.
- **Provider:** Google's dedicated speech-translation model `gemini-4-live-translate` over the Live API WebSocket. It
  hears raw speech, detects the spoken language itself, and streams back translated speech plus captions of what it
  heard and what it said. It translates continuously while the person is talking; it does not wait for the end of a
  sentence.
- **The API key stays on the server.** The browser talks only to the BHASHA AI backend; the backend opens the
  provider connection with the key in a request header (never in a URL, never logged).
- **Provider adapter.** `app/livetalk/provider.py` defines `SpeechTranslationProvider.open_stream()` and
  `TranslationStream` (`send_audio`, `end_audio`, `close`). Another real-time speech-translation service can be added
  there without changing the rooms, the WebSocket protocol or the frontend.
- **Reliability.** If the provider connection drops or asks the server to move (`goAway`), the stream reconnects with
  the session-resumption handle the provider sends, buffering up to 3 s of microphone audio meanwhile
  (`LIVETALK_MAX_PROVIDER_RECONNECTS`, default 3).
- **Retries and model fallback.** Only temporary failures are retried: network errors, timeouts, overload (5xx) and
  rate limits (429). The wait doubles from 0.5 s up to 4 s, with random jitter, and a `Retry-After` from the provider
  is honoured. When opening a stream: two tries on the main model, then the fallback model. After a drop: up to
  `LIVETALK_MAX_PROVIDER_RECONNECTS` tries on the model in use, then the others. An unknown model skips straight to
  the next one. A rejected key stops at once, since every model would refuse it. The fallback
  (`LIVETALK_FALLBACK_MODELS`, default `gemini-3.5-live-translate-preview`) starts a fresh session, because a
  resumption handle belongs to one model. The server log names the model that answered and why it fell back. Keys and
  audio are never logged. Checked live: with the main model set to one that does not exist, en↔kn and hi↔en
  conversations still worked through the fallback. Its first translated speech comes about 1 s later than on
  `gemini-4-live-translate`.
  If a browser's connection drops, it reconnects automatically (1, 2, 4, 8 s … up to 6 tries, and immediately when the
  device comes back online); the seat is kept for `LIVETALK_RECONNECT_GRACE_SECONDS` (60 s) and the other person sees
  "lost their connection". A page reload rejoins the same conversation.
- **Latency.** The provider streams translated audio at real-time pace and fills pauses with silence; the server drops
  silent chunks, and the browser plays speech chunks back to back on a 120 ms lead. The provider connection is opened
  as soon as the microphone is switched on, so the first words are not delayed by connecting.
- **Feedback loops.** The streams are set to not repeat speech already in the target language
  (`echoTargetLanguage: false`). With each person hearing their own language, that suppresses the other person's
  voice and their translated audio if a microphone picks them up. A device hearing its *own* speaker is handled by
  browser echo cancellation plus the default "Pause my microphone while a translation is playing" option (turn it off
  with headphones to talk over each other).

## Languages

A language is offered only if it is in the project's language registry **and** the provider supports it. The server
enforces this list (the provider silently accepts unknown language codes, so the browser list alone is not enough).
Any offered language can be paired with any other, in both directions.

| Offered (18) | English, Hindi, Kannada, Telugu, Tamil, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Urdu, Nepali, French, Spanish, German, Japanese, Chinese (Simplified), Arabic |
|---|---|
| Not offered (provider does not support them) | Odia, Assamese, Sanskrit, Kashmiri, Konkani, Manipuri (Meitei) |

`LIVETALK_LANGUAGES=en,kn` (for example) narrows the list. Languages not yet checked end to end are labelled "not yet
checked" in the picker (currently none: all 18 passed the live check). See [Test results](#test-results).

## API

All endpoints are under the unified server. Error responses use the app's usual
`{"error": {"code", "message", "details"}}` shape. POST requests need the app's `X-Requested-With: bhasha` header.

### `GET /api/livetalk/config`
Languages offered, languages not offered, limits, audio formats, whether speech translation is configured, and the
provider model. Never includes keys.

### `POST /api/livetalk/rooms`
Body: `{"name": "Asha", "speak": "en", "listen": "en"}` (`name` optional, up to 40 characters).
Returns the room code and the creator's seat:
`{"room_id": "K7M2QX", "participant_id": "…", "token": "…", "role": "host", "expires_in_seconds": 300, "max_session_minutes": 30}`.
Errors: `unsupported_language` 422, `livetalk_not_configured` 503, `rate_limited` / `too_many_rooms` 429,
`server_busy` 503, `not_logged_in` 401 (only with `LIVETALK_REQUIRE_LOGIN=1`).

### `POST /api/livetalk/rooms/{room_id}/join`
Same body and response (`role: "guest"`). Codes are case-insensitive. Errors: `room_not_found` 404, `room_full` 409
(two people per room), plus the ones above.

### `WS /api/livetalk/ws/{room_id}`
1. Browser sends, within 10 s: `{"type": "hello", "token": "<seat token>"}`. The token is never put in a URL.
2. Server replies `{"type": "welcome", "room_id", "you", "peer", "limits", "provider"}`.

Browser → server

| Message | Meaning |
|---|---|
| binary frame | microphone audio: PCM 16-bit little-endian, mono, 16 kHz, about 100 ms per frame |
| `{"type":"mic","on":true\|false}` | microphone started or paused (audio is ignored while off) |
| `{"type":"speaking","on":…}` | local voice activity, shown to the other person |
| `{"type":"languages","speak":"kn","listen":"kn"}` | change languages mid-conversation |
| `{"type":"ping"}` / `{"type":"end"}` | keep-alive / leave the conversation |

Server → browser

| Message | Meaning |
|---|---|
| binary frame | translated speech for this person: PCM 16-bit little-endian, mono, 24 kHz |
| `caption` `{who: me\|peer, kind: heard\|said, text, lang, segment}` | live captions; `heard` = original, `said` = translation; text arrives in pieces, grouped by `who` + `segment` |
| `peer` `{event: connected\|disconnected\|left\|updated, peer}` | the other person's status |
| `peer_speaking` `{on}` | the other person is talking |
| `translation` `{direction: mine\|theirs, state: connecting\|translating\|reconnecting\|idle\|failed}` | state of each stream |
| `notice` `{code, message}` | e.g. `waiting_for_peer`, `audio_limit`, `bad_audio` (rate-limited) |
| `error` `{code, message, scope}` | e.g. `livetalk_quota`, `livetalk_invalid_key`, `unsupported_language` |
| `ended` `{reason, message}` | `time_limit` or `replaced` (opened in another window) |

Close codes: 4401 not in room, 4404 room not found, 4409 replaced by a newer window, 4000 ended.

## Setup

LiveTalk uses the Gemini key already in `backend/.env` (`GEMINI_API_KEY`). Nothing else is required. Optional settings
(all in `backend/.env.example`):

| Variable | Default | Meaning |
|---|---|---|
| `LIVETALK_API_KEY` | (uses `GEMINI_API_KEY`) | a separate key for LiveTalk |
| `LIVETALK_PROVIDER` | `gemini` | provider adapter |
| `LIVETALK_MODEL` | `gemini-4-live-translate` | speech-translation model |
| `LIVETALK_FALLBACK_MODELS` | `gemini-3.5-live-translate-preview` | comma-separated models tried in order when the main one is unavailable; empty for none |
| `LIVETALK_LANGUAGES` | (all supported) | comma-separated codes to offer |
| `LIVETALK_REQUIRE_LOGIN` | `0` | `1` = only logged-in users can create or join |
| `LIVETALK_MAX_ACTIVE_ROOMS` | 10 | conversations at once on this server |
| `LIVETALK_MAX_ROOMS_PER_CLIENT` | 5 | open rooms per client address |
| `LIVETALK_ROOM_REQUESTS_PER_MINUTE` | 10 | create/join requests per client per minute |
| `LIVETALK_MAX_SESSION_MINUTES` | 30 | a conversation ends after this long |
| `LIVETALK_MAX_AUDIO_MINUTES` | 30 | speaking time per person per conversation |
| `LIVETALK_IDLE_ROOM_MINUTES` | 5 | rooms nobody is connected to are closed after this |
| `LIVETALK_RECONNECT_GRACE_SECONDS` | 60 | how long a dropped person keeps their seat |
| `LIVETALK_MAX_PROVIDER_RECONNECTS` | 3 | provider reconnection attempts per stream |
| `LIVETALK_STREAM_IDLE_SECONDS` | 20 | a stream with no microphone audio is closed (reopens on the next audio) |

The key that was shared in chat must be treated as compromised: create a new key in Google AI Studio, put it in
`backend/.env`, and delete the old one before using LiveTalk with real users.

### Install and run

```bash
# backend (from backend/phase2_education); websockets is already installed with uvicorn[standard]
pip install -r requirements.txt
uvicorn app.unified_main:app --host 127.0.0.1 --port 8000

# frontend (from frontend/)
npm install
npm run dev            # this computer only: http://localhost:5173/livetalk
npm run dev:lan        # other devices on the same Wi-Fi: https://<this-computer's-IP>:5173/livetalk
```

### Testing on two devices

Browsers only allow the microphone on `https://` pages or on `localhost`.

1. Start the backend, then the frontend with `npm run dev:lan`. Vite prints a `Network:` address such as
   `https://192.168.1.20:5173`.
2. Device 1 (this computer): open `http://localhost:5173/livetalk` (or the https address), choose "I speak
   English", press **Start a new conversation**, and note the 6-character code.
3. Device 2 (phone or another laptop on the same Wi-Fi): open `https://192.168.1.20:5173/livetalk`. The certificate is
   self-signed for development, so the browser warns once: choose "Advanced → Proceed". Choose "I speak Kannada", enter
   the code, press **Join** (or open the copied invite link).
4. On both, press **Start talking** and allow the microphone. Speak in turns, then try talking at the same time (with
   headphones, and "Pause my microphone while a translation is playing" switched off).
5. Check: each person hears the other in their own language; captions show the original and the translation; **End
   conversation** on one device tells the other.

If Windows Firewall asks about Node.js, allow it on private networks, or device 2 cannot reach the computer.

## Privacy and safety

- Audio is streamed for translation and never written to disk or logged. Captions are relayed in memory only. Logs
  contain error codes and model names, never audio, captions, names or tokens.
- A caption copy is made only in the browser, only when the person ticks "The other person has agreed that I may keep
  a copy" and presses Download.
- Two people per room; seat tokens are 256-bit random values, stored on the server only as SHA-256 hashes and compared
  in constant time; room codes avoid look-alike characters. Rooms expire when idle, conversations end at the time
  limit, and every limit above is configurable.
- Only a first name is shared with the other person, and it is optional. For classes with minors, a teacher can set
  `LIVETALK_REQUIRE_LOGIN=1` so that only accounts created by the school can use LiveTalk.
- Rooms live in the server process's memory, like the app's rate limiter. That suits one server process; running
  several processes behind a load balancer would need a shared store and sticky WebSocket routing.

## Test results

Run on 4 December 2026 against the live model, on this machine, without a microphone (see limitations).

**Automated tests**
- Backend: `pytest tests/test_livetalk.py` (38 tests, with a test-double provider): room codes, capacity, invalid
  codes, rate limits, login option, language validation, wrong seat token, two-way relay to the *other* person,
  concurrent streams, muted microphone, bad audio, provider failure at start and mid-call, listener language change,
  disconnect, replaced window, audio limit, caption pairing, and the Gemini adapter against a fake socket (setup
  message, key only in a header, silence filtering, resumption after a drop, no retry on a rejected key). Simulated
  429, 5xx, 404 and timeouts also check retries, back-off with jitter, `Retry-After`, the order of fallback (at start
  and after a drop), a fresh session on the fallback, the final error when no model answers, and close-reason mapping.
- Frontend: `npm test` (12 tests): the real capture worklet at 48, 44.1, 16 and 8 kHz (frame size, level, clipping),
  PCM decoding, playback scheduling, speaking hysteresis, caption grouping, code normalising, reconnection back-off.
- Existing suites after the change: Education 359 passed (LiveTalk included), 2 failed (the same two that failed before LiveTalk: a timing
  test on this machine and the magnet simulation, which needs `matplotlib`); Translation 35 passed; `npm run build` OK.

**Live checks with real speech** (`python tools/livetalk_live_check.py …`; test sentences spoken by Gemini
text-to-speech and streamed in real time)
- Two-person conversation through the server, both talking at once, English ↔ Kannada and Hindi ↔ English, also
  through the Vite proxy: both sides received correct translated speech and captions; first translated audio
  **1.9 to 2.5 s** after the other person began speaking.
- Two real Chrome browsers (headless, each with a fake microphone playing a spoken WAV) on `/livetalk`: create, join,
  start talking, translated audio in both directions (first after 2.2 to 2.5 s), captions on both screens, speaking
  indicators, mute, replay, end (the other side is told). No errors in the browser console.
- Each language to and from English: see the table below.

All 18 offered languages passed in both directions: translated speech came back, and the translation caption was in
the requested language. Test sentence: "Good morning everyone. Today we will learn how plants make food from
sunlight." Times are from the start of speech to the first translated audio. The meaning notes are a non-native
first read, not a fluent speaker's review.

| Language | From English | To English | Meaning notes (to English) |
|---|---|---|---|
| Hindi | 1.9 s | 2.0 s | correct |
| Kannada | 2.0 s | 2.0 s | one run lost a verb ("we are going to how plants prepare food"); correct in the conversation checks |
| Telugu | 1.9 s | 2.0 s | subject slip: "Today, plants will learn how they make food" |
| Tamil | 2.5 s | 2.2 s | shortened: "Today, plants prepare food from sunlight" |
| Malayalam | 2.5 s | n/a* | word order slip: "Plants Today we will learn…" |
| Bengali | 2.0 s | 1.9 s | correct |
| Marathi | 1.9 s | n/a* | correct (detected as Hindi, still translated correctly) |
| Gujarati | 2.4 s | 2.0 s | first words misheard as Italian ("They are Suprat"), rest correct |
| Punjabi | 2.0 s | n/a* | correct |
| Urdu | 2.1 s | 2.0 s | correct |
| Nepali | 2.0 s | n/a* | correct (detected as Hindi, still translated correctly) |
| French | 2.0 s | 2.0 s | correct |
| Spanish | 2.0 s | 2.1 s | correct |
| German | 1.9 s | 1.9 s | correct |
| Japanese | 1.9 s | 1.9 s | reordered but correct in meaning |
| Chinese (Simplified) | 1.8 s | 1.9 s | correct |
| Arabic | 1.9 s | 1.9 s | correct |

\* These timings were distorted in the first run by the check script itself (it generated test voices while other
streams were running); the translations were complete and are noted. They have not been re-timed.

## Known limitations

- **Not yet tested with people.** No real microphone, real voices, classroom noise or two physical devices have been
  tested yet; synthetic voices are much clearer than real speech. Before relying on it, test on two devices with
  fluent speakers of each language and have them judge meaning and naturalness (PRD section 11).
- **Latency** of about 2 s from the start of speech to the first translated audio was measured on one network with
  clear speech; real networks, accents and noise will vary. No fixed latency is promised.
- **Accuracy.** In one browser run the model misheard a Kannada word in the first sentence (it then translated the
  rest correctly); Gujarati and Marathi speech was sometimes detected as another language for the first words. Mixed
  Kannada-English speech, long speeches and background noise are untested.
- **Captions** are grouped into phrases by pauses; when a translation pauses in a different place from the original,
  a phrase's translation can appear in the neighbouring row.
- **Cost.** The provider bills streamed audio. While a microphone is on, audio is streamed continuously (including
  silence), so pause the microphone when not talking; streams close after 20 s without audio.
- **Single server process** (see Privacy and safety). The provider's own limits (concurrent sessions, quota) apply;
  when they are reached, people see "The speech translation quota is used up".
- **Browsers:** needs a recent Chrome, Edge, Firefox or Safari with AudioWorklet support; microphones only on https or
  localhost. Mobile Safari and Firefox were not tested.
