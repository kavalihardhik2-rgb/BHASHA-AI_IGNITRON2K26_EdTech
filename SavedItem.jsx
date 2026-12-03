import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { Markdown, SpeakButton } from '../components/common'
import { Button, Card, CopyButton, PageHeader, Tabs } from '../components/ui'
import { FlashcardDeck, LessonEditor, LessonView, QuizPlayer, WorksheetView, lessonToMarkdown } from '../components/viewers'
import { downloadText } from '../services/api'
import { db } from '../services/db'
import { TYPE_LABEL } from './TeacherDashboard'

// Opens any saved material. Works offline: everything comes from IndexedDB.
export default function SavedItem() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { getLang, online } = useApp()
  const [item, setItem] = useState(undefined)
  const [mode, setMode] = useState('student')
  const [editing, setEditing] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => { db.getMaterial(id).then(setItem).catch(() => setItem(null)) }, [id])
  if (item === undefined) return <p role="status">Loading…</p>
  if (item === null) return <p>This item was not found on this device. <Link className="underline" to="/saved">Back to saved materials</Link></p>
  const d = item.data
  const save = async (next) => { const rec = await db.updateMaterial(next); setItem(rec); setDirty(false) }

  return (
    <div className="space-y-4">
      <Link to="/saved" className="no-print text-sm font-semibold text-ink-700 underline">← Saved materials</Link>
      <PageHeader eyebrow={TYPE_LABEL[item.type]} title={item.title}>
        {[item.subject, item.topic, item.grade && `Class ${item.grade}`, getLang(item.language)?.name].filter(Boolean).join(' · ')}
      </PageHeader>

      {item.type === 'lesson' && (
        <>
          <div className="no-print flex flex-wrap gap-2">
            <Button size="sm" variant={editing ? 'primary' : 'secondary'} onClick={() => setEditing((e) => !e)}>{editing ? 'Stop editing' : '✎ Edit'}</Button>
            {dirty && <Button size="sm" variant="accent" onClick={() => save(item)}>Save changes</Button>}
            <Button size="sm" variant="secondary" onClick={() => window.print()}>Print</Button>
            <Button size="sm" variant="secondary" onClick={() => downloadText(lessonToMarkdown(d.primary.lesson) + (d.secondary ? '\n\n---\n\n' + lessonToMarkdown(d.secondary.lesson) : ''), 'lesson.md')}>⬇ Markdown</Button>
            {d.request && <Button size="sm" variant="secondary" onClick={() => navigate('/worksheet', { state: { prefill: d.request } })} disabled={!online}>Create worksheet →</Button>}
          </div>
          <div className={`grid gap-4 ${d.secondary ? 'lg:grid-cols-2' : ''}`}>
            {[['primary', d.primary], ['secondary', d.secondary]].filter(([, v]) => v).map(([k, v]) => (
              <Card key={k}>
                <p className="mb-2 text-sm font-bold uppercase tracking-wider text-marigold-600">{getLang(v.language)?.name}</p>
                {editing ? (
                  <LessonEditor lesson={v.lesson} language={v.language} onChange={(lesson) => { setItem({ ...item, data: { ...d, [k]: { ...v, lesson } } }); setDirty(true) }} />
                ) : <LessonView lesson={v.lesson} language={v.language} />}
              </Card>
            ))}
          </div>
        </>
      )}

      {item.type === 'worksheet' && (
        <>
          <div className="no-print flex flex-wrap gap-2">
            <Tabs label="Worksheet view" value={mode} onChange={setMode} tabs={[{ value: 'student', label: 'Student sheet' }, { value: 'key', label: 'Answer key' }]} />
            <Button size="sm" variant="secondary" onClick={() => window.print()}>Print</Button>
          </div>
          <div className={`grid gap-4 ${d.translated ? 'lg:grid-cols-2' : ''}`}>
            <Card><WorksheetView worksheet={d.worksheet} language={item.language} mode={mode} /></Card>
            {d.translated && <Card><WorksheetView worksheet={d.translated.worksheet} language={d.translated.language} mode={mode} /></Card>}
          </div>
        </>
      )}

      {item.type === 'quiz' && <Card><QuizPlayer quiz={d.quiz} language={item.language} /></Card>}

      {item.type === 'flashcards' && (
        <Card><FlashcardDeck deck={{ ...d.deck, known: d.known }} language={item.language}
          onProgress={(known) => db.updateMaterial({ ...item, data: { ...d, known } }).then(setItem)} /></Card>
      )}

      {item.type === 'summary' && (
        <div className={`grid gap-4 ${d.translated ? 'lg:grid-cols-2' : ''}`}>
          <Card>
            <div className="no-print mb-3 flex flex-wrap gap-2">
              <CopyButton text={d.summary_markdown} />
              <SpeakButton text={d.summary_markdown.replace(/[#*_`>]/g, '')} language={item.language} />
              <Button size="sm" variant="secondary" onClick={() => downloadText(d.summary_markdown, 'summary.md')}>⬇ Markdown</Button>
            </div>
            <Markdown>{d.summary_markdown}</Markdown>
            {d.extraction?.warnings?.length > 0 && <p className="mt-3 text-xs text-ink-800/75">Extraction notes: {d.extraction.warnings.join(' ')}</p>}
          </Card>
          {d.translated && <Card><p className="mb-2 text-sm font-bold uppercase text-marigold-600">{getLang(d.translated.language)?.name}</p><Markdown>{d.translated.text}</Markdown></Card>}
        </div>
      )}

      {item.type === 'translation' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><p className="mb-1 text-sm font-semibold text-ink-800/75">{getLang(d.source_language)?.name || d.source_language}</p><p className="whitespace-pre-wrap text-lg">{d.source_text}</p></Card>
          <Card className="bg-ink-50/50">
            <p className="mb-1 text-sm font-semibold text-ink-800/75">{getLang(d.target_language)?.name}</p>
            <p className="whitespace-pre-wrap text-lg" lang={getLang(d.target_language)?.bcp47}>{d.translated_text}</p>
            {d.pronunciation && <p className="mt-2 text-sm">Pronunciation: {d.pronunciation}</p>}
            <div className="mt-3 flex gap-2"><CopyButton text={d.translated_text} /><SpeakButton text={d.translated_text} language={d.target_language} /></div>
          </Card>
        </div>
      )}

      {item.type === 'answer' && (
        <Card>
          <p className="font-semibold">Q: {d.question}</p>
          <div className="mt-2"><Markdown>{d.answer}</Markdown></div>
        </Card>
      )}
    </div>
  )
}
