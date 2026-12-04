import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'
import { SpeakButton } from './common'
import { Button, ErrorNotice, Notice, Select, inputClass } from './ui'

const fmt = (v) => (v == null ? '–' : Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(3) : Number(v.toFixed(3)).toString())
export { fmt }

/** Small dependency-free SVG line chart. Gaps (null) break the line. */
export function LineChart({ series, xlabel, ylabel, height = 260 }) {
  const W = 560
  const H = height
  const pad = { l: 56, r: 12, t: 12, b: 40 }
  const pts = series.flatMap((s) => s.x.map((x, i) => [x, s.y[i]])).filter(([x, y]) => x != null && y != null)
  if (!pts.length) return <p className="text-sm text-ink-800/75">No values to plot for these settings.</p>
  let [x0, x1] = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0]))]
  let [y0, y1] = [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))]
  if (x0 === x1) x1 = x0 + 1
  if (y0 === y1) { y0 -= 1; y1 += 1 }
  if (y0 > 0 && y0 < (y1 - y0) * 0.5) y0 = 0
  const sx = (x) => pad.l + ((x - x0) / (x1 - x0)) * (W - pad.l - pad.r)
  const sy = (y) => H - pad.b - ((y - y0) / (y1 - y0)) * (H - pad.t - pad.b)
  const colours = ['#1f1d4d', '#965500', '#0f766e', '#b42318']
  const ticks = (a, b) => Array.from({ length: 5 }, (_, i) => a + ((b - a) * i) / 4)
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Graph of ${ylabel} against ${xlabel}`}>
        {ticks(y0, y1).map((t, i) => (
          <g key={`y${i}`}>
            <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} stroke="#e7e5f0" />
            <text x={pad.l - 6} y={sy(t) + 4} fontSize="11" textAnchor="end" fill="#55536b">{fmt(t)}</text>
          </g>
        ))}
        {ticks(x0, x1).map((t, i) => (
          <text key={`x${i}`} x={sx(t)} y={H - pad.b + 16} fontSize="11" textAnchor="middle" fill="#55536b">{fmt(t)}</text>
        ))}
        <line x1={pad.l} x2={pad.l} y1={pad.t} y2={H - pad.b} stroke="#55536b" />
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="#55536b" />
        {series.map((s, si) => {
          let d = ''
          let pen = false
          s.x.forEach((x, i) => {
            const y = s.y[i]
            if (x == null || y == null) { pen = false; return }
            d += `${pen ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)} `
            pen = true
          })
          return <path key={si} d={d} fill="none" stroke={colours[si % colours.length]} strokeWidth="2.5" />
        })}
        <text x={(pad.l + W - pad.r) / 2} y={H - 6} fontSize="12" textAnchor="middle" fill="#1b1a33">{xlabel}</text>
        <text x={14} y={(pad.t + H - pad.b) / 2} fontSize="12" textAnchor="middle" fill="#1b1a33" transform={`rotate(-90 14 ${(pad.t + H - pad.b) / 2})`}>{ylabel}</text>
      </svg>
      {series.length > 1 && (
        <figcaption className="flex flex-wrap gap-3 text-xs">
          {series.map((s, i) => (
            <span key={i} className="inline-flex items-center gap-1"><span className="inline-block h-1 w-4" style={{ background: colours[i % colours.length] }} />{s.name}</span>
          ))}
        </figcaption>
      )}
    </figure>
  )
}

/** Extra drawing some simulations return: light rays at a boundary, or a bar chart. */
export function SceneView({ scene }) {
  if (!scene) return null
  if (scene.kind === 'bars') {
    const max = Math.max(...scene.bars.map((b) => b[1]), 1e-9)
    return (
      <div>
        <p className="mb-1 text-sm font-semibold">{scene.title}</p>
        <div className="space-y-1">
          {scene.bars.map(([label, v]) => (
            <div key={label} className="flex items-center gap-2 text-sm">
              <span className="w-8">{label}</span>
              <span className="h-4 rounded bg-ink-800" style={{ width: `${Math.max(2, (v / max) * 70)}%` }} />
              <span>{fmt(v)}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }
  if (scene.kind === 'rays') {
    const S = 120
    const p = ([x, y]) => `${(x + 1) * S},${(1 - y) * S}`
    const col = { incident: '#965500', refracted: '#0f766e', 'totally reflected': '#b42318', 'weak reflection': '#965500' }
    return (
      <svg viewBox={`0 0 ${2 * S} ${2 * S}`} className="mx-auto w-60" role="img" aria-label="Light ray diagram">
        <rect x="0" y={S} width={2 * S} height={S} fill="#dbeafe" />
        <line x1={S} x2={S} y1="0" y2={2 * S} stroke="#55536b" strokeDasharray="4 4" />
        {scene.rays.map((r, i) => (
          <polyline key={i} points={r.points.map(p).join(' ')} fill="none" stroke={col[r.name] || '#1f1d4d'} strokeWidth={r.faint ? 1 : 3} strokeDasharray={r.faint ? '3 3' : undefined} />
        ))}
        <text x="6" y="16" fontSize="12">n₁ = {scene.n1}</text>
        <text x="6" y={2 * S - 8} fontSize="12">n₂ = {scene.n2}</text>
      </svg>
    )
  }
  return null
}

/** Translate an English passage into the user's preferred language using the existing AI translator. */
export function TranslateText({ text, id }) {
  const { settings, languages, translationReady, canUse } = useApp()
  const [target, setTarget] = useState(settings.preferredLanguage !== 'en' ? settings.preferredLanguage : 'hi')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    setResult(null)
    setError(null)
  }, [text])
  const options = languages.filter((l) => l.code !== 'en' && canUse(l.code, 'text_translation')).map((l) => ({ value: l.code, label: l.name }))
  if (!options.length) return null
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <label htmlFor={`tr-${id}`} className="text-sm font-semibold">Read this in</label>
        <Select id={`tr-${id}`} value={target} onChange={(v) => { setTarget(v); setResult(null) }} options={options} className="w-auto min-w-40" />
        <Button
          variant="secondary"
          size="sm"
          loading={busy}
          disabled={!translationReady}
          title={translationReady ? undefined : 'The translation service is not available'}
          onClick={async () => {
            setBusy(true)
            setError(null)
            try {
              setResult(await api.translate({ text, source_language: 'en', target_language: target, allow_untested: settings.allowUntested }))
            } catch (e) {
              setError(e)
            } finally {
              setBusy(false)
            }
          }}
        >
          Translate
        </Button>
      </div>
      <ErrorNotice error={error} />
      {result && (
        <div className="rounded-xl bg-ink-50 p-3" lang={result.target_language}>
          <p className="whitespace-pre-wrap">{result.translated_text}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-800/75">
            <SpeakButton text={result.translated_text} language={result.target_language} />
            <span>AI translation ({result.provider}), not yet reviewed by a fluent speaker.</span>
          </div>
        </div>
      )}
    </div>
  )
}

/** Practice questions from the built-in bank, graded by the server. */
export function Practice({ topic, subject, title, kind = 'stem_practice' }) {
  const { record } = useAuth()
  const [qs, setQs] = useState(null)
  const [answers, setAnswers] = useState({})
  const [results, setResults] = useState({})
  const [error, setError] = useState(null)
  const [round, setRound] = useState(0)
  useEffect(() => {
    setQs(null)
    setAnswers({})
    setResults({})
    api.stemQuestions({ ...(topic ? { topic } : {}), ...(subject ? { subject } : {}), n: 5, seed: Date.now() % 1e9 })
      .then((r) => setQs(r.questions))
      .catch(setError)
  }, [topic, subject, round])
  const done = qs && qs.length > 0 && qs.every((q) => results[q.id])
  useEffect(() => {
    if (done) record(kind, title || topic || subject, qs.filter((q) => results[q.id].correct).length, qs.length)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])
  if (error) return <ErrorNotice error={error} />
  if (!qs) return <p className="text-sm text-ink-800/75">Loading questions…</p>
  if (!qs.length) return <p className="text-sm text-ink-800/75">No practice questions for this topic yet.</p>
  return (
    <div className="space-y-4">
      {qs.map((q, i) => {
        const res = results[q.id]
        return (
          <div key={q.id} className="rounded-xl border border-line p-3">
            <p className="font-semibold">{i + 1}. {q.q}</p>
            {q.type === 'mcq' ? (
              <fieldset className="mt-2 space-y-1" disabled={!!res}>
                <legend className="sr-only">Choose an answer</legend>
                {q.options.map((o) => (
                  <label key={o} className="flex min-h-9 items-center gap-2">
                    <input type="radio" name={`q-${q.id}`} checked={answers[q.id] === o} onChange={() => setAnswers({ ...answers, [q.id]: o })} />
                    {o}
                  </label>
                ))}
              </fieldset>
            ) : (
              <div className="mt-2 flex items-center gap-2">
                <label className="sr-only" htmlFor={`ans-${q.id}`}>Your answer</label>
                <input id={`ans-${q.id}`} className={`${inputClass} max-w-48`} inputMode={q.type === 'num' ? 'decimal' : 'text'} disabled={!!res} value={answers[q.id] || ''} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
                {q.unit && <span>{q.unit}</span>}
              </div>
            )}
            {!res ? (
              <Button
                size="sm"
                variant="secondary"
                className="mt-2"
                disabled={answers[q.id] == null || answers[q.id] === ''}
                onClick={async () => {
                  try {
                    const r = await api.stemCheck(q, answers[q.id])
                    setResults((prev) => ({ ...prev, [q.id]: r }))
                  } catch (e) {
                    setError(e)
                  }
                }}
              >
                Check
              </Button>
            ) : (
              <Notice kind={res.correct ? 'success' : 'warning'} className="mt-2" title={res.correct ? 'Correct' : `Not quite. Answer: ${res.answer}`}>
                {res.explain}
              </Notice>
            )}
          </div>
        )
      })}
      {done && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-semibold">Score: {qs.filter((q) => results[q.id].correct).length} / {qs.length}</p>
          <Button variant="secondary" onClick={() => setRound((r) => r + 1)}>New questions</Button>
        </div>
      )}
    </div>
  )
}
