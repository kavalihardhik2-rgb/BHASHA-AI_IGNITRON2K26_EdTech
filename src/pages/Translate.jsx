import { useEffect, useId, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { AIMeta, AIRequired, SaveButton, SpeakButton } from '../components/common'
import { LanguageSelect, StatusBadge } from '../components/language'
import { Button, Card, CopyButton, ErrorNotice, Field, Notice, PageHeader, Tabs, inputClass } from '../components/ui'
import { api } from '../services/api'
import { db } from '../services/db'
import { speak, speechSupport, startRecognition, stopSpeaking } from '../services/speech'

export default function Translate() {
  const [tab, setTab] = useState('text')
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Translate" title="Multilingual translator">
        Translate classroom text or speech. Always review the result — you can edit it and flag mistakes.
      </PageHeader>
      <AIRequired service="translation" />
      <Tabs label="Translation mode" value={tab} onChange={setTab}
        tabs={[{ value: 'text', label: 'Text translation' }, { value: 'voice', label: 'Voice translation' }]} />
      {tab === 'text' ? <TextTranslator /> : <VoiceTranslator />}
    </div>
  )
}

function usePair() {
  const { settings, canUse } = useApp()
  const [source, setSource] = useState('en')
  const [target, setTarget] = useState(settings.secondLanguage && settings.secondLanguage !== 'en' ? settings.secondLanguage : 'hi')
  const canSwap = source !== 'auto' && canUse(source, 'text_translation') && canUse(target, 'text_translation')
  const swap = () => {
    if (!canSwap) return
    setSource(target)
    setTarget(source)
  }
  return { source, setSource, target, setTarget, canSwap, swap }
}

function TextTranslator() {
  const { settings, translationReady, canUse, getLang } = useApp()
  const pair = usePair()
  const [text, setText] = useState('')
  const [result, setResult] = useState(null)
  const [edited, setEdited] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [pron, setPron] = useState(false)
  const [flagged, setFlagged] = useState(false)
  const [ctx, setCtx] = useState({ subject: '', grade: '', mode: 'literal' })
  const ids = { src: useId(), tgt: useId(), text: useId(), out: useId(), subj: useId(), grade: useId(), mode: useId() }
  const limit = 20000
  const tgtLang = getLang(pair.target)

  const run = async () => {
    setLoading(true)
    setError(null)
    setFlagged(false)
    try {
      const r = await api.translate({ text, source_language: pair.source, target_language: pair.target,
        include_pronunciation: pron, allow_untested: settings.allowUntested, mode: ctx.mode,
        subject: ctx.subject.trim() || null, grade: ctx.grade ? Number(ctx.grade) : null })
      setResult(r)
      setEdited(r.translated_text)
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }
  const sameLang = pair.source === pair.target
  // The output always belongs to the language it was translated into, even if the selector has changed since.
  const outCode = result?.target_language || pair.target
  const outLang = getLang(outCode)
  const stale = result && (result.target_language !== pair.target || result.source_text !== text.trim())

  return (
    <div className="space-y-4">
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <Field label="From" htmlFor={ids.src}><LanguageSelect id={ids.src} value={pair.source} onChange={pair.setSource} allowAuto /></Field>
        <Button variant="ghost" onClick={pair.swap} disabled={!pair.canSwap} aria-label="Swap languages" title={pair.canSwap ? 'Swap languages' : 'Swap is not available for this pair'}>⇄</Button>
        <Field label="To" htmlFor={ids.tgt}><LanguageSelect id={ids.tgt} value={pair.target} onChange={pair.setTarget} /></Field>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <label htmlFor={ids.text} className="mb-2 block font-semibold">Text to translate</label>
          <textarea id={ids.text} className={`${inputClass} min-h-56 text-lg`} value={text} maxLength={limit}
            onChange={(e) => setText(e.target.value)} placeholder="Type or paste a lesson explanation, instruction or question…" />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-ink-800/75">{text.length.toLocaleString()} / {limit.toLocaleString()} characters</span>
            <div className="flex flex-wrap items-center gap-2">
              {tgtLang?.capabilities.pronunciation !== 'unavailable' && pair.target !== 'en' && (
                <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={pron} onChange={(e) => setPron(e.target.checked)} /> Pronunciation guide</label>
              )}
              <Button variant="ghost" size="sm" onClick={() => { setText(''); setResult(null); setError(null) }} disabled={!text && !result}>Clear</Button>
              <Button onClick={run} loading={loading} disabled={!text.trim() || !translationReady || sameLang || !canUse(pair.target, 'text_translation')}>
                {loading ? 'Translating…' : 'Translate'}
              </Button>
            </div>
          </div>
          {sameLang && <p className="mt-2 text-sm text-brick-700">Source and target are the same language.</p>}
          <details className="mt-3 rounded-lg border border-line p-2">
            <summary className="cursor-pointer text-sm font-semibold">Classroom options: subject, class and explanation level</summary>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <label className="text-sm" htmlFor={ids.subj}>Subject
                <input id={ids.subj} className={inputClass} placeholder="e.g. physics" value={ctx.subject} maxLength={60}
                  onChange={(e) => setCtx({ ...ctx, subject: e.target.value })} />
              </label>
              <label className="text-sm" htmlFor={ids.grade}>Class
                <select id={ids.grade} className={inputClass} value={ctx.grade} onChange={(e) => setCtx({ ...ctx, grade: e.target.value })}>
                  <option value="">Any</option>
                  {Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>Class {i + 1}</option>)}
                </select>
              </label>
              <label className="text-sm" htmlFor={ids.mode}>Output
                <select id={ids.mode} className={inputClass} value={ctx.mode} onChange={(e) => setCtx({ ...ctx, mode: e.target.value })}>
                  <option value="literal">Translation (faithful)</option>
                  <option value="simple">Simple explanation</option>
                  <option value="classroom">Classroom explanation</option>
                  <option value="advanced">Advanced explanation</option>
                </select>
              </label>
            </div>
            <p className="mt-1 text-xs text-ink-800/75">The subject helps choose the right meaning of terms like "cell". Explanation levels rewrite the text; they are not word-for-word translations.</p>
          </details>
        </Card>
        <Card className="bg-ink-50/50">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor={ids.out} className="font-semibold">Translation {result && <span className="font-normal text-ink-800/75">(you can edit it)</span>}</label>
            {result && <StatusBadge status={result.meta.language_status[outCode]} />}
          </div>
          {stale && (
            <p className="mb-2 rounded-lg bg-marigold-50 p-2 text-sm" role="status">
              This is the {outLang?.name} translation of your earlier text. Press Translate again to update it.
            </p>
          )}
          {result ? (
            <>
              <textarea id={ids.out} lang={outLang?.bcp47} dir={outLang?.rtl ? 'rtl' : 'ltr'} className={`${inputClass} min-h-56 text-lg`}
                value={edited} onChange={(e) => setEdited(e.target.value)} />
              {result.pronunciation && <p className="mt-2 rounded-lg bg-white p-2 text-sm"><span className="font-semibold">Pronunciation:</span> {result.pronunciation}</p>}
              {result.notes && <p className="mt-2 text-sm text-ink-800/70">Translator note: {result.notes}</p>}
              {result.is_literal === false && (
                <p className="mt-2 rounded-lg bg-marigold-50 p-2 text-sm"><strong>{result.mode[0].toUpperCase() + result.mode.slice(1)} explanation</strong>, not a word-for-word translation. Your original text is unchanged on the left.</p>
              )}
              {result.guardian && <Guardian g={result.guardian} />}
              {pair.source === 'auto' && result.detected_language && (
                <p className="mt-2 text-sm">Detected source: <strong>{getLang(result.detected_language)?.name || result.detected_language}</strong></p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <CopyButton text={edited} />
                <SpeakButton text={edited} language={outCode} />
                <SaveButton build={() => ({ type: 'translation', title: result.source_text.slice(0, 60), language: outCode,
                  data: { source_text: result.source_text, source_language: result.detected_language || pair.source,
                    target_language: outCode, translated_text: edited, original_ai_text: result.translated_text, pronunciation: result.pronunciation } })} />
                <Button variant="ghost" size="sm" disabled={flagged} onClick={async () => {
                  const fb = { source_language: result.detected_language || result.source_language, target_language: outCode,
                    source_text: result.source_text, ai_text: result.translated_text, corrected_text: edited }
                  await db.addFeedback({ kind: 'translation', ...fb, provider: result.meta.provider, model: result.meta.model })
                  // Also send it to the Translation service for reviewers (no name or account is attached).
                  try { await api.translationFeedback({ ...fb, source_text: fb.source_text.slice(0, 5000), ai_text: fb.ai_text.slice(0, 10000), corrected_text: (fb.corrected_text || '').slice(0, 10000) || null }) } catch { /* the local copy is kept */ }
                  setFlagged(true)
                }}>{flagged ? 'Flagged ✓' : '⚑ Flag as inaccurate'}</Button>
              </div>
              {flagged && <p className="mt-2 text-xs text-ink-800/70">Saved with your correction on this device and, when the translation service is reachable, for reviewers on the server (without your name).</p>}
              <div className="mt-3"><AIMeta meta={result.meta} review={false} /></div>
            </>
          ) : loading ? (
            <p className="text-ink-800/75" role="status">Translating…</p>
          ) : (
            <p className="text-ink-800/75">The translation will appear here.</p>
          )}
        </Card>
      </div>
      <ErrorNotice error={error} onRetry={error && error.code !== 'unsupported_language' ? run : null} />
    </div>
  )
}

// Bhasha Accuracy Guardian: structural checks from the Translation service. A clean result is not proof of meaning.
function Guardian({ g }) {
  const shown = g.issues.filter((i) => i.severity === 'warning' || i.check === 'terminology')
  return (
    <div className={`mt-2 rounded-lg p-2 text-sm ${g.passed ? 'bg-leaf-100/60' : 'bg-marigold-50'}`}>
      <p className="font-semibold">{g.passed ? 'Accuracy checks passed' : 'Accuracy checks found something to review'}</p>
      {shown.length > 0 && <ul className="mt-1 list-disc pl-5">{shown.map((i, k) => <li key={k}>{i.message}</li>)}</ul>}
      <p className="mt-1 text-xs text-ink-800/75">Checks numbers, units, formulas, script and subject terms. They cannot confirm the meaning; a fluent speaker should review.</p>
    </div>
  )
}

function VoiceTranslator() {
  const { settings, translationReady, getLang, canUse } = useApp()
  const pair = usePair()
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [latency, setLatency] = useState(null)
  const [autoSpeak, setAutoSpeak] = useState(true)
  const stopRef = useRef(null)
  const ids = { src: useId(), tgt: useId(), tr: useId() }
  const srcLang = getLang(pair.source === 'auto' ? 'en' : pair.source)
  const sttOk = speechSupport.recognition && pair.source !== 'auto' && canUse(pair.source, 'speech_to_text')

  useEffect(() => () => { stopRef.current?.(); stopSpeaking() }, [])

  const start = () => {
    setError('')
    setResult(null)
    setTranscript('')
    setInterim('')
    setListening(true)
    stopRef.current = startRecognition(srcLang.bcp47, {
      onInterim: (fin, int) => { setTranscript(fin); setInterim(int) },
      onFinal: (fin) => { setTranscript(fin); setInterim('') },
      onError: (m) => setError(m),
      onEnd: () => setListening(false),
    })
  }
  const stop = () => stopRef.current?.()

  const translate = async () => {
    setLoading(true)
    setError('')
    const t0 = performance.now()
    try {
      const r = await api.translate({ text: transcript, source_language: pair.source, target_language: pair.target, allow_untested: settings.allowUntested })
      setLatency(Math.round(performance.now() - t0))
      setResult(r)
      if (autoSpeak) speak(r.translated_text, getLang(r.target_language)?.bcp47, { onError: () => {} })
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <Field label="I will speak in" htmlFor={ids.src}><LanguageSelect id={ids.src} value={pair.source} onChange={pair.setSource} capability="speech_to_text" /></Field>
        <Button variant="ghost" onClick={pair.swap} disabled={!pair.canSwap || listening} aria-label="Swap languages">⇄</Button>
        <Field label="Translate to" htmlFor={ids.tgt}><LanguageSelect id={ids.tgt} value={pair.target} onChange={pair.setTarget} /></Field>
      </div>
      {!speechSupport.recognition && (
        <Notice kind="warning" title="Speech recognition unavailable in this browser">
          Use Google Chrome or Microsoft Edge for voice input, or type your text below.
        </Notice>
      )}
      <Notice kind="info">
        Your browser’s speech service converts your voice to text (in Chrome/Edge this is processed by the browser vendor’s servers).
        BHASHA AI does not record or store audio. The microphone is used only while “Listening” is shown.
      </Notice>
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          {!listening ? (
            <Button variant="accent" size="lg" onClick={start} disabled={!sttOk}>🎙 Start speaking</Button>
          ) : (
            <Button variant="danger" size="lg" onClick={stop}>■ Stop</Button>
          )}
          {speechSupport.recognition && !sttOk && !listening && (
            <span className="text-sm text-ink-800/75">Voice input is not available for {srcLang?.name} yet. Type the text below instead.</span>
          )}
          {listening && <span role="status" className="inline-flex items-center gap-2 font-semibold text-brick-700"><span className="h-3 w-3 animate-pulse rounded-full bg-brick-700" />Listening…</span>}
          <label className="ml-auto inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} /> Speak the translation aloud</label>
        </div>
        <label htmlFor={ids.tr} className="mt-4 mb-1 block font-semibold">Recognised text <span className="font-normal text-ink-800/75">(correct any mistakes before translating)</span></label>
        <textarea id={ids.tr} className={`${inputClass} min-h-28 text-lg`} lang={srcLang?.bcp47} value={listening ? `${transcript} ${interim}`.trim() : transcript}
          readOnly={listening} onChange={(e) => setTranscript(e.target.value)} placeholder="Your words will appear here as you speak. You can also type." />
        <div className="mt-3 flex justify-end">
          <Button onClick={translate} loading={loading} disabled={!transcript.trim() || listening || !translationReady || pair.source === pair.target}>Translate</Button>
        </div>
      </Card>
      {error && <ErrorNotice error={error} />}
      {result && (
        <Card className="bg-ink-50/50">
          <p className="mb-1 font-semibold">Translation</p>
          <p className="text-xl" lang={getLang(result.target_language)?.bcp47}>{result.translated_text}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <CopyButton text={result.translated_text} />
            <SpeakButton text={result.translated_text} language={result.target_language} />
          </div>
          {latency != null && <p className="mt-2 text-xs text-ink-800/75">Measured translation time: {(latency / 1000).toFixed(1)} s (from pressing Translate to receiving the result).</p>}
          <div className="mt-2"><AIMeta meta={result.meta} review={false} /></div>
        </Card>
      )}
    </div>
  )
}
