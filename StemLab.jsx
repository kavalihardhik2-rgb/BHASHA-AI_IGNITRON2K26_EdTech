import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { SpeakButton } from '../components/common'
import { Practice, TranslateText } from '../components/stem'
import { Card, ErrorNotice, Notice, PageHeader, Select, Spinner, Tabs } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api } from '../services/api'

const LEVELS = [
  { value: 'explorer', label: 'Explorer (Classes 6 to 8)' },
  { value: 'discoverer', label: 'Discoverer (Classes 9 and 10)' },
  { value: 'innovator', label: 'Innovator (Classes 11 and 12)' },
]
const levelFor = (g) => (g <= 8 ? 'explorer' : g <= 10 ? 'discoverer' : 'innovator')

export function useStemCatalogue() {
  const [cat, setCat] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    api.stemCatalogue().then(setCat).catch(setError)
  }, [])
  return { cat, error }
}

function TopicList() {
  const { settings } = useApp()
  const { cat, error } = useStemCatalogue()
  const [subject, setSubject] = useState('physics')
  const [band, setBand] = useState('all')
  const topics = useMemo(() => {
    if (!cat) return []
    return cat.topics.filter((t) => t.subject === subject && (band === 'all' || levelFor(t.grade) === band || (band === 'mine' && t.grade <= Math.max(settings.grade, 6) + 2)))
  }, [cat, subject, band, settings.grade])
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="STEM Lab" title="Science and maths topics">
        Physics, Chemistry, Biology and Maths for Classes 6 to 12. Each topic has three levels of explanation, formulas,
        an everyday example, practice questions and, where it helps, a simulation. Read any topic in Hindi, Kannada or Telugu.
      </PageHeader>
      <ErrorNotice error={error} />
      {!cat ? (
        <Spinner label="Loading topics" />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <Tabs label="Subject" value={subject} onChange={setSubject} tabs={cat.subjects.map((s) => ({ value: s.id, label: s.name }))} />
            <div>
              <label htmlFor="stem-band" className="sr-only">Level</label>
              <Select id="stem-band" value={band} onChange={setBand} className="w-auto" options={[{ value: 'all', label: 'All levels' }, ...LEVELS]} />
            </div>
          </div>
          <p className="text-sm text-ink-800/75">{cat.subjects.find((s) => s.id === subject)?.tagline}</p>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {topics.map((t) => (
              <li key={t.id}>
                <Link to={`/stem/${t.id}`} className="block h-full rounded-2xl border border-line bg-white p-4 hover:border-ink-600">
                  <p className="font-display text-lg font-bold">{t.title}</p>
                  <p className="text-sm text-ink-800/75">From Class {t.grade}{t.sim ? ' · has a simulation' : ''}</p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function TopicView({ id }) {
  const { settings } = useApp()
  const [t, setT] = useState(null)
  const [error, setError] = useState(null)
  const [level, setLevel] = useState(levelFor(settings.grade))
  const [tab, setTab] = useState('learn')
  useEffect(() => {
    setT(null)
    api.stemTopic(id).then(setT).catch(setError)
  }, [id])
  if (error) return <ErrorNotice error={error} />
  if (!t) return <Spinner label="Loading topic" />
  const text = t.levels[level]
  return (
    <div className="space-y-6">
      <p><Link to="/stem" className="font-semibold underline">← All topics</Link></p>
      <PageHeader eyebrow={`STEM Lab · ${t.subject[0].toUpperCase()}${t.subject.slice(1)}`} title={t.title} />
      <Tabs label="Topic sections" value={tab} onChange={setTab} tabs={[{ value: 'learn', label: 'Learn' }, { value: 'practice', label: 'Practice' }]} />
      {tab === 'learn' ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="space-y-3 lg:col-span-2">
            <Tabs label="Explanation level" value={level} onChange={setLevel} tabs={LEVELS} />
            <p className="text-lg leading-relaxed">{text}</p>
            <SpeakButton text={text} language="en" />
            <TranslateText text={text} id={`${t.id}-${level}`} />
          </Card>
          <div className="space-y-4">
            {t.formulas.length > 0 && (
              <Card>
                <h2 className="mb-2 font-bold">Formulas</h2>
                <ul className="space-y-1 font-mono text-sm">{t.formulas.map((f) => <li key={f}>{f}</li>)}</ul>
              </Card>
            )}
            {t.example && (
              <Card>
                <h2 className="mb-1 font-bold">In everyday life</h2>
                <p>{t.example}</p>
              </Card>
            )}
            {t.sim && (
              <Card>
                <h2 className="mb-1 font-bold">Try it</h2>
                <Link to={`/sims/${t.sim}`} className="inline-flex min-h-11 items-center rounded-xl bg-ink-900 px-4 font-semibold text-white">Open the simulation</Link>
              </Card>
            )}
            {t.textbook?.length > 0 && (
              <Card>
                <h2 className="mb-1 font-bold">In your NCERT textbook</h2>
                <ul className="space-y-1 text-sm">
                  {t.textbook.map((b) => (
                    <li key={`${b.book}-${b.chapter}`}><span className="font-semibold">{b.book}</span>, Chapter {b.chapter}: {b.title}</li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-ink-800/75">{t.textbook_note}</p>
              </Card>
            )}
          </div>
        </div>
      ) : (
        <Card>
          <Notice kind="info" className="mb-3">Questions come from a built-in bank, not AI. Logged-in students' scores are shared with their teacher.</Notice>
          <Practice topic={t.id} title={t.title} />
        </Card>
      )}
    </div>
  )
}

export default function StemLab() {
  const { topicId } = useParams()
  return topicId ? <TopicView id={topicId} /> : <TopicList />
}
