import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'
import { Button, Card, ErrorNotice, Notice, Tabs } from './ui'

// Generic 3D challenges (PRD 9.4). The same component runs on every model: the server builds each round from the
// model's metadata and checks the answers, so a reward is shown only for a round the server has checked.
const MODES = [
  { value: 'discover', label: 'Discover' },
  { value: 'match', label: 'Match' },
  { value: 'quiz', label: 'Challenge' },
]

export function ChallengePanel({ modelId, hotspots, questions, lang, selected, onShow }) {
  const { user } = useAuth()
  const [mode, setMode] = useState('discover')
  const [round, setRound] = useState(null)
  const [answers, setAnswers] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const label = (id) => hotspots.find((h) => h.id === id)?.label || id

  const start = async (m = mode) => {
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      // Send the labels the student is reading (possibly translated) so prompts appear in that language.
      const texts = Object.fromEntries(hotspots.map((h) => [h.id, { label: h.label, insight: h.insight }]))
      const r = await api.startChallenge(modelId, { mode: m, texts })
      setRound(r)
      setAnswers(Array(r.items.length).fill(null))
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  // Discover: a tap on the model (or the parts list) answers the current prompt.
  const current = round?.mode === 'discover' ? answers.findIndex((a) => a === null) : -1
  useEffect(() => {
    if (!selected || current < 0 || result) return
    setAnswers((prev) => prev.map((a, i) => (i === current ? selected : a)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected])

  const check = async () => {
    setBusy(true)
    setError(null)
    try {
      setResult(await api.checkChallenge(modelId, { round: round.round, answers }))
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const complete = round && answers.every((a) => a !== null && a !== '')
  const ok = (i) => (result ? result.results[i].correct : null)
  const mark = (i) => (ok(i) === null ? '' : ok(i) ? ' ✓' : ' ✗')

  return (
    <Card className="space-y-3" aria-label="3D challenges">
      <h2 className="text-lg font-bold">Challenges</h2>
      <Tabs label="Challenge type" value={mode} onChange={(m) => { setMode(m); setRound(null); setResult(null) }} tabs={MODES} />
      {!round ? (
        <div className="space-y-2">
          <p className="text-sm text-ink-800/80">
            {mode === 'discover' ? 'Find parts on the model when their name is shown.' : mode === 'match' ? 'Match each part with what it does.' : 'Answer questions about this model.'}
          </p>
          <Button onClick={() => start()} loading={busy}>Start {MODES.find((x) => x.value === mode).label.toLowerCase()}</Button>
        </div>
      ) : (
        <div className="space-y-3" lang={lang}>
          <p className="text-sm text-ink-800/80">{round.instructions}</p>
          {round.mode === 'discover' && (
            <ol className="space-y-1">
              {round.items.map((it, i) => (
                <li key={it.n} className={`rounded-lg p-2 text-sm ${i === current ? 'bg-marigold-50 font-semibold' : 'bg-ink-50/60'}`}>
                  Find: <strong>{it.prompt_label}</strong>
                  {answers[i] && <> · you chose {label(answers[i])}{mark(i)}</>}
                  {i === current && (
                    <select aria-label={`Choose the part for ${it.prompt_label}`} className="ml-2 rounded border border-line text-sm" value=""
                      onChange={(e) => setAnswers((prev) => prev.map((a, k) => (k === i ? e.target.value : a)))}>
                      <option value="">or pick from the list…</option>
                      {hotspots.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}
                    </select>
                  )}
                </li>
              ))}
            </ol>
          )}
          {round.mode === 'match' && (
            <ol className="space-y-2">
              {round.items.map((it, i) => (
                <li key={it.n} className="text-sm">
                  <label className="block font-semibold" htmlFor={`m-${it.n}`}>{it.label}{mark(i)}</label>
                  <select id={`m-${it.n}`} className="mt-1 w-full rounded-lg border border-line p-2" value={answers[i] || ''} disabled={!!result}
                    onChange={(e) => setAnswers((prev) => prev.map((a, k) => (k === i ? e.target.value : a)))}>
                    <option value="">Choose what it does…</option>
                    {round.options.map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}
                  </select>
                </li>
              ))}
            </ol>
          )}
          {round.mode === 'quiz' && (
            <ol className="space-y-3">
              {round.items.map((it, i) => {
                const q = questions[it.question_index]
                return (
                  <li key={it.n} className="text-sm">
                    <fieldset disabled={!!result}>
                      <legend className="font-semibold">{q.question}{mark(i)}</legend>
                      {q.options.map((o, oi) => (
                        <label key={oi} className="flex min-h-8 items-center gap-2">
                          <input type="radio" name={`cq-${it.n}`} checked={answers[i] === oi}
                            onChange={() => setAnswers((prev) => prev.map((a, k) => (k === i ? oi : a)))} /> {o}
                        </label>
                      ))}
                    </fieldset>
                    {result && !ok(i) && result.results[i].hotspot && (
                      <Button size="sm" variant="ghost" onClick={() => onShow(result.results[i].hotspot)}>Show me on the model</Button>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
          {!result ? (
            <Button onClick={check} loading={busy} disabled={!complete}>Check my answers</Button>
          ) : (
            <div className="space-y-2">
              <Notice kind={result.score === result.total ? 'success' : 'info'} title={`${result.score} of ${result.total} correct`}>
                {result.score === result.total ? '🏅 Badge earned for this model: every answer was checked and correct.' : 'Look again at the parts marked ✗ and try a new round.'}
                {' '}{result.recorded ? 'Saved to your progress for your teacher.' : user ? '' : 'Log in to save your progress.'}
              </Notice>
              <Button variant="secondary" onClick={() => start(round.mode)} loading={busy}>New round</Button>
            </div>
          )}
        </div>
      )}
      <ErrorNotice error={error} />
    </Card>
  )
}
