// Browser speech services (Web Speech API).
// Speech-to-text: SpeechRecognition. In Chrome/Edge, audio is processed by the browser vendor's speech service,
// not by BHASHA AI's server; BHASHA AI never records or stores audio.
// Text-to-speech: speechSynthesis, which only works when a voice for the language is installed on the device.

const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

export const speechSupport = {
  recognition: !!Recognition,
  synthesis: typeof window !== 'undefined' && 'speechSynthesis' in window,
}

let voicesCache = []
export function loadVoices() {
  if (!speechSupport.synthesis) return Promise.resolve([])
  const v = window.speechSynthesis.getVoices()
  if (v.length) {
    voicesCache = v
    return Promise.resolve(v)
  }
  return new Promise((resolve) => {
    const done = () => {
      voicesCache = window.speechSynthesis.getVoices()
      resolve(voicesCache)
    }
    window.speechSynthesis.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1500) // some browsers never fire the event
  })
}

export function findVoice(bcp47) {
  if (!bcp47) return null
  const lang = bcp47.toLowerCase()
  const base = lang.split('-')[0]
  return (
    voicesCache.find((v) => v.lang.toLowerCase().replace('_', '-') === lang) ||
    voicesCache.find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === base) ||
    null
  )
}

export function speak(text, bcp47, { onEnd, onError } = {}) {
  if (!speechSupport.synthesis) {
    onError?.('Text-to-speech is not supported in this browser.')
    return false
  }
  const voice = findVoice(bcp47)
  if (!voice) {
    onError?.('No voice for this language is installed on this device.')
    return false
  }
  window.speechSynthesis.cancel()
  // Long text is spoken in sentence-sized pieces; some engines stop after ~15 seconds otherwise.
  const parts = text.match(/[^.!?।\n]+[.!?।]?/g)?.map((s) => s.trim()).filter(Boolean) || [text]
  parts.forEach((part, i) => {
    const u = new SpeechSynthesisUtterance(part)
    u.voice = voice
    u.lang = voice.lang
    u.rate = 0.95
    if (i === parts.length - 1) u.onend = () => onEnd?.()
    u.onerror = (e) => {
      if (e.error !== 'interrupted' && e.error !== 'canceled') onError?.(`Speech playback failed (${e.error}).`)
    }
    window.speechSynthesis.speak(u)
  })
  return true
}

export function stopSpeaking() {
  if (speechSupport.synthesis) window.speechSynthesis.cancel()
}

const RECOGNITION_ERRORS = {
  'not-allowed': 'Microphone permission was denied. Allow microphone access in your browser settings, or type instead.',
  'service-not-allowed': 'Speech recognition is blocked in this browser. You can type the text instead.',
  'no-speech': 'No speech was heard. Check your microphone and try again.',
  'audio-capture': 'No microphone was found.',
  network: 'Speech recognition needs an internet connection.',
  'language-not-supported': 'Speech recognition is unavailable for this language in this browser.',
  aborted: null,
}

// Starts recognition; returns a stop() function. Microphone permission is requested only here, on user action.
export function startRecognition(bcp47, { onInterim, onFinal, onError, onEnd }) {
  if (!Recognition) {
    onError?.('Speech recognition is not supported in this browser. Try Chrome or Edge, or type the text instead.')
    return () => {}
  }
  const rec = new Recognition()
  rec.lang = bcp47
  rec.interimResults = true
  rec.continuous = true
  rec.maxAlternatives = 1
  let finalText = ''
  rec.onresult = (event) => {
    let interim = ''
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const r = event.results[i]
      if (r.isFinal) finalText += (finalText ? ' ' : '') + r[0].transcript.trim()
      else interim += r[0].transcript
    }
    onInterim?.(finalText, interim)
  }
  rec.onerror = (e) => {
    const msg = RECOGNITION_ERRORS[e.error]
    if (msg !== null) onError?.(msg || `Speech recognition error: ${e.error}`)
  }
  rec.onend = () => {
    onFinal?.(finalText)
    onEnd?.()
  }
  try {
    rec.start()
  } catch (e) {
    onError?.('Could not start speech recognition. Try again.')
  }
  return () => rec.stop()
}
