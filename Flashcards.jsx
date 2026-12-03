import { useId, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { AIMeta, AIRequired, SaveButton } from '../components/common'
import { LearningContextForm, useLearningContext } from '../components/LearningContextForm'
import { Button, Card, ErrorNotice, Field, PageHeader, inputClass } from '../components/ui'
import { FlashcardDeck } from '../components/viewers'
import { api } from '../services/api'
import { prefillFrom } from './Worksheet'

export default function Flashcards() {
  const { aiReady } = useApp()
  const location = useLocation()
  const form = useLearningContext(prefillFrom(location.state))
  const [num, setNum] = useState(10)
  const [source, setSource] = useState(location.state?.sourceText || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [res, setRes] = useState(null)
  const [deckKey, setDeckKey] = useState(0)
  const ids = { num: useId(), src: useId() }

  const generate = async () => {
    setLoading(true)
    setError(null)
    try {
      const req = { ...form.payload(), num_cards: num, source_text: source.trim() || null }
      const r = await api.generateFlashcards(req)
      setRes({ ...r, request: req })
      setDeckKey((k) => k + 1)
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Revise" title="AI flashcards">
        Generate revision cards for a topic — or from your own notes — then flip through them and mark what you know.
      </PageHeader>
      <AIRequired />
      <Card>
        <LearningContextForm ctx={form.ctx} update={form.update} showInstructions={false} />
        <div className="mt-4 grid gap-4 sm:grid-cols-[180px_1fr]">
          <Field label="Number of cards" htmlFor={ids.num}>
            <input id={ids.num} type="number" min={1} max={30} className={inputClass} value={num} onChange={(e) => setNum(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} />
          </Field>
          <Field label="Build from my notes (optional)" htmlFor={ids.src} hint="If you paste notes, cards use only that material.">
            <textarea id={ids.src} className={`${inputClass} min-h-24`} maxLength={20000} value={source} onChange={(e) => setSource(e.target.value)} placeholder="Paste lesson notes or a textbook paragraph…" />
          </Field>
        </div>
        <div className="mt-5"><Button size="lg" onClick={generate} loading={loading} disabled={!form.valid || !aiReady}>{loading ? 'Creating cards…' : 'Create flashcards'}</Button></div>
      </Card>
      <ErrorNotice error={error} />
      {res && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-bold">{res.flashcards.title}</h2>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={generate} loading={loading}>↻ Regenerate</Button>
              <SaveButton label="Save deck" build={() => ({ type: 'flashcards', title: res.flashcards.title, subject: res.request.subject, topic: res.request.topic,
                grade: res.request.grade, language: res.request.language, data: { deck: res.flashcards, request: res.request } })} />
            </div>
          </div>
          <FlashcardDeck key={deckKey} deck={res.flashcards} language={res.request.language} />
          <div className="mt-4"><AIMeta meta={res.meta} /></div>
        </Card>
      )}
    </div>
  )
}
