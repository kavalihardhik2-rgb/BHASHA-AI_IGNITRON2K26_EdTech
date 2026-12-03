import { useEffect, useId, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import { AIMeta, AIRequired, SaveButton } from '../components/common'
import { LearningContextForm, useLearningContext } from '../components/LearningContextForm'
import { Button, Card, ErrorNotice, Field, Notice, PageHeader, inputClass } from '../components/ui'
import { QuizPlayer } from '../components/viewers'
import { api } from '../services/api'
import { db } from '../services/db'
import { prefillFrom } from './Worksheet'

const LEVELS = ['easy', 'medium', 'hard']

// Documented adaptive rule (shown to the learner):
//  last score >= 80%  -> one level harder
//  last score <= 40%  -> one level easier
//  otherwise          -> same level
// Concepts missed last time are sent to the AI so the next quiz revisits them.
export function recommend(last) {
  if (!last) return null
  const pct = last.score / last.total
  const i = LEVELS.indexOf(last.difficulty)
  let next = last.difficulty
  let why = `you scored ${last.score}/${last.total} (${Math.round(pct * 100)}%) last time on ${last.difficulty}`
  if (pct >= 0.8 && i < 2) next = LEVELS[i + 1]
  else if (pct <= 0.4 && i > 0) next = LEVELS[i - 1]
  return { difficulty: next, why, focus: last.missedConcepts || [] }
}

export default function Quiz() {
  const { aiReady } = useApp()
  const { record } = useAuth()
  const location = useLocation()
  const savedQuiz = location.state?.quiz
  const form = useLearningContext(prefillFrom(location.state))
  const [num, setNum] = useState(5)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [res, setRes] = useState(savedQuiz ? { quiz: savedQuiz.quiz, request: savedQuiz.request, difficulty: savedQuiz.request.difficulty } : null)
  const [attempt, setAttempt] = useState(0)
  const [rec, setRec] = useState(null)
  const [lastResult, setLastResult] = useState(null)
  const idNum = useId()
  const { subject, topic, grade } = form.ctx

  useEffect(() => {
    if (!subject.trim() || !topic.trim()) { setRec(null); return }
    const t = setTimeout(() => db.quizHistory(subject, topic, grade).then((h) => setRec(recommend(h[0]))).catch(() => {}), 300)
    return () => clearTimeout(t)
  }, [subject, topic, grade, lastResult])

  const generate = async (overrides = {}) => {
    setLoading(true)
    setError(null)
    setLastResult(null)
    try {
      const req = { ...form.payload(), num_questions: num, focus_concepts: rec?.focus?.slice(0, 10) || [], ...overrides }
      const r = await api.generateQuiz(req)
      setRes({ ...r, request: req })
      setAttempt((a) => a + 1)
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  const finish = async ({ score, total, missedConcepts }) => {
    const r = res.request
    try {
      record('quiz', `${r.subject}: ${r.topic}`, score, total)
      const saved = await db.addQuizResult({ subject: r.subject, topic: r.topic, grade: r.grade, language: r.language, difficulty: r.difficulty, score, total, missedConcepts })
      setLastResult(saved)
    } catch { /* storage unavailable: results just aren't tracked */ }
  }

  const next = lastResult ? recommend(lastResult) : null

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Practise" title="Adaptive quizzes">
        Answer one question at a time and get instant feedback. Your scores stay on this device and are used to suggest the next difficulty.
      </PageHeader>
      <AIRequired />
      <Card className="no-print">
        <LearningContextForm ctx={form.ctx} update={form.update} showInstructions={false} showChapter={false} />
        <div className="mt-4 grid gap-4 sm:grid-cols-[180px_1fr] sm:items-end">
          <Field label="Questions" htmlFor={idNum}>
            <input id={idNum} type="number" min={1} max={15} className={inputClass} value={num} onChange={(e) => setNum(Math.max(1, Math.min(15, Number(e.target.value) || 1)))} />
          </Field>
          {rec && (
            <Notice kind="info" action={rec.difficulty !== form.ctx.difficulty && <Button size="sm" variant="secondary" onClick={() => form.update({ difficulty: rec.difficulty })}>Use {rec.difficulty}</Button>}>
              Suggested difficulty: <strong>{rec.difficulty}</strong>, because {rec.why}.
              {rec.focus.length > 0 && <> The quiz will revisit: {rec.focus.join(', ')}.</>}
            </Notice>
          )}
        </div>
        <div className="mt-5">
          <Button size="lg" onClick={() => generate()} loading={loading} disabled={!form.valid || !aiReady}>{loading ? 'Preparing quiz…' : 'Start quiz'}</Button>
        </div>
      </Card>
      <ErrorNotice error={error} />
      {res && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-bold">{res.quiz.title}</h2>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-ink-50 px-3 py-1 text-sm font-semibold">Difficulty: {res.request.difficulty}</span>
              <SaveButton label="Save quiz" build={() => ({ type: 'quiz', title: res.quiz.title, subject: res.request.subject, topic: res.request.topic,
                grade: res.request.grade, language: res.request.language, data: { quiz: res.quiz, request: res.request } })} />
            </div>
          </div>
          <QuizPlayer key={attempt} quiz={res.quiz} language={res.request.language} onFinish={finish} />
          {lastResult && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-ink-50 p-3">
              <p className="text-sm">Next suggested difficulty: <strong>{next.difficulty}</strong> ({next.why}).</p>
              <Button size="sm" onClick={() => { form.update({ difficulty: next.difficulty }); generate({ difficulty: next.difficulty, focus_concepts: next.focus.slice(0, 10) }) }} disabled={!aiReady || loading} loading={loading}>New quiz at {next.difficulty}</Button>
              <Button size="sm" variant="secondary" onClick={() => { setAttempt((a) => a + 1); setLastResult(null) }}>Retry same questions</Button>
            </div>
          )}
          {res.meta && <div className="mt-3"><AIMeta meta={res.meta} /></div>}
        </Card>
      )}
    </div>
  )
}
