import { useId, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { AIMeta, AIRequired, SaveButton } from '../components/common'
import { LanguageSelect } from '../components/language'
import { LearningContextForm, useLearningContext } from '../components/LearningContextForm'
import { Button, Card, ErrorNotice, Field, PageHeader, Tabs, inputClass } from '../components/ui'
import { WorksheetView, worksheetToMarkdown } from '../components/viewers'
import { api } from '../services/api'

const TYPES = [
  ['mcq', 'Multiple choice'],
  ['fill_blank', 'Fill in the blanks'],
  ['true_false', 'True or false'],
  ['short_answer', 'Short answer'],
  ['long_answer', 'Long answer'],
]

export function prefillFrom(state) {
  const p = state?.prefill
  if (!p) return {}
  return { grade: p.grade, subject: p.subject || '', chapter: p.chapter || '', topic: p.topic || '', language: p.language, difficulty: p.difficulty || 'medium' }
}

export default function Worksheet() {
  const { aiReady, translationReady, settings, getLang } = useApp()
  const location = useLocation()
  const form = useLearningContext(prefillFrom(location.state))
  const [num, setNum] = useState(10)
  const [types, setTypes] = useState(['mcq', 'fill_blank', 'true_false', 'short_answer'])
  const [withKey, setWithKey] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [res, setRes] = useState(null)
  const [mode, setMode] = useState('student')
  const [tLang, setTLang] = useState('')
  const [tBusy, setTBusy] = useState(false)
  const ids = { num: useId(), tl: useId() }

  const generate = async () => {
    setLoading(true)
    setError(null)
    try {
      const req = { ...form.payload(), num_questions: num, question_types: types, include_answer_key: withKey }
      const r = await api.generateWorksheet(req)
      setRes({ ...r, request: req, language: req.language })
      setMode('student')
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  const translate = async (target) => {
    setTLang(target)
    setTBusy(true)
    setError(null)
    try {
      const r = await api.translateContent({ kind: 'worksheet', content: res.worksheet, target_language: target, grade: res.request.grade, allow_untested: settings.allowUntested })
      setRes((s) => ({ ...s, translated: { language: target, worksheet: r.content } }))
    } catch (e) {
      setError(e)
    } finally {
      setTBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Create learning material" title="AI worksheet generator">
        Choose the question formats and number of questions. The answer key is kept separate from the student sheet.
      </PageHeader>
      <AIRequired />
      <Card className="no-print">
        <LearningContextForm ctx={form.ctx} update={form.update} />
        <div className="mt-4 grid gap-4 sm:grid-cols-[180px_1fr]">
          <Field label="Number of questions" htmlFor={ids.num}>
            <input id={ids.num} type="number" min={1} max={30} className={inputClass} value={num}
              onChange={(e) => setNum(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} />
          </Field>
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">Question formats</legend>
            <div className="flex flex-wrap gap-2">
              {TYPES.map(([v, l]) => (
                <label key={v} className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${types.includes(v) ? 'border-ink-900 bg-ink-50' : 'border-line'}`}>
                  <input type="checkbox" checked={types.includes(v)} onChange={(e) => setTypes((t) => (e.target.checked ? [...t, v] : t.filter((x) => x !== v)))} />
                  {l}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <label className="mt-3 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={withKey} onChange={(e) => setWithKey(e.target.checked)} /> Include answer key and explanations</label>
        <div className="mt-5">
          <Button size="lg" onClick={generate} loading={loading} disabled={!form.valid || !types.length || !aiReady}>{loading ? 'Generating worksheet…' : 'Generate worksheet'}</Button>
        </div>
      </Card>
      <ErrorNotice error={error} />
      {res && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <Tabs label="Worksheet view" value={mode} onChange={setMode} tabs={[{ value: 'student', label: 'Student sheet' }, { value: 'key', label: 'Answer key (teacher)' }]} />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={generate} loading={loading}>↻ Regenerate</Button>
              <SaveButton build={() => ({ type: 'worksheet', title: res.worksheet.title, subject: res.request.subject, topic: res.request.topic, grade: res.request.grade,
                language: res.language, data: { worksheet: res.worksheet, translated: res.translated || null, request: res.request } })} />
              <Button variant="secondary" size="sm" onClick={() => api.exportDocx(res.worksheet.title, worksheetToMarkdown(res.worksheet, false)).catch(setError)}>⬇ Student sheet (.docx)</Button>
              <Button variant="secondary" size="sm" onClick={() => api.exportDocx(`${res.worksheet.title} - answer key`, worksheetToMarkdown(res.worksheet, true)).catch(setError)}>⬇ With answer key</Button>
              <Button variant="secondary" size="sm" onClick={() => window.print()}>Print current view</Button>
            </div>
          </div>
          <div className={`grid gap-4 ${res.translated ? 'lg:grid-cols-2' : ''}`}>
            <Card><WorksheetView worksheet={res.worksheet} language={res.language} mode={mode} /></Card>
            {res.translated && <Card><p className="no-print mb-2 text-sm font-bold uppercase tracking-wider text-marigold-600">{getLang(res.translated.language)?.name}</p><WorksheetView worksheet={res.translated.worksheet} language={res.translated.language} mode={mode} /></Card>}
          </div>
          <Card className="no-print">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <Field label="Make a bilingual copy in" htmlFor={ids.tl} className="flex-1">
                <LanguageSelect id={ids.tl} value={tLang && tLang !== res.language ? tLang : res.language === 'en' ? 'hi' : 'en'} onChange={setTLang} exclude={res.language} />
              </Field>
              <Button onClick={() => translate(tLang && tLang !== res.language ? tLang : res.language === 'en' ? 'hi' : 'en')} loading={tBusy} disabled={!translationReady}>Translate worksheet</Button>
            </div>
            <div className="mt-3"><AIMeta meta={res.meta} /></div>
          </Card>
        </div>
      )}
    </div>
  )
}
