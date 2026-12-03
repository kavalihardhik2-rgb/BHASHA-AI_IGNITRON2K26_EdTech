import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { AIMeta, AIRequired, SaveButton } from '../components/common'
import { LanguageSelect } from '../components/language'
import { LearningContextForm, useLearningContext } from '../components/LearningContextForm'
import { Button, Card, ErrorNotice, Field, PageHeader, Select, Tabs, inputClass } from '../components/ui'
import { LessonEditor, LessonView, cleanLesson, lessonToMarkdown } from '../components/viewers'
import { api } from '../services/api'
import { See3DLink } from './Explore3D'

export default function Lesson() {
  const { settings, aiReady, getLang } = useApp()
  const navigate = useNavigate()
  const form = useLearningContext()
  const [secondary, setSecondary] = useState(settings.secondLanguage || 'hi')
  const [bilingual, setBilingual] = useState(true)
  const [length, setLength] = useState('standard')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [res, setRes] = useState(null) // { primary, secondary, meta, request }
  const [view, setView] = useState('both')
  const [editing, setEditing] = useState(null) // 'primary' | 'secondary' | null
  const [instruction, setInstruction] = useState('')
  const [busy, setBusy] = useState('')
  const ids = { sec: useId(), len: useId(), ins: useId() }

  const request = () => ({ ...form.payload(), length, secondary_language: bilingual && secondary !== form.ctx.language ? secondary : null })

  const generate = async () => {
    setLoading(true)
    setError(null)
    setEditing(null)
    try {
      const req = request()
      const r = await api.generateLesson(req)
      setRes({ ...r, request: req })
      setView(r.secondary ? 'both' : 'primary')
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  const refine = async () => {
    setBusy('refine')
    setError(null)
    try {
      const r = await api.refineLesson({ lesson: cleanLesson(res.primary.lesson), instruction, context: res.request })
      setRes((s) => ({ ...s, primary: { ...s.primary, lesson: r.lesson }, meta: r.meta, secondaryStale: !!s.secondary }))
      setInstruction('')
    } catch (e) {
      setError(e)
    } finally {
      setBusy('')
    }
  }

  const translateSecondary = async () => {
    setBusy('translate')
    setError(null)
    try {
      const target = res.secondary?.language || res.request.secondary_language || secondary
      const r = await api.translateLesson({ lesson: cleanLesson(res.primary.lesson), target_language: target, grade: res.request.grade, allow_untested: settings.allowUntested })
      setRes((s) => ({ ...s, secondary: { language: target, lesson: r.content }, secondaryStale: false }))
      setView('both')
    } catch (e) {
      setError(e)
    } finally {
      setBusy('')
    }
  }

  const setLessonFor = (which) => (lesson) => setRes((s) => ({ ...s, [which]: { ...s[which], lesson }, ...(which === 'primary' && s.secondary ? { secondaryStale: true } : {}) }))
  const pName = res && getLang(res.primary.language)?.name
  const sName = res?.secondary && getLang(res.secondary.language)?.name

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Create learning material" title="AI lesson generator">
        Describe the class and topic. BHASHA AI writes a structured lesson and a second-language version you can review side by side.
      </PageHeader>
      <AIRequired />
      <Card className="no-print">
        <LearningContextForm ctx={form.ctx} update={form.update} languageLabel="Main language" />
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Explanation length" htmlFor={ids.len}>
            <Select id={ids.len} value={length} onChange={setLength} options={[{ value: 'short', label: 'Short' }, { value: 'standard', label: 'Standard' }, { value: 'detailed', label: 'Detailed' }]} />
          </Field>
          <div className="sm:col-span-2">
            <label className="mb-1 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={bilingual} onChange={(e) => setBilingual(e.target.checked)} /> Bilingual lesson — second language</label>
            <LanguageSelect id={ids.sec} label="Second language" value={secondary} onChange={setSecondary} exclude={form.ctx.language} />
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={generate} loading={loading} disabled={!form.valid || !aiReady}>{loading ? 'Generating lesson…' : 'Generate lesson'}</Button>
          {!form.valid && <span className="text-sm text-ink-800/75">Enter a subject and a topic to continue.</span>}
          {loading && <span className="text-sm text-ink-800/75" role="status">This usually takes 20–60 seconds{bilingual ? ' (two languages)' : ''}.</span>}
        </div>
      </Card>
      <ErrorNotice error={error} />

      {res && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            {res.secondary ? (
              <Tabs label="Lesson view" value={view} onChange={setView}
                tabs={[{ value: 'both', label: 'Side by side' }, { value: 'primary', label: pName }, { value: 'secondary', label: sName }]} />
            ) : <span />}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={generate} loading={loading}>↻ Regenerate</Button>
              <SaveButton build={() => ({ type: 'lesson', title: res.primary.lesson.title, subject: res.request.subject, topic: res.request.topic,
                grade: res.request.grade, language: res.primary.language,
                data: { primary: { ...res.primary, lesson: cleanLesson(res.primary.lesson) },
                  secondary: res.secondary && { ...res.secondary, lesson: cleanLesson(res.secondary.lesson) }, request: res.request } })} />
              <Button variant="secondary" size="sm" onClick={() => api.exportDocx(res.primary.lesson.title,
                lessonToMarkdown(res.primary.lesson) + (res.secondary ? '\n\n---\n\n' + lessonToMarkdown(res.secondary.lesson) : '')).catch(setError)}>⬇ Word file</Button>
              <Button variant="secondary" size="sm" onClick={() => window.print()}>Print</Button>
              <See3DLink topic={res.request.topic} subject={res.request.subject} />
              <Button variant="accent" size="sm" onClick={() => navigate('/worksheet', { state: { prefill: res.request } })}>Create worksheet from this →</Button>
            </div>
          </div>
          {res.secondaryStale && (
            <div className="no-print flex flex-wrap items-center gap-3 rounded-xl bg-marigold-50 p-3 text-sm">
              The main lesson changed. The {sName} version no longer matches it.
              <Button size="sm" variant="secondary" loading={busy === 'translate'} onClick={translateSecondary}>Update {sName} version</Button>
            </div>
          )}
          {!res.secondary && res.request.secondary_language && (
            <div className="no-print flex flex-wrap items-center gap-3 rounded-xl bg-marigold-50 p-3 text-sm">
              The second-language version is missing.
              <Button size="sm" variant="secondary" loading={busy === 'translate'} onClick={translateSecondary}>Create {getLang(res.request.secondary_language)?.name} version</Button>
            </div>
          )}
          <div className={`grid gap-4 ${view === 'both' && res.secondary ? 'lg:grid-cols-2' : ''}`}>
            {(view !== 'secondary' || !res.secondary) && (
              <LessonPane which="primary" data={res.primary} name={pName} editing={editing === 'primary'}
                onEdit={() => setEditing(editing === 'primary' ? null : 'primary')} onChange={setLessonFor('primary')} />
            )}
            {res.secondary && view !== 'primary' && (
              <LessonPane which="secondary" data={res.secondary} name={sName} editing={editing === 'secondary'}
                onEdit={() => setEditing(editing === 'secondary' ? null : 'secondary')} onChange={setLessonFor('secondary')} />
            )}
          </div>
          <Card className="no-print">
            <label htmlFor={ids.ins} className="mb-1 block font-semibold">Ask the AI to change the lesson</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input id={ids.ins} className={inputClass} value={instruction} onChange={(e) => setInstruction(e.target.value)}
                placeholder="e.g. Make it simpler · Add an example about cricket · Add a section on improper fractions" />
              <Button onClick={refine} loading={busy === 'refine'} disabled={instruction.trim().length < 3 || !aiReady}>Apply</Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {['Make it simpler', 'Add more real-life examples', 'Make it more challenging', 'Shorten it'].map((s) => (
                <button key={s} className="rounded-full border border-line px-3 py-1 text-sm hover:bg-ink-50" onClick={() => setInstruction(s)}>{s}</button>
              ))}
            </div>
            <div className="mt-3"><AIMeta meta={res.meta} /></div>
          </Card>
        </div>
      )}
    </div>
  )
}

function LessonPane({ data, name, editing, onEdit, onChange }) {
  return (
    <Card>
      <div className="no-print mb-3 flex items-center justify-between">
        <p className="text-sm font-bold uppercase tracking-wider text-marigold-600">{name}</p>
        <Button variant={editing ? 'primary' : 'secondary'} size="sm" onClick={onEdit}>{editing ? 'Done editing' : '✎ Edit'}</Button>
      </div>
      {editing ? <LessonEditor lesson={data.lesson} onChange={onChange} language={data.language} /> : <LessonView lesson={data.lesson} language={data.language} />}
    </Card>
  )
}
