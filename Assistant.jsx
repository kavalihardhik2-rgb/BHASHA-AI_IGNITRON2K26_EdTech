import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { AIRequired, Markdown, SaveButton, SpeakButton } from '../components/common'
import { LanguageSelect } from '../components/language'
import { Combobox } from '../components/LearningContextForm'
import { Button, Card, ErrorNotice, Field, PageHeader, Select, inputClass } from '../components/ui'
import { api } from '../services/api'
import { speechSupport, startRecognition } from '../services/speech'

const QUICK = [
  ['Explain it more simply', 'Can you explain that more simply, with an everyday example?'],
  ['Give me an example', 'Can you give me another example?'],
  ['Quiz me', 'Ask me 3 short questions to check if I understood. Wait for my answers.'],
  ['Summarise', 'Summarise the key points of what we discussed in a short list.'],
]

export default function Assistant() {
  const { settings, aiReady, catalogue, getLang, canUse } = useApp()
  const [grade, setGrade] = useState(settings.grade || 6)
  const [subject, setSubject] = useState('')
  const [language, setLanguage] = useState(settings.preferredLanguage || 'en')
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [listening, setListening] = useState(false)
  const stopRef = useRef(null)
  const endRef = useRef(null)
  const ids = { g: useId(), s: useId(), l: useId(), i: useId() }
  const subjectGroups = useMemo(() => (catalogue?.subject_groups || []).map((g) => ({ name: g.name, items: g.subjects.map((s) => s.name) })), [catalogue])
  const gradeOptions = (catalogue?.academic_levels || []).flatMap((l) => l.classes.map((c) => ({ value: c, label: `Class ${c}` })))
  const lang = getLang(language)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, loading])
  useEffect(() => () => stopRef.current?.(), [])

  const send = async (text) => {
    const content = (text ?? input).trim()
    if (!content) return
    const next = [...messages, { role: 'user', content }]
    setMessages(next)
    setInput('')
    setLoading(true)
    setError(null)
    try {
      const r = await api.chat({ messages: next.slice(-20), grade: Number(grade), subject: subject.trim() || null, language, allow_untested: settings.allowUntested })
      setMessages([...next, { role: 'assistant', content: r.reply, meta: r.meta }])
    } catch (e) {
      setError(e)
      setMessages(messages) // roll back so the student can retry
      setInput(content)
    } finally {
      setLoading(false)
    }
  }

  const mic = () => {
    if (listening) return stopRef.current?.()
    setListening(true)
    stopRef.current = startRecognition(lang.bcp47, {
      onInterim: (fin, int) => setInput(`${fin} ${int}`.trim()),
      onFinal: (fin) => fin && setInput(fin),
      onError: (m) => setError(m),
      onEnd: () => setListening(false),
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Learn" title="Student learning assistant">
        Ask any study question. Answers are matched to your class and given in your language. Check important facts with your teacher or textbook.
      </PageHeader>
      <AIRequired />
      <Card>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="My class" htmlFor={ids.g}><Select id={ids.g} value={grade} onChange={(v) => setGrade(Number(v))} options={gradeOptions.length ? gradeOptions : [{ value: grade, label: `Class ${grade}` }]} /></Field>
          <Field label="Subject (optional)" htmlFor={ids.s}><Combobox id={ids.s} value={subject} onChange={setSubject} groups={subjectGroups} placeholder="Any subject" /></Field>
          <Field label="Answer language" htmlFor={ids.l}><LanguageSelect id={ids.l} value={language} onChange={setLanguage} capability="ai_generation" /></Field>
        </div>
      </Card>

      <Card className="p-0">
        <div className="max-h-[60vh] min-h-64 space-y-4 overflow-y-auto p-5" aria-live="polite">
          {messages.length === 0 && (
            <div className="py-6 text-center text-ink-800/70">
              <p className="font-display text-xl font-semibold text-ink-900">What would you like to understand?</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {['Why do we have seasons?', 'How do I add 1/3 and 1/4?', 'What is machine learning?', 'Explain the water cycle'].map((q) => (
                  <button key={q} className="rounded-full border border-line px-3 py-1.5 text-sm hover:bg-ink-50 disabled:opacity-50" disabled={!aiReady} onClick={() => send(q)}>{q}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[90%] rounded-2xl px-4 py-3 sm:max-w-[80%] ${m.role === 'user' ? 'bg-ink-900 text-white' : 'border border-line bg-paper'}`}>
                {m.role === 'user' ? <p className="whitespace-pre-wrap">{m.content}</p> : (
                  <>
                    <Markdown dir={lang?.rtl ? 'rtl' : 'ltr'}>{m.content}</Markdown>
                    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2">
                      <SpeakButton text={m.content.replace(/[#*_`>]/g, '')} language={language} />
                      <SaveButton label="Save answer" build={() => ({ type: 'answer', title: messages[i - 1]?.content.slice(0, 70) || 'Answer', subject, grade, language,
                        data: { question: messages[i - 1]?.content, answer: m.content } })} />
                      {m.meta?.warnings?.map((w, k) => <span key={k} className="text-xs text-marigold-600">{w}</span>)}
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
          {loading && <p role="status" className="text-ink-800/75">Thinking…</p>}
          <div ref={endRef} />
        </div>
        <div className="border-t border-line p-4">
          {messages.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {QUICK.map(([label, text]) => (
                <button key={label} className="rounded-full border border-line px-3 py-1 text-sm hover:bg-ink-50 disabled:opacity-50" disabled={loading || !aiReady} onClick={() => send(text)}>{label}</button>
              ))}
              <button className="ml-auto text-sm text-ink-700 underline" onClick={() => setMessages([])}>New conversation</button>
            </div>
          )}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send() }}>
            <label htmlFor={ids.i} className="sr-only">Your question</label>
            <textarea id={ids.i} rows={2} className={`${inputClass} resize-none`} value={input} lang={lang?.bcp47}
              onChange={(e) => setInput(e.target.value)} placeholder="Type your question…"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
            {speechSupport.recognition && canUse(language, 'speech_to_text') && (
              <Button type="button" variant={listening ? 'danger' : 'secondary'} onClick={mic} aria-label={listening ? 'Stop voice input' : 'Ask by voice'}>{listening ? '■' : '🎙'}</Button>
            )}
            <Button type="submit" loading={loading} disabled={!input.trim() || !aiReady}>Ask</Button>
          </form>
        </div>
      </Card>
      <ErrorNotice error={error} />
    </div>
  )
}
