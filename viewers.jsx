import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { Button, Card, inputClass } from './ui'

const dirOf = (getLang, code) => (getLang(code)?.rtl ? 'rtl' : 'ltr')

// ---------------- Lesson ----------------
export function LessonView({ lesson, language }) {
  const { getLang } = useApp()
  if (!lesson) return null
  return (
    <article lang={getLang(language)?.bcp47} dir={dirOf(getLang, language)} className="space-y-5">
      <h2 className="text-2xl font-bold text-ink-900">{lesson.title}</h2>
      <Block title="Learning objectives">
        <ul className="list-disc space-y-1 pl-5">{lesson.learning_objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>
      </Block>
      <p className="whitespace-pre-line">{lesson.introduction}</p>
      {lesson.sections.map((s, i) => (
        <Block key={i} title={s.heading}><p className="whitespace-pre-line">{s.explanation}</p></Block>
      ))}
      <Block title="Examples">
        <div className="space-y-3">
          {lesson.examples.map((e, i) => (
            <div key={i} className="rounded-xl bg-marigold-50 p-3">
              <p className="font-semibold">{e.title}</p>
              <p className="whitespace-pre-line">{e.explanation}</p>
            </div>
          ))}
        </div>
      </Block>
      {lesson.key_vocabulary?.length > 0 && (
        <Block title="Key vocabulary">
          <dl className="grid gap-2 sm:grid-cols-2">
            {lesson.key_vocabulary.map((v, i) => (
              <div key={i} className="rounded-lg border border-line p-2">
                <dt className="font-semibold">{v.term}</dt>
                <dd className="text-sm">{v.meaning}</dd>
              </div>
            ))}
          </dl>
        </Block>
      )}
      <Block title="Summary"><p className="whitespace-pre-line">{lesson.summary}</p></Block>
      {lesson.revision_questions?.length > 0 && (
        <Block title="Quick revision questions">
          <ol className="list-decimal space-y-2 pl-5">
            {lesson.revision_questions.map((q, i) => (
              <li key={i}>
                {q.question}
                <details className="text-sm text-ink-800/80">
                  <summary className="cursor-pointer font-semibold text-ink-700">Show answer</summary>
                  {q.answer}
                </details>
              </li>
            ))}
          </ol>
        </Block>
      )}
      {lesson.teacher_notes && (
        <div className="rounded-xl border border-ink-100 bg-ink-50 p-3 text-sm">
          <p className="font-semibold">Teacher notes</p>
          <p className="whitespace-pre-line">{lesson.teacher_notes}</p>
        </div>
      )}
    </article>
  )
}

function Block({ title, children }) {
  return (
    <section>
      <h3 className="mb-1 text-lg font-bold text-ink-800">{title}</h3>
      {children}
    </section>
  )
}

// Editable form over the lesson JSON, so teachers can correct anything before use.
export function LessonEditor({ lesson, onChange, language }) {
  const { getLang } = useApp()
  const set = (patch) => onChange({ ...lesson, ...patch })
  const setItem = (key, i, patch) => set({ [key]: lesson[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const ta = `${inputClass} min-h-24`
  return (
    <div className="space-y-4" dir={dirOf(getLang, language)}>
      <EditField label="Title"><input className={inputClass} value={lesson.title} onChange={(e) => set({ title: e.target.value })} /></EditField>
      <EditField label="Learning objectives (one per line)">
        <textarea className={ta} value={lesson.learning_objectives.join('\n')}
          onChange={(e) => set({ learning_objectives: e.target.value.split('\n') })} />
      </EditField>
      <EditField label="Introduction"><textarea className={ta} value={lesson.introduction} onChange={(e) => set({ introduction: e.target.value })} /></EditField>
      {lesson.sections.map((s, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-line p-3">
          <input className={inputClass} aria-label={`Section ${i + 1} heading`} value={s.heading} onChange={(e) => setItem('sections', i, { heading: e.target.value })} />
          <textarea className={`${ta} min-h-32`} aria-label={`Section ${i + 1} text`} value={s.explanation} onChange={(e) => setItem('sections', i, { explanation: e.target.value })} />
        </div>
      ))}
      {lesson.examples.map((ex, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-marigold-100 p-3">
          <input className={inputClass} aria-label={`Example ${i + 1} title`} value={ex.title} onChange={(e) => setItem('examples', i, { title: e.target.value })} />
          <textarea className={ta} aria-label={`Example ${i + 1} text`} value={ex.explanation} onChange={(e) => setItem('examples', i, { explanation: e.target.value })} />
        </div>
      ))}
      {lesson.key_vocabulary.map((v, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-3">
          <input className={inputClass} aria-label={`Term ${i + 1}`} value={v.term} onChange={(e) => setItem('key_vocabulary', i, { term: e.target.value })} />
          <input className={`${inputClass} sm:col-span-2`} aria-label={`Meaning ${i + 1}`} value={v.meaning} onChange={(e) => setItem('key_vocabulary', i, { meaning: e.target.value })} />
        </div>
      ))}
      <EditField label="Summary"><textarea className={ta} value={lesson.summary} onChange={(e) => set({ summary: e.target.value })} /></EditField>
      {lesson.revision_questions.map((q, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-2">
          <input className={inputClass} aria-label={`Question ${i + 1}`} value={q.question} onChange={(e) => setItem('revision_questions', i, { question: e.target.value })} />
          <input className={inputClass} aria-label={`Answer ${i + 1}`} value={q.answer} onChange={(e) => setItem('revision_questions', i, { answer: e.target.value })} />
        </div>
      ))}
      <EditField label="Teacher notes"><textarea className={ta} value={lesson.teacher_notes || ''} onChange={(e) => set({ teacher_notes: e.target.value })} /></EditField>
    </div>
  )
}

function EditField({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
    </label>
  )
}

export function cleanLesson(lesson) {
  return { ...lesson, learning_objectives: lesson.learning_objectives.map((s) => s.trim()).filter(Boolean) }
}

export function lessonToMarkdown(lesson) {
  const l = lesson
  return [
    `# ${l.title}`, '## Learning objectives', ...l.learning_objectives.map((o) => `- ${o}`), '', l.introduction,
    ...l.sections.flatMap((s) => [`## ${s.heading}`, s.explanation]),
    '## Examples', ...l.examples.flatMap((e) => [`**${e.title}**`, e.explanation]),
    '## Key vocabulary', ...l.key_vocabulary.map((v) => `- **${v.term}** — ${v.meaning}`),
    '## Summary', l.summary,
    '## Quick revision questions', ...l.revision_questions.map((q, i) => `${i + 1}. ${q.question} — *${q.answer}*`),
    l.teacher_notes ? `## Teacher notes\n${l.teacher_notes}` : '',
  ].join('\n\n')
}

// ---------------- Worksheet ----------------
const TYPE_NAMES = { mcq: 'Multiple choice', fill_blank: 'Fill in the blank', true_false: 'True or false', short_answer: 'Short answer', long_answer: 'Long answer' }

export function WorksheetView({ worksheet, language, mode = 'student' }) {
  const { getLang } = useApp()
  const letters = 'ABCDEFGH'
  if (!worksheet) return null
  const hasKey = worksheet.questions.some((q) => q.answer)
  return (
    <article lang={getLang(language)?.bcp47} dir={dirOf(getLang, language)}>
      <h2 className="text-2xl font-bold">{worksheet.title}</h2>
      <p className="mt-1 text-ink-800/80">{worksheet.instructions}</p>
      {mode === 'student' ? (
        <ol className="mt-5 space-y-5">
          {worksheet.questions.map((q, i) => (
            <li key={i} className="break-inside-avoid">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-800/75">{TYPE_NAMES[q.type]}</p>
              <p className="text-lg"><span className="font-bold">{i + 1}.</span> {q.question}</p>
              {q.type === 'mcq' && (
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {q.options.map((o, j) => <li key={j} className="rounded-lg border border-line px-3 py-1.5">({letters[j]}) {o}</li>)}
                </ul>
              )}
              {q.type === 'true_false' && <p className="mt-1 text-ink-800/70">True / False</p>}
              {(q.type === 'short_answer' || q.type === 'fill_blank') && <div className="mt-2 h-10 border-b-2 border-dotted border-line" />}
              {q.type === 'long_answer' && <div className="mt-2 h-28 rounded-lg border border-dashed border-line" />}
            </li>
          ))}
        </ol>
      ) : hasKey ? (
        <ol className="mt-5 space-y-3">
          {worksheet.questions.map((q, i) => (
            <li key={i} className="rounded-xl border border-line p-3">
              <p className="font-semibold">{i + 1}. {q.question}</p>
              <p className="mt-1"><span className="font-semibold text-leaf-700">Answer:</span> {q.type === 'mcq' ? `(${letters[q.options.indexOf(q.answer)] || '?'}) ` : ''}{q.answer}</p>
              {q.explanation && <p className="text-sm text-ink-800/80">{q.explanation}</p>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-ink-800/70">This worksheet was generated without an answer key.</p>
      )}
    </article>
  )
}

export function worksheetToMarkdown(ws, withKey) {
  const letters = 'ABCDEFGH'
  const qs = ws.questions.map((q, i) => {
    let s = `${i + 1}. ${q.question}`
    if (q.type === 'mcq') s += '\n' + q.options.map((o, j) => `   - (${letters[j]}) ${o}`).join('\n')
    if (q.type === 'true_false') s += ' (True / False)'
    return s
  })
  let md = `# ${ws.title}\n\n${ws.instructions}\n\n${qs.join('\n\n')}`
  if (withKey && ws.questions.some((q) => q.answer))
    md += '\n\n## Answer key\n\n' + ws.questions.map((q, i) => `${i + 1}. **${q.answer}** — ${q.explanation || ''}`).join('\n')
  return md
}

// ---------------- Flashcards ----------------
export function FlashcardDeck({ deck, language, onProgress }) {
  const { getLang } = useApp()
  const [order, setOrder] = useState(() => deck.cards.map((_, i) => i))
  const [pos, setPos] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [known, setKnown] = useState(() => new Set(deck.known || []))
  const [onlyLearning, setOnlyLearning] = useState(false)
  const visible = useMemo(() => order.filter((i) => !onlyLearning || !known.has(i)), [order, onlyLearning, known])
  const idx = visible[Math.min(pos, visible.length - 1)]
  const card = deck.cards[idx]
  const go = (d) => {
    setFlipped(false)
    setPos((p) => (visible.length ? (p + d + visible.length) % visible.length : 0))
  }
  const mark = (isKnown) => {
    const next = new Set(known)
    isKnown ? next.add(idx) : next.delete(idx)
    setKnown(next)
    onProgress?.([...next])
    go(1)
  }
  return (
    <div className="space-y-4" lang={getLang(language)?.bcp47} dir={dirOf(getLang, language)}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p aria-live="polite">
          {visible.length ? `Card ${Math.min(pos, visible.length - 1) + 1} of ${visible.length}` : 'No cards left'} ·{' '}
          <strong>{known.size}</strong> of {deck.cards.length} marked as known
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => { setOrder((o) => [...o].sort(() => Math.random() - 0.5)); setPos(0); setFlipped(false) }}>Shuffle</Button>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={onlyLearning} onChange={(e) => { setOnlyLearning(e.target.checked); setPos(0) }} /> Only “still learning”</label>
        </div>
      </div>
      {card ? (
        <>
          <button
            className={`flip-card block w-full text-left ${flipped ? 'flipped' : ''}`}
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? 'Showing answer. Click to see question.' : 'Showing question. Click to see answer.'}
          >
            <div className="flip-inner relative min-h-56">
              <div className="flip-face absolute inset-0 flex flex-col items-center justify-center rounded-2xl border-2 border-ink-900 bg-white p-6 text-center">
                <p className="text-xs font-bold uppercase tracking-wider text-marigold-600">Question</p>
                <p className="mt-2 text-xl font-semibold sm:text-2xl">{card.front}</p>
                {card.hint && <p className="mt-3 text-sm text-ink-800/75">Hint: {card.hint}</p>}
                <p className="mt-4 text-xs text-ink-800/75">Tap to flip</p>
              </div>
              <div className="flip-face flip-back absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-ink-900 p-6 text-center text-white">
                <p className="text-xs font-bold uppercase tracking-wider text-marigold-400">Answer</p>
                <p className="mt-2 text-lg sm:text-xl">{card.back}</p>
              </div>
            </div>
          </button>
          <div className="flex flex-wrap justify-between gap-2">
            <Button variant="secondary" onClick={() => go(-1)}>← Previous</Button>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => mark(false)}>Still learning</Button>
              <Button variant="accent" onClick={() => mark(true)}>I know this ✓</Button>
            </div>
            <Button variant="secondary" onClick={() => go(1)}>Next →</Button>
          </div>
        </>
      ) : (
        <Card className="text-center">You have marked every card as known. 🎉 Untick “Only still learning” to review all cards.</Card>
      )}
    </div>
  )
}

// ---------------- Quiz ----------------
export function QuizPlayer({ quiz, language, onFinish }) {
  const { getLang } = useApp()
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState([])
  const [done, setDone] = useState(false)
  const q = quiz.questions[i]
  const chosen = answers[i]
  const letters = 'ABCD'
  const score = answers.filter((a, k) => a === quiz.questions[k].correct_index).length

  if (done) {
    return (
      <div className="space-y-4" lang={getLang(language)?.bcp47} dir={dirOf(getLang, language)}>
        <Card className="text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-marigold-600">Your score</p>
          <p className="font-display text-5xl font-bold text-ink-900">{score} / {quiz.questions.length}</p>
          <p className="mt-1 text-ink-800/70">{Math.round((score / quiz.questions.length) * 100)}% correct</p>
        </Card>
        <ol className="space-y-3">
          {quiz.questions.map((qq, k) => {
            const ok = answers[k] === qq.correct_index
            return (
              <li key={k} className={`rounded-xl border p-3 ${ok ? 'border-leaf-100 bg-leaf-100/40' : 'border-brick-100 bg-brick-100/30'}`}>
                <p className="font-semibold">{ok ? '✓ Correct' : '✕ Incorrect'} — {k + 1}. {qq.question}</p>
                {!ok && <p className="text-sm">Your answer: {qq.options[answers[k]]}</p>}
                <p className="text-sm">Correct answer: <strong>{qq.options[qq.correct_index]}</strong></p>
                <p className="text-sm text-ink-800/80">{qq.explanation}</p>
              </li>
            )
          })}
        </ol>
      </div>
    )
  }

  return (
    <div className="space-y-4" lang={getLang(language)?.bcp47} dir={dirOf(getLang, language)}>
      <div className="flex items-center justify-between text-sm">
        <p>Question {i + 1} of {quiz.questions.length}</p>
        <div className="h-2 w-40 overflow-hidden rounded-full bg-ink-50" aria-hidden="true">
          <div className="h-full bg-marigold-400" style={{ width: `${((i + (chosen != null ? 1 : 0)) / quiz.questions.length) * 100}%` }} />
        </div>
      </div>
      <p className="text-xl font-semibold sm:text-2xl">{q.question}</p>
      <div className="grid gap-2" role="radiogroup" aria-label="Answer options">
        {q.options.map((o, j) => {
          const isCorrect = j === q.correct_index
          let cls = 'border-line bg-white hover:bg-ink-50'
          if (chosen != null) {
            if (isCorrect) cls = 'border-leaf-600 bg-leaf-100/60'
            else if (j === chosen) cls = 'border-brick-700 bg-brick-100/50'
            else cls = 'border-line bg-white opacity-70'
          }
          return (
            <button
              key={j}
              role="radio"
              aria-checked={chosen === j}
              disabled={chosen != null}
              onClick={() => setAnswers((a) => { const n = [...a]; n[i] = j; return n })}
              className={`flex min-h-12 items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-lg ${cls}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink-50 text-sm font-bold">{letters[j]}</span>
              <span className="flex-1">{o}</span>
              {chosen != null && isCorrect && <span className="text-sm font-bold text-leaf-700">✓ Correct</span>}
              {chosen === j && !isCorrect && <span className="text-sm font-bold text-brick-700">✕ Your answer</span>}
            </button>
          )
        })}
      </div>
      {chosen != null && (
        <div aria-live="polite" className={`rounded-xl p-3 ${chosen === q.correct_index ? 'bg-leaf-100/60' : 'bg-marigold-50'}`}>
          <p className="font-semibold">{chosen === q.correct_index ? 'Well done!' : 'Not quite.'}</p>
          <p>{q.explanation}</p>
        </div>
      )}
      <div className="flex justify-end">
        <Button
          disabled={chosen == null}
          onClick={() => {
            if (i + 1 < quiz.questions.length) setI(i + 1)
            else {
              setDone(true)
              const missed = quiz.questions.filter((qq, k) => answers[k] !== qq.correct_index).map((qq) => qq.concept).filter(Boolean)
              onFinish?.({ score, total: quiz.questions.length, missedConcepts: [...new Set(missed)] })
            }
          }}
        >
          {i + 1 < quiz.questions.length ? 'Next question →' : 'See results'}
        </Button>
      </div>
    </div>
  )
}
